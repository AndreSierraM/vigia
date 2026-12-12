/** Priority for human review. Never an authorization or a finding of misconduct. */
export const MODEL_VERSION = "vigia-1.0.0";
export const DEFAULT_POLICY = { minCoverage: 0.6, priceThresholdBps: 2000 } as const;
export type RiskFacts = {
  asOf: string;
  priceDeviationBps?: number | null;
  recordedSanctions?: number | null;
  bids?: number | null;
  competitive?: boolean;
  hhi?: number | null; // Full supplier universe, 0 through 1, not top-k.
  amendmentBps?: number | null;
  overpaid?: boolean | null;
};

const catalog = {
  priceDeviationBps: [30, "Precio unitario", "Verificar comparables", "No usar valores globales."],
  recordedSanctions: [10, "Sanciones registradas", "Revisar el acto", "No implica inhabilidad."],
  bids: [10, "Oferta única", "Verificar ofertas", "Solo en procesos competitivos."],
  hhi: [10, "Concentración", "Revisar la cohorte", "No usar un listado parcial."],
  amendmentBps: [15, "Adiciones", "Revisar modificaciones", "Puede haber ampliación del alcance."],
  overpaid: [25, "Pago superior a facturación", "Conciliar saldos", "Descartar anticipos y desfases de corte."],
} as const;
type Id = keyof typeof catalog;
const ids = Object.keys(catalog) as Id[];

function severity(id: Id, facts: RiskFacts, threshold: number): number | null {
  const v = facts[id];
  if (id === "overpaid") return typeof v === "boolean" ? Number(v) : null;
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  if (id === "hhi") return v > 0 && v <= 1 ? Number(v > 0.25) : null;
  if (!Number.isSafeInteger(v)) return null;
  if (id === "priceDeviationBps") return v >= -10000 ? Number(v > threshold) : null;
  if (v < 0) return null;
  if (id === "recordedSanctions") return Number(v > 0);
  if (id === "bids") return facts.competitive === true && v > 0 ? Number(v === 1) : null;
  return Number(v > 2500);
}

export function evaluateRisk(facts: RiskFacts, config: { minCoverage?: number; priceThresholdBps?: number } = {}) {
  const { minCoverage, priceThresholdBps } = { ...DEFAULT_POLICY, ...config };
  if (!(minCoverage > 0 && minCoverage <= 1) || !Number.isSafeInteger(priceThresholdBps)
      || priceThresholdBps < 0 || !Number.isFinite(Date.parse(facts.asOf))) {
    throw new RangeError("Corte o política inválidos.");
  }
  const rows = ids.filter((id) => id !== "bids" || facts.competitive !== false).map((id) => {
    const [weight, label, action, limitation] = catalog[id];
    const s = severity(id, facts, priceThresholdBps);
    return { id, label, weight, action, limitation, value: s === null ? null : facts[id]!, severity: s };
  });
  const applicable = rows.reduce((total, r) => total + r.weight, 0);
  const evaluated = rows.reduce((total, r) => total + (r.severity !== null ? r.weight : 0), 0);
  const coverage = evaluated / applicable;
  const signals = rows.map((r) => ({
    ...r, contribution: r.severity === null ? null : 100 * r.weight * r.severity / evaluated,
  }));
  const score = coverage >= minCoverage ? Math.round(signals.reduce((sum, r) => sum + (r.contribution ?? 0), 0)) : null;
  return {
    version: MODEL_VERSION, asOf: facts.asOf, policy: { minCoverage, priceThresholdBps },
    applicable, evaluated, coverage, signals, score,
  };
}

export function reviewDistribution(reports: ReadonlyArray<ReturnType<typeof evaluateRisk>>) {
  const scored = reports.flatMap((r) => r.score === null ? [] : [r.score]);
  return { population: reports.length, evaluated: scored.length, insufficient: reports.length - scored.length,
    below30: scored.filter((n) => n < 30).length, from30to59: scored.filter((n) => n >= 30 && n < 60).length,
    atLeast60: scored.filter((n) => n >= 60).length };
}

type Resolution = "clarified" | "inconsistency" | "inconclusive";
type Review = { state: "detected" | "reviewing" | Resolution; at: string; reason: string; reviewerRole: string };
/** Internal, append-only interaction. Persist and authorize separately before production. */
export function appendReview(history: readonly Review[], event: Review): readonly Review[] {
  const previous = history.at(-1);
  const valid = !previous ? event.state === "detected"
    : previous.state === "reviewing" ? ["clarified", "inconsistency", "inconclusive"].includes(event.state)
    : event.state === "reviewing";
  if (!valid || !event.reason.trim() || !event.reviewerRole.trim() || !Number.isFinite(Date.parse(event.at))
    || (previous && Date.parse(event.at) < Date.parse(previous.at))) throw new Error("Transición de revisión inválida.");
  return [...history, { ...event }];
}

/** Only allowlisted analytical values and states. Do not publish internal reasons or names. */
export function publicEvidence(report: ReturnType<typeof evaluateRisk>, history: readonly Review[]) {
  return { version: report.version, asOf: report.asOf, policy: report.policy,
    score: report.score, coverage: report.coverage,
    signals: report.signals.map(({ id, weight, value, severity, contribution }) =>
      ({ id, weight, value, severity, contribution })),
    history: history.map(({ state, at }) => ({ state, at })) };
}
