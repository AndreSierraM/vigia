// Private sequential operator job. Do NOT import in app/ or a route.
import { createHmac, randomUUID } from "node:crypto";
import { cents } from "./canonical";
import { bounded, BudgetStop, CromaError } from "./croma";
import { hash } from "./ingest-engine";
import { validCut, validRecord, type EvidenceRow } from "./investigations";
import { createSupplierResolver, type SupplierLookup } from "./supplier";

type Kind = "profile"|"contract";
type Status = "queued"|"running"|"partial"|"complete"|"failed"|"limited";
type Snapshot = EvidenceRow & { record_id:string; kind:Kind; source:string; observed_ms:number; expires_ms:number; digest:string };
type Run = {source:string; record_id:string; as_of:string; run_id:string; status:Status;
  step:number; calls:number; available:number|null; error_code:string};
export interface EvidenceStore {
  find(id:string, cut:string, kind:Kind, after:number): Promise<EvidenceRow | null>;
  save(row:Snapshot): Promise<void>;
  log(event:Run): Promise<void>;
}

function money(v:unknown) {
  if (v == null) return null;
  if (typeof v !== "number" && typeof v !== "string") throw Error("amount");
  const value = cents(String(v));
  if (value == null || value < 0n || (typeof v === "number" && value > BigInt(Number.MAX_SAFE_INTEGER)))
    throw Error("amount");
  return String(v);
}
function safeDay(v:unknown) {
  return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0,10) === v ? v : null;
}

export async function investigate(options: {
  ids:string[]; cut:string; maxCalls:number; scopeKey:string; store:EvidenceStore;
  lookup:SupplierLookup; available?:()=>number|null; now?:()=>number; extended?:boolean;
}) {
  const { cut, store, scopeKey, maxCalls, lookup, now=Date.now, available=()=>null } = options;
  const ids = [...new Set(options.ids)];
  if (!validCut(cut) || !ids.length || ids.length > 10 || !ids.every(validRecord) ||
    scopeKey.length < 32 || !Number.isSafeInteger(maxCalls) || maxCalls < 1 || maxCalls > 20) throw Error("options");
  const results: { id:string; status:Status; calls:number; reused:boolean }[] = [];
  let calls = 0, halted = false;
  async function request(path:string, params:Record<string,unknown>) {
    return bounded(async () => {
      try { return await lookup(path,params) as Record<string,unknown>; }
      catch (e) {
        if (e instanceof CromaError && [401,402,403,429].includes(e.status)) {
          halted = true;
          if (e.status === 429 || e.status === 402) throw new BudgetStop();
        }
        throw e;
      }
    }, () => {
      if (halted || calls >= maxCalls || available() === 0) throw new BudgetStop();
      calls++;
    });
  }
  async function persist(kind:Kind, key:string, fields:EvidenceRow) {
    const at = now();
    await store.save({ source:"croma-secop",record_id:key,kind,observed_ms:at,expires_ms:at+86400000,
      digest:hash(["evidence-v1",kind,key,fields]),...fields });
  }

  for (const id of ids) {
    const before = calls, runId = randomUUID();
    const log = async (status:Status, code="") => store.log({
      source:"croma-secop",record_id:id,as_of:cut,run_id:runId,status,
      step:status==="queued"?1:status==="running"?2:3,calls:calls-before,available:available(),error_code:code,
    });
    let status:Status = "partial", reused=false, code="";
    let partial:EvidenceRow|undefined;
    await log("queued");
    await log("running");
    try {
      const prior = await store.find(id,cut,"contract",now());
      if (prior && prior.contracts!==null && prior.sanctions!==null && !options.extended) {
        status = "complete";
        reused = true;
      } else {
        const response = await request("/co/secop/contract-record/v1",{record_id:id});
        const contract = response.contract as Record<string,unknown> | null;
        if (response.as_of !== cut || response.found !== true || response.record_id !== id || contract?.id !== id)
          throw Error("identity");
        // Persist independently of supplier identity. Never erase previously verified fields at the same cut.
        partial = { contracts:prior?.contracts??null,sanctions:prior?.sanctions??null,first_contract:prior?.first_contract??null,
          as_of:cut,contracted:money(contract.value)??prior?.contracted??null,invoiced:money(contract.invoiced_value)??prior?.invoiced??null,
          paid:money(contract.paid_value)??prior?.paid??null,additions:money(contract.additions_value)??prior?.additions??null,
          process_date:prior?.process_date??null,award_date:prior?.award_date??null,amendment_date:prior?.amendment_date??null };
        let key = "", cached = false, failed: unknown;
        // Reuse the same ID/DV normalization and profile validation as the existing operator tool.
        const resolve = createSupplierResolver({ allowedIds:[id], maxCalls:2, lookup:async (path,params) => {
          if (path === "/co/secop/contract-record/v1") return response;
          key = createHmac("sha256",scopeKey).update("v1:provider:"+params.document).digest("hex");
          const known = await store.find(key,cut,"profile",now());
          if (known) {
            cached = true;
            return { found:true, document:params.document, as_of:cut, as_contractor:{
              contracts:known.contracts, sanctions:known.sanctions, first_contract_date:known.first_contract } };
          }
          try { return await request(path,params); }
          catch (err) { failed = err; throw err; }
        }});
        const profile = await resolve(id);
        if (failed) throw failed;
        const profileComplete=profile.status==="observed" && profile.asOf===cut && !!key;
        if (profileComplete) {
          if (!cached) await persist("profile",key,{contracts:profile.contracts,sanctions:profile.sanctions,first_contract:profile.firstContract,
            as_of:cut,contracted:null,invoiced:null,paid:null,additions:null,process_date:null,award_date:null,amendment_date:null});
          partial={...partial,contracts:profile.contracts,sanctions:profile.sanctions,first_contract:profile.firstContract};
        } else code="profile_incomplete";
        const fields=partial;
        if (options.extended) {
            const process = contract.process_id;
            if (typeof process === "string" && /^secop_ii:[\w.-]{1,110}$/.test(process)) {
              const data = await request("/co/secop/process-record/v1",{record_id:process});
              const row = data.process as Record<string,unknown> | null;
              if (data.found !== true || data.as_of !== cut || row?.id !== process) throw Error("process");
              fields.process_date = safeDay(row.published_date);
              const awards = await request("/co/secop/awards-search/v1",{process_id:process,per_page:100});
              const award = Array.isArray(awards.results) && awards.results.length===1 ? awards.results[0] : null;
              if (awards.as_of===cut && awards.total_is_exact===true && awards.total===1 && award?.process_id===process)
                fields.award_date=safeDay(award.awarded_at);
            }
            const mods = await request("/co/secop/modifications-search/v1",{contract_id:id,per_page:100});
            if (mods.as_of===cut && mods.total_is_exact===true && Array.isArray(mods.results) &&
              mods.results.length===mods.total && mods.results.every(r=>r?.contract_id===id && safeDay(r.registered_date)))
              fields.amendment_date=mods.results.map(r=>safeDay(r.registered_date)).sort().at(-1) ?? null;
          }
        await persist("contract",id,fields);
        partial=undefined;
        status=profileComplete?"complete":"partial";
      }
    } catch (e) {
      status = e instanceof BudgetStop ? "limited" : "failed";
      code = status==="limited" ? "quota_or_throttle" : "invalid_or_unavailable";
      if(partial) {
        try { await persist("contract",id,partial);if(status==="failed")status="partial"; }
        catch {status="failed";code="storage_unavailable";}
      }
    }
    await log(status,code);
    results.push({id,status,calls:calls-before,reused});
  }
  return { calls, results };
}
