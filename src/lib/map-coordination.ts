import { coordinate, type Activity } from "./coordination";
import { resolveMunicipality } from "./canonical";
import { supplierEvidence } from "./supplier";
import { dossier, validReference } from "@/app/data";
import type { Stats } from "./queries";
import type { MapRow } from "./map-values";
import { key } from "./territory";

// Run on the server: the UI receives the result, not a full geographic directory.
export function coordinationExercise() {
  const proposal: Activity = {
    eventId:"SIM-CHOCO", actorId:"Alcaldía", activityId:"A", needId:"agua",
    executionCode:"27001", start:"2026-10-01", end:"2026-10-31",
    status:"committed", quantity:30, unit:"litros", source:"Propuesta de prueba",
  };
  const delivered: Activity = {...proposal, actorId:"ONG", activityId:"B", status:"delivered", quantity:70, source:"Recibido de prueba"};
  const target = {required:80,source:"Necesidad de prueba"};
  const first = coordinate(proposal,[delivered],"complete",target);
  const revised = coordinate({...proposal,quantity:first.gap},[delivered],"complete",target);
  return {
    executionCode: proposal.executionCode, start:proposal.start, end:proposal.end, unit:proposal.unit,
    proposal:proposal.quantity, required:target.required, delivered:first.delivered,
    gap:first.gap, reason:first.reason, revised:revised.reason,
  };
}

export type MapDemo = ReturnType<typeof coordinationExercise>;

/** The top contracts have no execution geometry. A municipal slice is valid
 * only when the whole filtered result reconciles to one unambiguous seat. */
function filteredSeat(data: Stats, municipality: string) {
  const rows: MapRow[] = data.municipalities.filter(r => r.contracts > 0);
  const row = rows[0];
  if (!municipality || municipality.includes("/") || rows.length !== 1 ||
      typeof row.name !== "string" || key(row.name) !== key(municipality) ||
      row.contracts !== data.summary.contracts || row.amount !== data.summary.amount ||
      (row.department_code && row.department_code !== "27")) return null;
  return resolveMunicipality({ code:row.territory_code, city:row.name, departmentCode:"27" });
}

export async function mapEvidence(data: Stats, municipality: string, source: string) {
  if (source === "clickhouse-demo" || !data.largest.length || !data.summary.contracts) return null;
  const seen = new Set<string>();
  let evaluated = 0, applicable = 0, withEvidence = 0;
  const cut = new Date().toISOString();
  for (const contract of data.largest) {
    if (typeof contract.id !== "string" || !validReference(contract.id) || seen.has(contract.id)) return null;
    seen.add(contract.id);
    // Same local public snapshot and weights as the passport. Never use the paid resolver here.
    const profile = await supplierEvidence(contract.id).catch(() => null);
    const report = dossier(contract, profile?.asOf ?? cut, profile?.sanctions).risk;
    applicable += report.applicable;
    evaluated += report.evaluated;
    if (report.evaluated > 0) withEvidence++;
  }
  if (!evaluated || !applicable || seen.size > data.summary.contracts) return null;
  return { department:"27", municipality:filteredSeat(data, municipality), sample:seen.size, withEvidence,
    evaluated, applicable, percentage:evaluated / applicable * 100 };
}
export type MapEvidence = Awaited<ReturnType<typeof mapEvidence>>;
