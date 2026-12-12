import { resolveMunicipality } from "./canonical";

type Coverage = "complete" | "partial" | "unknown";
export type Activity = {
  eventId: string; actorId: string; activityId: string; needId: string;
  executionCode: string | null; start: string; end: string; source: string;
  status: "presence" | "committed" | "active" | "delivered" | "cancelled";
  quantity: number | null; unit: string; beneficiaries?: number | null;
};

const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

function validate(row: Activity) {
  if (![row.actorId, row.eventId, row.activityId, row.needId, row.unit, row.source].every(v => v.trim()) ||
      !validDate(row.start) || !validDate(row.end) || row.start > row.end ||
      (row.quantity !== null && (!Number.isFinite(row.quantity) || row.quantity < 0)) ||
      (row.executionCode !== null && !resolveMunicipality({code:row.executionCode})))
    throw Error("Actividad sin trazabilidad, período, cantidad o ubicación válidos.");
}

const identity = (a: Activity) => JSON.stringify([a.eventId, a.actorId, a.activityId]);

/** One current state per actor/activity. Candidate is a proposal, not a delivery.
 * Documented need is for exactly the candidate's event, window, execution site and unit.
 * No prices, inferred beneficiaries or automatic blocking. */
export function coordinate(candidate: Activity, activities: Activity[], coverage: Coverage,
    target?: { required: number; source: string }) {
  validate(candidate);
  if (target && (!Number.isFinite(target.required) || target.required < 0 || !target.source.trim()))
    throw Error("Necesidad sin fuente o cantidad válida.");
  const unique = new Map<string, Activity>();
  for (const row of activities) {
    validate(row);
    const id = identity(row);
    if (id === identity(candidate)) continue;
    const prior = unique.get(id);
    if (prior && (Object.keys({...prior,...row}) as (keyof Activity)[]).some(k => prior[k] !== row[k]))
      throw Error("Actividad con dos versiones; seleccionar el corte antes de sumar.");
    unique.set(id, row);
  }
  const relevant = [...unique.values()].filter(a => candidate.executionCode &&
    a.eventId === candidate.eventId && a.needId === candidate.needId &&
    a.executionCode === candidate.executionCode && a.start <= candidate.end && a.end >= candidate.start &&
    a.status !== "cancelled" && a.status !== "presence");
  const comparable = relevant.filter(a => a.unit === candidate.unit);
  const evidence = comparable.filter(a => a.actorId !== candidate.actorId && a.quantity !== null && a.quantity > 0);
  const complete = coverage === "complete" && !!candidate.executionCode && relevant.every(a =>
    a.unit === candidate.unit && a.quantity !== null && a.start >= candidate.start && a.end <= candidate.end);
  const delivered = complete ? comparable.reduce((sum,a) => sum + (a.status === "delivered" ? a.quantity! : 0),0) : null;
  const gap = target && delivered !== null ? Math.max(0, target.required - delivered) : null;
  const complement = complete && target && candidate.quantity !== null &&
    comparable.reduce((sum,a) => sum + a.quantity!,candidate.quantity) <= target.required;
  const proposed = candidate.status === "committed" || candidate.status === "active";
  const alert = !proposed || !candidate.quantity || !evidence.length ? null : complement
    ? "complementary" : "possible_overlap";
  return {
    coverage, delivered, gap, evidence, targetSource: target?.source ?? null,
    state: relevant.length ? "activity" : complete ? "no_activity" : "no_data",
    alert, actions: alert === "possible_overlap" ? ["Revisar soportes", "Reorientar propuesta"] : [],
    reason: alert === "possible_overlap" ?
      "Otro actor, misma necesidad, municipio de ejecución, unidad y período coincidente. No prueba duplicidad." :
      alert === "complementary" ? "La suma propuesta cabe en la necesidad documentada." : null,
  };
}
