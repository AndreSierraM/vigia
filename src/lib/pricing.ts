import { DEFAULT_POLICY } from "./risk";

export type UnitPrice = {
  id: string;
  source: "synthetic" | "SECOP" | "TVEC" | "SIPSA";
  evidence: string; // document + page/cell
  unspsc: string;
  specification: string;
  unit: string;
  quantity: number;
  unitCents: number; // Explicit per-unit amount; never derive it from the contract total.
  currency: "COP";
  vatBps: number;
  includesVat: boolean;
  includesTransport: boolean;
  territory: string;
  date: string;
};

export function validUnspsc(value: string) {
  // Retain SECOP's original prefix. Do not infer a missing version or search by substring.
  return /^(?:V[1-9]\d*\.)?\d{8}$/.test(value);
}

function supported(p: UnitPrice) {
  return !!(p.id.trim() && p.evidence.trim() && validUnspsc(p.unspsc) && p.specification.trim() &&
    p.unit.trim() && p.territory.trim() && p.currency === "COP" &&
    Number.isFinite(p.quantity) && p.quantity > 0 && Number.isSafeInteger(p.unitCents) && p.unitCents > 0 &&
    typeof p.includesVat === "boolean" && typeof p.includesTransport === "boolean" &&
    Number.isInteger(p.vatBps) && p.vatBps >= 0 && p.vatBps <= 10000 &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) &&
    new Date(p.date).toISOString().slice(0, 10) === p.date);
}

function quantile(sorted: number[], q: number) {
  const position = (sorted.length - 1) * q;
  const lo = Math.floor(position);
  return sorted[lo] + (sorted[Math.ceil(position)] - sorted[lo]) * (position - lo);
}

export function compareUnitPrices(target: UnitPrice | null, candidates: readonly UnitPrice[], config: {
  minN?: number; thresholdBps?: number; windowDays?: number; expandGeography?: boolean;
} = {}) {
  const { minN = 3, thresholdBps = DEFAULT_POLICY.priceThresholdBps, windowDays = 180, expandGeography = false } = config;
  if (!Number.isInteger(minN) || minN < 3 || !Number.isSafeInteger(thresholdBps) || thresholdBps < 0 ||
      !Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365) throw new Error("Política de precios inválida.");
  const seen = new Set<string>();
  const usable = target && supported(target) ? candidates.filter((p) => {
    const age = (Date.parse(target.date) - Date.parse(p.date)) / 86400000;
    if (!supported(p) || p.id === target.id || seen.has(p.id) || (target.source === "synthetic") !== (p.source === "synthetic") ||
        p.unspsc !== target.unspsc || p.specification !== target.specification || p.unit !== target.unit ||
        p.vatBps !== target.vatBps || p.includesVat !== target.includesVat || p.includesTransport !== target.includesTransport ||
        age < 0 || age > windowDays || p.quantity > target.quantity * 2 || p.quantity < target.quantity / 2 ||
        (!expandGeography && p.territory !== target.territory)) return false;
    seen.add(p.id);
    return true;
  }) : [];
  const info = {
    n: usable.length, asOf: target?.date ?? null, synthetic: target?.source === "synthetic",
    expanded: usable.some((p) => p.territory !== target?.territory) || windowDays > 180,
    minN, thresholdBps, windowDays,
    references: usable.map(({ id, source, unitCents, date, territory, evidence }) =>
      ({ id, source, unitCents, date, territory, evidence })),
  };
  if (!target || usable.length < minN) return {
    ...info, status: "insufficient" as const, reason: "Falta precio unitario verificable o una cohorte suficiente.",
    deviationBps: null, medianCents: null, iqrCents: null, madCents: null,
  };
  const sorted = usable.map((p) => p.unitCents).sort((a, b) => a - b);
  const medianCents = quantile(sorted, 0.5);
  const iqrCents = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  const madCents = quantile(sorted.map((x) => Math.abs(x - medianCents)).sort((a, b) => a - b), 0.5);
  const deviationBps = Math.round(10000 * ((target.unitCents - medianCents) / medianCents));
  const review = deviationBps > thresholdBps;
  return { ...info, medianCents, iqrCents, madCents, deviationBps,
    status: review ? "review" as const : "within" as const,
    reason: review ? "Requiere aclaración de precio antes de autorizar." : "No supera el umbral de esta comparación." };
}

/** A low analytical score never clears a price exception. The operational ledger decides authorization. */
export function pendingPriceReview(result: ReturnType<typeof compareUnitPrices>,
  resolution?: { reason: string; reviewedAt: string; reviewerRole: string; decision: "clarified" | "inconclusive" }) {
  return result.status === "review" && !(resolution?.decision === "clarified" &&
    resolution.reason.trim() && resolution.reviewerRole.trim() && Number.isFinite(Date.parse(resolution.reviewedAt)) &&
    Date.parse(resolution.reviewedAt) >= Date.parse(result.asOf!));
}


/** Demo only: 100 boxes of water at COP 14,000 each. Never mixed with SECOP. */
export function syntheticPriceComparison() {
  const target: UnitPrice = {
    id: "DEMO-AGUA", source: "synthetic", evidence: "Simulación · cotización A1", unspsc: "V1.50202301",
    unit: "caja", specification: "Agua 12 × 500 ml", quantity: 100, unitCents: 1400000, vatBps: 0,
    includesVat: true, includesTransport: true, currency: "COP", territory: "27001", date: "2026-12-12",
  };
  const refs = [900000, 1000000, 1100000, 99900000].map((unitCents, i) =>
    ({ ...target, id: "DEMO-" + i, evidence: "Simulación · comparables B" + (i + 1), unitCents }));
  return compareUnitPrices(target, refs);
}
