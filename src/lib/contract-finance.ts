import { cents } from "./canonical";
import { publicId } from "./explorer";

export type FinanceCut = {
  source:string; platform:"secop_i"|"secop_ii"; contractId:string;
  asOf:string; version:string|null;
};
type Reported = { contracted:string|null; invoiced:string|null; paid:string|null };
type VatBasis = "included"|"excluded"|"unknown";
type Snapshot = Reported & {
  source:string;asOf:string;version?:string|null;vatBasis?:VatBasis;
  awarded?:string|null;current?:string|null;
};
type Allocation = { invoiceId:string;amount:string };
export type FinanceMovement = {
  id:string; kind:"invoice"|"payment"|"advance"|"credit"|"debit"|"reversal"|"withholding"|"approval";
  status:"documented"|"allocated"|"partial"|"unallocated";
  amount:string; date:string; source:string; allocations?:Allocation[]; reverses?:string;
};
export type ContractFinance = {
  cut:FinanceCut; currency:"COP"; vatBasis:VatBasis; reported:Reported;
  awarded:string|null; current:string|null;
  status:"reported"|"partial"|"conflict"|"reconciled";
  invoicedGross:string|null; invoicedNet:string|null; approved:string|null; withheld:string|null;
  paidApplied:string|null; unallocated:string|null; advances:string|null; invoiceBalance:string|null;
  warning:string|null; movements?:FinanceMovement[]; reconciledWithoutAdvance:boolean;
};
const utc = (s:string) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s.slice(0,10);
const money = (s:string) => typeof s==="string" && /^\d{1,16}(?:\.\d{1,2})?$/.test(s) ? cents(s) : null;
const display = (value:bigint) => (value<0n?"-":"")+(value<0n?-value:value).toString().padStart(3,"0").replace(/(\d\d)$/,".$1");

export function sameFinanceCut(a:FinanceCut,b:FinanceCut):boolean {
  return !!a.version?.trim() && a.version===b.version && a.source===b.source && a.contractId===b.contractId &&
    a.platform===b.platform && utc(a.asOf) && utc(b.asOf) && Date.parse(a.asOf)===Date.parse(b.asOf);
}

// Only public, pre-sanitized source and version identifiers may be provided.
// An aggregate, even an explicit 0/0, is never a document or a transfer.
export function summarizeContractFinance(contractId:string,snapshot?:Snapshot|null):ContractFinance|null {
  if (!snapshot || !publicId(contractId) || !snapshot.source.trim() || !utc(snapshot.asOf)) return null;
  const platform = contractId.split(":")[0];
  if (platform!=="secop_i" && platform!=="secop_ii") return null;
  const {source,asOf,contracted,invoiced,paid} = snapshot;
  const reported = {contracted,invoiced,paid};
  const {awarded=null,current=null,vatBasis="unknown"} = snapshot;
  const invalid = [...Object.values(reported),awarded,current].some(v => v!==null && money(v)===null);
  if (invalid) return null;
  return {cut:{contractId,source,asOf,platform,version:snapshot.version?.trim() || null},
    reported,currency:"COP",vatBasis,awarded,current,status:"reported",reconciledWithoutAdvance:false,
    invoicedGross:null,invoicedNet:null,approved:null,paidApplied:null,unallocated:null,invoiceBalance:null,
    advances:null,withheld:null,warning:"Acumulados reportados. Sin soportes suficientes para conciliar facturas y pagos."};
}

// Private inputs. IDs are canonical document keys, not names, values or roles.
// A single legal party (including a UT as such) is attested by the source adapter.
export type FinanceEvent = Omit<FinanceMovement,"status"|"source"> & {
  cut:FinanceCut; revision:number; currency:string; basis:"gross"|"cash"|"net";
  evidence:string; partyKey:string; vatBasis:VatBasis;
};
export type FinanceInput = {
  cut:FinanceCut; reported:Reported; events:readonly FinanceEvent[];
  verifiedPartyKey:string|null; vatBasis:VatBasis;
  // A separate source attestation is required even for an empty period.
  closure?:{cut:FinanceCut; evidence:string; invoiceBasis:"gross"|"net"; noAdvances:boolean};
};

function latest(events:readonly FinanceEvent[]) {
  const versions = new Map<string,FinanceEvent>();
  const seen = new Map<string,string>();
  for (const e of events) {
    if (!e.id.trim() || !Number.isSafeInteger(e.revision) || e.revision<0) return null;
    const key = JSON.stringify([e.id,e.revision]);
    const parts = (e.allocations ?? []).map(a=>[a.invoiceId,money(a.amount)?.toString()]).sort();
    const signature = JSON.stringify([e.kind,e.partyKey,e.date,e.reverses,e.currency,e.basis,e.vatBasis,money(e.amount)?.toString(),parts]);
    if (seen.has(key) && seen.get(key)!==signature) return null;
    seen.set(key,signature);
    const previous = versions.get(e.id);
    if (previous && previous.kind!==e.kind) return null;
    if (!previous || e.revision>previous.revision) versions.set(e.id,e);
  }
  return [...versions.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
}

type LedgerRow = {net:bigint; withheld:bigint; paid:bigint};
type Transfer = {remainder:bigint; applied:Map<string,bigint>};

export function reconcileContract(input:FinanceInput):ContractFinance|null {
  const {cut,reported,events,closure,verifiedPartyKey} = input;
  const base = summarizeContractFinance(cut.contractId,{...cut,...reported,vatBasis:input.vatBasis});
  if (!base || base.cut.platform!==cut.platform) return null;
  const conflict = (warning:string):ContractFinance => ({...base,status:"conflict",warning});
  if (!events.length && !closure) return base;
  if (input.vatBasis==="unknown" || events.some(e=>e.vatBasis==="unknown"))
    return {...base,status:"partial",warning:"Base de IVA sin acreditar. No se comparan valores ni se presume una tarifa."};
  if (!verifiedPartyKey?.trim() || !cut.version?.trim() ||
      events.some(e=>!sameFinanceCut(cut,e.cut) || !e.evidence.trim() || e.partyKey!==verifiedPartyKey) ||
      (closure && (!sameFinanceCut(cut,closure.cut) || !closure.evidence.trim()))) {
    return {...base,status:"partial",warning:"Identidad, soporte o corte incompatible. Se conserva el acumulado sin mezclar fuentes."};
  }
  const rows = latest(events);
  if (!rows) return conflict("Versiones contradictorias del mismo documento.");
  const ids = new Map(rows.map((e,i)=>[e.id,"M"+(i+1)]));
  const invoices = new Map<string,LedgerRow>();
  const payments = new Map<string,Transfer>();
  const movements:FinanceMovement[] = [];
  let gross = 0n, advances = 0n, approved = 0n;
  // First establish the invoice identities. Input order and repeated graph edges
  // cannot change totals. Apply reversals only after all original transfers.
  for (const e of rows) {
    const value = money(e.amount);
    const day = e.date+"T00:00:00Z";
    const expected = ["payment","advance","reversal"].includes(e.kind) ? "cash"
      : ["invoice","credit","debit"].includes(e.kind) ? "gross" : "net";
    if (value===null || e.currency!=="COP" || e.vatBasis!==input.vatBasis || e.basis!==expected || !utc(day) || Date.parse(day)>Date.parse(cut.asOf))
      return conflict("Importe, moneda, base o fecha no comparable con el corte.");
    if (e.kind==="invoice") {
      invoices.set(e.id,{net:value,withheld:0n,paid:0n});
      gross+=value;
    }
  }
  const ordered = rows.sort((a,b)=>Number(a.kind==="reversal")-Number(b.kind==="reversal"));
  for (const e of ordered) {
    const value = money(e.amount)!;
    const applied = new Map<string,bigint>();
    let assigned = 0n;
    for (const a of e.allocations ?? []) {
      const amount = money(a.amount);
      if (amount===null || !invoices.has(a.invoiceId) || applied.has(a.invoiceId))
        return conflict("Aplicación inválida, repetida o sin factura acreditada.");
      assigned+=amount;
      applied.set(a.invoiceId,amount);
    }
    const remainder = value-assigned;
    const plain = e.kind==="invoice" || e.kind==="advance";
    if (remainder<0n || (plain && applied.size) ||
        (!plain && e.kind!=="payment" && e.kind!=="reversal" && remainder!==0n))
      return conflict("Las aplicaciones no corresponden al importe del documento.");
    if (e.kind==="payment") payments.set(e.id,{remainder,applied});
    if (e.kind==="advance") advances+=value;
    if (e.kind==="approval") approved+=value;
    if (e.kind==="reversal") {
      const transfer = payments.get(e.reverses ?? "");
      if (!transfer || transfer.remainder<remainder) return conflict("Reverso sin saldo transferido verificable.");
      transfer.remainder-=remainder;
      for (const [invoice,amount] of applied) {
        const original = transfer.applied.get(invoice);
        if (original===undefined || amount>original) return conflict("Reverso superior a la aplicación acreditada.");
        transfer.applied.set(invoice,original-amount);
      }
    } else if (e.reverses) return conflict("Solo un reverso puede descontar una transferencia.");
    for (const [invoice,amount] of applied) {
      const row = invoices.get(invoice)!;
      if (e.kind==="credit") row.net-=amount;
      if (e.kind==="debit") row.net+=amount;
      if (e.kind==="withholding") row.withheld+=amount;
      if (e.kind==="payment") row.paid+=amount;
      if (e.kind==="reversal") row.paid-=amount;
    }
    movements.push({
      id:ids.get(e.id)!,kind:e.kind,date:e.date,amount:display(value),source:cut.source,
      status:plain ? "documented" : remainder===0n ? "allocated" : assigned===0n ? "unallocated" : "partial",
      ...(e.reverses && {reverses:ids.get(e.reverses)}),
      ...(applied.size>0 && {allocations:Array.from(applied,([invoiceId,amount])=>({invoiceId:ids.get(invoiceId)!,amount:display(amount)}))}),
    });
  }

  let net=0n, paid=0n, withheld=0n, unallocated=0n;
  for (const row of invoices.values()) {
    if (row.net<row.withheld) return conflict("Notas o retenciones superiores al importe de la factura.");
    net+=row.net; paid+=row.paid; withheld+=row.withheld;
  }
  for (const payment of payments.values()) unallocated+=payment.remainder;
  // Only an attested complete period makes absence a meaningful zero.
  const complete = !!closure;
  const result:ContractFinance = {
    ...base,status:"partial",warning:"Soportes parciales. No se calcula un saldo conciliado.",
    invoicedGross:invoices.size || complete ? display(gross) : null,
    invoicedNet:invoices.size || complete ? display(net) : null,
    paidApplied:payments.size || complete ? display(paid) : null,
    unallocated:payments.size || complete ? display(unallocated) : null,
    advances:rows.some(e=>e.kind==="advance") || complete ? display(advances) : null,
    approved:rows.some(e=>e.kind==="approval") ? display(approved) : null,
    withheld:rows.some(e=>e.kind==="withholding") || complete ? display(withheld) : null,
    ...(movements.length>0 && {movements}),
  };
  if (!closure) return result;
  const billed = closure.invoiceBasis==="gross" ? gross : net;
  if ((reported.invoiced!==null && money(reported.invoiced)!==billed) ||
      (reported.paid!==null && money(reported.paid)!==paid+unallocated+advances) ||
      (closure.noAdvances && advances>0n)) {
    return {...result,status:"conflict",warning:"Los soportes no coinciden con el acumulado o con la constancia de cierre."};
  }
  if (unallocated>0n || advances>0n || !closure.noAdvances)
    return {...result,warning:"Hay abonos sin aplicar o anticipos por confirmar. No se infiere sobrepago."};
  return {...result,status:"reconciled",invoiceBalance:display(net-paid-withheld),
    reconciledWithoutAdvance:true,warning:null};
}
