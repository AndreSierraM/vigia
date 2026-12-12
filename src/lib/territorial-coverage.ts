import { measured } from "./clickhouse";
import { dataSource } from "./observatory";
import backup from "./aggregate-backup.json";
import index from "./map-index.json";

export type CoverageRow = {
  code: string; state: "complete" | "partial" | "unqueried" | "error";
  count: number | null; amount: string | null; asOf: string | null; source: string | null;
};
export type Scope = {
  asOf: string; from: string; to: string; basis: "seat" | "execution";
  event: string; category: string; department: string;
};
const codes = Object.keys(index).filter(code => code.length === 2).sort();
const date = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0,10) === s;
const token = (s: string) => /^[a-zA-Z0-9_-]{0,48}$/.test(s);
export function coverageScope(p: URLSearchParams): Scope | null {
  const asOf = p.get("corte") ?? "2026-12-12", from = p.get("desde") ?? "2026-08-10", to = p.get("hasta") ?? asOf;
  const basis = p.get("base") ?? "seat", event = p.get("evento") ?? "", category = p.get("rubro") ?? "";
  const department = p.get("departamento") ?? "";
  return [from,to,asOf].every(date) && from <= to && to <= asOf && token(event) && token(category) &&
    (!department || codes.includes(department)) && (basis === "seat" || basis === "execution")
    ? { asOf, from, to, basis, event, category, department } : null;
}

// Never choose an overlapping batch by accident. Unknown amounts remain unknown.
// Event/rubro links are semijoins: one contract cannot multiply the total.
export const coverageSQL = `
WITH eligible AS (
 SELECT * FROM v1_scope_audit WHERE source='croma-secop' AND as_of={asOf:Date}
   AND period_from<={from:Date} AND period_to>={to:Date} AND basis={basis:String}
   AND ({department:String}='' OR department_code={department:String})
), scoped AS (
 SELECT department_code AS code,
    multiIf(countIf(status='error')>0,'error',
      count()=2 AND countIf(platform='secop_i')=1 AND countIf(platform='secop_ii')=1
      AND countIf(status='complete')=2,'complete','partial') AS state
 FROM eligible GROUP BY department_code
), filtered AS (
 SELECT b.department_code AS code, count() AS records,
    if(count(f.reported_cop)=count(), toString(sumOrNull(f.reported_cop)), NULL) AS amount
 FROM eligible AS b INNER JOIN (SELECT * FROM v1_facts FINAL WHERE kind='contract') AS f
 USING(source,as_of,platform,batch)
 WHERE b.status='complete' AND f.sign_date BETWEEN {from:Date} AND {to:Date}
   AND ({event:String}='' OR (f.event_id={event:String} AND f.event_evidence_ref!=''))
   AND ({category:String}='' OR (f.platform,f.record_id) IN (
      SELECT platform,from_record_id FROM v1_links FINAL WHERE source='croma-secop' AND as_of={asOf:Date}
       AND from_kind='contract' AND to_kind='budget-category' AND to_record_id={category:String}))
 GROUP BY b.department_code
)
SELECT s.code AS code,s.state AS state,m.records AS records,m.amount AS amount
FROM scoped s LEFT JOIN filtered m USING(code) ORDER BY s.code LIMIT 33
SETTINGS join_use_nulls=1,max_execution_time=5,max_rows_to_read=2000000`;

type Summary = { code:string; state:CoverageRow["state"]; records:number|null; amount:string|null };
export function projectCoverage(groups: Summary[], scope: Scope, source: string): CoverageRow[] {
  const byCode = new Map(groups.map(r => [r.code, r]));
  return codes.filter(code => !scope.department || code === scope.department).map(code => {
    const row = byCode.get(code);
    const known = row?.state === "complete" && row.records !== null && Number.isSafeInteger(row.records) && row.records >= 0;
    return { code, state:row?.state ?? "unqueried", source:row ? source : null, asOf:row ? scope.asOf : null,
      count:known ? row.records : null, amount:known && row.amount && /^-?\d+(?:\.\d{1,2})?$/.test(row.amount) ? row.amount : null };
  });
}

export async function readCoverage(scope: Scope) {
  const mode = dataSource();
  if (mode === "clickhouse-direct" && process.env.VIGIA_COVERAGE === "1") {
    try {
      const stats = await measured<Summary>(coverageSQL, scope);
      return { rows:projectCoverage(stats.rows, scope, "Croma · SECOP v1"), rowsRead:stats.rowsRead };
    } catch {
      return { rows:projectCoverage(codes.map(code => ({ code, state:"error", records:null, amount:null })),
        scope,"Croma · SECOP v1"), rowsRead:null };
    }
  }
  const initial = backup[""].data.summary;
  const match = mode === "croma-public" && !process.env.VIGIA_DATA_CUT && scope.asOf === "2026-12-12" &&
    scope.from === "2026-08-10" && scope.to === scope.asOf && scope.basis === "seat" && !scope.category && !scope.event;
  const pilot: Summary[] = match ? [{code:"27",state:"complete",records:initial.contracts,amount:String(initial.amount)}] : [];
  return {rows:projectCoverage(pilot,scope,"Croma · SECOP · captura histórica"),rowsRead:0};
}

export async function publicCoverage() {
  return (await readCoverage(coverageScope(new URLSearchParams())!)).rows;
}
