import type { Actor, Ledger } from "./ledger";

export type Coverage = "complete" | "partial" | "unknown";
export type Activity = {
  eventId: string; actorId: string; activityId: string; needId: string;
  executionCode: string | null; start: string; end: string; source: string;
  status: "presence" | "committed" | "active" | "delivered" | "cancelled";
  quantity: number | null; unit: string; beneficiaries?: number | null;
};

const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

function validate(row: Activity, knownCode: (code: string) => boolean) {
  if (![row.actorId, row.eventId, row.activityId, row.needId, row.unit, row.source].every(v => v.trim()) ||
      !validDate(row.start) || !validDate(row.end) || row.start > row.end ||
      (row.quantity !== null && (!Number.isFinite(row.quantity) || row.quantity < 0)) ||
      (row.executionCode !== null && !knownCode(row.executionCode)))
    throw Error("Actividad sin trazabilidad, período, cantidad o ubicación válidos.");
}

const identity = (a: Activity) => JSON.stringify([a.eventId, a.actorId, a.activityId]);

/** One current state per actor/activity. Candidate is a proposal, not a delivery.
 * Documented need is for exactly the candidate's event, window, execution site and unit.
 * No prices, inferred beneficiaries or automatic blocking. */
export function coordinateWith(knownCode: (code: string) => boolean, candidate: Activity, activities: Activity[], coverage: Coverage,
    target?: { required: number; source: string }) {
  validate(candidate, knownCode);
  if (target && (!Number.isFinite(target.required) || target.required < 0 || !target.source.trim()))
    throw Error("Necesidad sin fuente o cantidad válida.");
  const unique = new Map<string, Activity>();
  for (const row of activities) {
    validate(row, knownCode);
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
  const remaining = complete && target
    ? Math.max(0, target.required - comparable.reduce((sum,a) => sum + a.quantity!,0)) : null;
  const complement = remaining !== null && candidate.quantity !== null && candidate.quantity <= remaining;
  const proposed = candidate.status === "committed" || candidate.status === "active";
  const alert = !proposed || !candidate.quantity || !evidence.length ? null : complement
    ? "complementary" : "possible_overlap";
  return {
    coverage, delivered, gap, evidence, alternative:alert === "possible_overlap" ? remaining : null, targetSource: target?.source ?? null,
    state: relevant.length ? "activity" : complete ? "no_activity" : "no_data",
    alert, actions: alert === "possible_overlap" ? ["Revisar soportes", "Reorientar propuesta"] : [],
    reason: alert === "possible_overlap" ?
      "Otro actor, misma necesidad, municipio de ejecución, unidad y período coincidente. No prueba duplicidad." :
      alert === "complementary" ? "La suma propuesta cabe en la necesidad documentada." : null,
  };
}

/** Synthetic baseline only. No relationship to SECOP or any real organization. */
const pilot = { executionCode: "27001", start: "2026-10-01", end: "2026-10-31" };
const target = {required: 80000, source: "Meta simulada SIM-AGUA"};
export function actorLabel(actor: Actor): string {
  if (actor.id === "alcaldia") return "Alcaldía";
  if (actor.id === "ong") return "ONG local";
  const sequence = /^sim-(\d{1,4})$/.exec(actor.id)?.[1];
  return (actor.type ?? "Actor") + " " + (sequence ?? "demo");
}

export function demoProposal(ledger: Ledger, actor = "alcaldia", bucket = "agua",
    quantity = bucket === "agua" ? 30000 : 100): Activity {
  return {...pilot, eventId:ledger.emergency, actorId:actor, activityId:"proposal", needId:bucket,
    status:"committed", quantity, unit:bucket === "agua" ? "litros" : "kits", source:"Propuesta simulada"};
}

/** One activity per allocation. The same received invoice cannot become a second delivery
 * on authorization. A partial bill doesn't establish quantity delivered; never prorate COP. */
export function demoActivities(ledger: Ledger): Activity[] {
  const activities: Activity[] = [];
  if (ledger.emergency === "SIM-CHOCO" && ledger.actors.some(a => a.id === "ong")) {
    activities.push({...demoProposal(ledger, "ong", "agua", 56000), activityId:"prior", status:"delivered",
      source:"Acta previa SIM-4W · fuera del presupuesto"});
  }
  for (const row of ledger.allocations) {
    const a = row.activity;
    if (!a || a.actorId !== row.actor || a.eventId !== ledger.emergency || row.bucket !== a.needId ||
        a.executionCode !== pilot.executionCode) continue;
    const invoices = ledger.invoices.filter(i => i.allocation === row.id);
    const received = invoices.reduce((sum,i) => sum + (i.received ? i.amount : 0),0);
    activities.push({...a, activityId:"reservation:" + row.id,
      status:received === row.amount ? "delivered" : invoices.length ? "active" : "committed",
      source:received === row.amount ? "Recibido de la sesión" : "Reserva de la sesión"});
  }
  return activities;
}

export function reviewProposal(ledger: Ledger, activity: Activity) {
  const activities = demoActivities(ledger);
  const inScope = ledger.emergency === "SIM-CHOCO" && activity.eventId === ledger.emergency &&
    activity.executionCode === pilot.executionCode && activity.needId === "agua" && activity.unit === "litros" &&
    activity.start === pilot.start && activity.end === pilot.end;
  const complete = inScope && activities.some(a => a.activityId === "prior") &&
    ledger.allocations.every(a => a.bucket !== "agua" ||
      activities.some(item => item.activityId === "reservation:" + a.id));
  return coordinateWith(code => code === pilot.executionCode, activity, activities, complete ? "complete" : "partial",
    inScope ? target : undefined);
}

export function demoCoordination(ledger: Ledger) {
  const proposal = demoProposal(ledger);
  const first = reviewProposal(ledger, proposal);
  const revised = first.alternative ? reviewProposal(ledger, {...proposal, quantity:first.alternative}).reason : null;
  return {...pilot, unit:proposal.unit, proposal:proposal.quantity, required:target.required,
    delivered:first.delivered, gap:first.gap, reason:first.reason, revised, alternative:first.alternative};
}

export function actorBalances(ledger: Ledger) {
  return ledger.actors.map(actor => {
    const allocations = ledger.allocations.filter(a => a.actor === actor.id);
    const ids = new Set(allocations.map(a => a.id));
    const bills = ledger.invoices.filter(i => ids.has(i.allocation));
    const committed = actor.evidence.trim() ? actor.amount : 0;
    const reserved = allocations.reduce((sum,a) => sum + a.amount,0);
    const invoiced = bills.reduce((sum,i) => sum + i.amount,0);
    const authorized = bills.reduce((sum,i) => sum + (i.authorized ? i.amount : 0),0);
    return {actor, committed, reserved, invoiced, authorized, available:Math.max(0,committed-reserved),
      excess:Math.max(0,reserved-committed)};
  });
}
