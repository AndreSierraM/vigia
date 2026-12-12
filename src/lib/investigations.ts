import { rows } from "./clickhouse";
import { dataSource } from "./observatory";
import { FEATURED_CONTRACT_ID, supplierEvidence, type SupplierEvidence } from "./supplier";

export type InvestigationEvidence = {
  source: string; asOf: string; status: "complete" | "partial";
  contracted: string|null; invoiced:string|null; paid:string|null; additions:string|null;
  processDate:string|null; awardDate:string|null; amendmentDate:string|null;
  supplier:SupplierEvidence;
};
export const validRecord = (id: string) => /^secop_ii:CO1\.PCCNTR\.\d{1,15}$/.test(id);
export const validCut = (s: string) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s.slice(0,10);

export type EvidenceRow = {
  contracts:number|null; sanctions:number|null; first_contract:string|null; as_of:string;
  contracted:string|null; invoiced:string|null; paid:string|null; additions:string|null;
  process_date:string|null; award_date:string|null; amendment_date:string|null;
};
export async function readSnapshot(id:string, asOf:string, kind:"contract"|"profile", after=0) {
  const [v] = await rows<EvidenceRow>(`SELECT contracts,sanctions,first_contract,as_of,
    toString(contracted) AS contracted,toString(invoiced) AS invoiced,toString(paid) AS paid,
    toString(additions) AS additions,process_date,award_date,amendment_date
    FROM v1_evidence_snapshots FINAL WHERE source='croma-secop' AND record_id={id:String}
    AND kind={kind:String} AND ({asOf:String}='' OR as_of={asOf:String}) AND expires_ms>{after:UInt64}
    ORDER BY as_of DESC,observed_ms DESC LIMIT 1`, { id, kind, asOf, after });
  return v ?? null;
}

// Read-only. The web process never imports the private Croma worker.
export async function investigationEvidence(recordId:string, asOf?:string): Promise<InvestigationEvidence|null> {
  const mode = dataSource();
  if (!validRecord(recordId) || (asOf !== undefined && !validCut(asOf)) || mode === "clickhouse-demo") return null;
  if (mode === "clickhouse-direct") {
    if (process.env.VIGIA_INVESTIGATIONS !== "1") return null;
    try {
      const v = await readSnapshot(recordId, asOf ?? "", "contract");
      if (!v || !validCut(v.as_of)) return null;
      return {source:"Croma · SECOP",asOf:v.as_of,status:"partial",contracted:v.contracted,
        invoiced:v.invoiced, paid:v.paid, additions:v.additions, processDate:v.process_date,
        awardDate:v.award_date, amendmentDate:v.amendment_date,
        supplier:{source:"Croma · SECOP",asOf:v.as_of,status:"snapshot",contracts:v.contracts,
          firstContract:v.first_contract,sanctions:v.sanctions,coverage:"Corte histórico SECOP. No certifica antecedentes."}};
    } catch { return null; }
  }
  if (recordId !== FEATURED_CONTRACT_ID || process.env.VIGIA_DATA_CUT) return null;
  const supplier = await supplierEvidence(recordId);
  if (!supplier.asOf || (asOf && asOf !== supplier.asOf)) return null;
  // docs/RISK_METHODOLOGY.md: verified at this exact cut. Do not extrapolate zero.
  return {source:supplier.source, asOf:supplier.asOf, status:"partial", contracted:null, invoiced:"0.00",
    paid:"0.00", additions:null, processDate:null, awardDate:null, amendmentDate:null, supplier};
}
