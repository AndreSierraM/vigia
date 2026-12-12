import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { clickhouse, rows, insert } from "../src/lib/clickhouse";
import { croma, usage } from "../src/lib/croma";
import { required } from "../src/lib/env";
import { exclusive } from "../src/lib/ingest-audit";
import { investigationEvidence, readSnapshot, validRecord, validCut } from "../src/lib/investigations";
import { authorizeSupplierJob } from "../src/lib/supplier-server";
import { investigate, type EvidenceStore } from "../src/lib/investigation-worker";

const store: EvidenceStore = {
  find:readSnapshot,
  log:event => insert("v1_investigation_runs",[event]),
  async save(row) {
    await insert("v1_evidence_snapshots",[row]);
    if (row.kind === "contract") await insert("v1_links",[{source:row.source, platform:"secop_ii",
      from_kind:"contract",from_record_id:row.record_id.split(":")[1],to_kind:"investigation",
      to_record_id:row.digest,evidence_ref:"sha256:"+row.digest,as_of:row.as_of.slice(0,10)}]);
  },
};
async function run() {
  const {values,positionals: ids} = parseArgs({allowPositionals:true,options:{
    live:{type:"boolean"}, cut:{type:"string"}, extended:{type:"boolean"}, "confirm-db":{type:"string"} }});
  if (!ids.length || ids.length>10 || !ids.every(validRecord)) throw Error("ids");
  if (!values.live) {
    // Offline means no SQL either, even if Cloud credentials are present.
    if (process.env.CLICKHOUSE_URL) throw Error("offline");
    for (const id of ids) console.log({id,calls:0,snapshot:await investigationEvidence(id,values.cut)});
    return;
  }
  const cut = values.cut;
  if (!cut || !validCut(cut) || process.env.VERCEL || process.stdin.isTTY) throw Error("cut");
  let token="";
  for await (const chunk of process.stdin) { token+=chunk; if (token.length>260) throw Error("token"); }
  const apiKey=required("CROMA_API_KEY");
  const maxCalls=authorizeSupplierJob(ids,token.trim(),apiKey);
  const scopeKey=required("VIGIA_EVIDENCE_KEY");
  const db=required("CLICKHOUSE_DATABASE"), url=new URL(required("CLICKHOUSE_URL"));
  if (db!==values["confirm-db"] || !/^vigia(?:_[a-z0-9_]+)?$/.test(db) || ["vigia_demo","vigia_secop"].includes(db) ||
    required("CLICKHOUSE_USER")!=="vigia_investigator" || !required("CLICKHOUSE_PASSWORD") ||
    scopeKey.length<32 || [token.trim(),apiKey,process.env.CLICKHOUSE_PASSWORD].includes(scopeKey) ||
    url.username || url.password || url.hash || url.search || url.pathname!=="/" ||
    !((url.protocol==="https:" && url.hostname.endsWith(".clickhouse.cloud") && ["","8443"].includes(url.port)) ||
     (url.protocol==="http:" && ["127.0.0.1","localhost","[::1]"].includes(url.hostname)))) throw Error("destination");
  const root=join(homedir(),".config","vigia");
  mkdirSync(root,{recursive:true,mode:0o700});
  await exclusive(join(root,"investigation.lock"),async () => {
    const canonical = await rows<{id:string}>(`SELECT DISTINCT concat(platform,':',record_id) AS id FROM v1_facts FINAL
      WHERE source='croma-secop' AND kind='contract' AND platform='secop_ii' AND as_of={day:Date}
      AND record_id IN {ids:Array(String)} LIMIT 10`,{day:cut.slice(0,10),ids:ids.map(id=>id.split(":")[1])});
    if (!ids.every(id=>canonical.some(c=>c.id===id))) throw Error("canonical");
    const report=await investigate({ids,cut,maxCalls,scopeKey,store,lookup:croma,extended:values.extended,
      available:()=>usage.creditsLeft});
    console.log(JSON.stringify(report));
    if (report.results.some(r=>r.status!=="complete")) process.exitCode=2;
  });
}
run().catch(()=>{ console.error("No se ejecutó el trabajo. Revisa autorización, selección, bloqueo y permisos SQL.");
  process.exitCode=1;
}).finally(async()=>{ if (process.argv.includes("--live")) await clickhouse().close(); });
