import { DEFAULT_POLICY } from "./risk";

export type UnitPrice = {
  id: string;
  source: "synthetic" | "SECOP" | "TVEC" | "SIPSA";
  evidence: string; // Human-readable reference, never the contents of a document.
  locator?: { document: string; page?: number; cell?: string }; // Required outside the simulation.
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

function hasLocator(p: UnitPrice) {
  if (p.source === "synthetic") return true;
  const loc = p.locator;
  return ["SECOP", "TVEC", "SIPSA"].includes(p.source) && !!loc && typeof loc.document === "string" &&
    !!loc.document.trim() && ((typeof loc.page === "number" && Number.isSafeInteger(loc.page) && loc.page > 0) ||
      (typeof loc.cell === "string" && /^[A-Z]{1,3}[1-9]\d{0,6}$/.test(loc.cell)));
}

function supported(p: UnitPrice) {
  if (!p || !hasLocator(p) || [p.id, p.evidence, p.specification, p.unit, p.territory, p.unspsc, p.date]
      .some(value => typeof value !== "string" || !value.trim())) return false;
  return !!(validUnspsc(p.unspsc) && p.currency === "COP" &&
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
  // One independent observation per source document. Discard ambiguous, conflicting duplicates
  // rather than choosing the first price seen. Synthetic examples have their own IDs.
  const documentKey = (p: UnitPrice) => (p.source === "synthetic" ? p.id : p.locator!.document).trim();
  const eligible = target && supported(target) ? candidates.filter((p) => {
    if (!supported(p) || p.id.trim() === target.id.trim() || documentKey(p) === documentKey(target)) return false;
    const age = (Date.parse(target.date) - Date.parse(p.date)) / 86400000;
    if ((target.source === "synthetic") !== (p.source === "synthetic") ||
        p.unspsc !== target.unspsc || p.specification !== target.specification || p.unit !== target.unit ||
        p.vatBps !== target.vatBps || p.includesVat !== target.includesVat || p.includesTransport !== target.includesTransport ||
        age < 0 || age > windowDays || p.quantity > target.quantity * 2 || p.quantity < target.quantity / 2 ||
        (!expandGeography && p.territory !== target.territory)) return false;
    return true;
  }) : [];
  const seen = new Map<string, UnitPrice>();
  const conflicts = new Set<string>();
  for (const p of eligible) {
    const key = documentKey(p);
    const prev = seen.get(key);
    if (prev && (prev.unitCents !== p.unitCents || prev.quantity !== p.quantity || prev.date !== p.date ||
        prev.territory !== p.territory || prev.source !== p.source)) conflicts.add(key);
    if (!prev || prev.id > p.id) seen.set(key, p);
  }
  const idCounts = new Map<string, number>();
  for (const { id } of seen.values()) idCounts.set(id.trim(), (idCounts.get(id.trim()) ?? 0) + 1);
  const usable = [...seen.values()].filter(p => !conflicts.has(documentKey(p)) && idCounts.get(p.id.trim()) === 1)
    .sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id));
  const info = {
    n: usable.length, asOf: target?.date ?? null, synthetic: target?.source === "synthetic",
    expanded: usable.some((p) => p.territory !== target?.territory) || windowDays > 180,
    minN, thresholdBps, windowDays,
    references: usable.map(({ id, source, unitCents, quantity, date, territory, evidence, locator }) =>
      ({ id, source, unitCents, quantity, date, territory, evidence,
        ...(locator && { locator: { document: locator.document, page: locator.page, cell: locator.cell } }) })),
  };
  if (!target || usable.length < minN) return {
    ...info, status: "insufficient" as const, reason: "Falta precio unitario verificable o una cohorte suficiente.",
    deviationBps: null, medianCents: null, lowerQuartile: null, upperQuartile: null, iqrCents: null, madCents: null,
  };
  const sorted = usable.map((p) => p.unitCents).sort((a, b) => a - b);
  const medianCents = quantile(sorted, 0.5);
  const lowerQuartile = quantile(sorted, 0.25), upperQuartile = quantile(sorted, 0.75);
  const iqrCents = upperQuartile - lowerQuartile;
  const madCents = quantile(sorted.map((x) => Math.abs(x - medianCents)).sort((a, b) => a - b), 0.5);
  // Work with twice the median to preserve half-cent medians and exact basis-point rounding.
  const twiceMedian = BigInt(sorted[Math.floor((sorted.length - 1) / 2)]) + BigInt(sorted[Math.floor(sorted.length / 2)]);
  const rounded = (20000n * BigInt(target.unitCents) + twiceMedian / 2n) / twiceMedian - 10000n;
  const deviationBps = rounded > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(rounded);
  const review = rounded > BigInt(thresholdBps);
  return { ...info, medianCents, lowerQuartile, upperQuartile, iqrCents, madCents, deviationBps,
    status: review ? "review" as const : "within" as const,
    reason: review ? "Requiere aclaración de precio antes de autorizar." : "No supera el umbral de esta comparación." };
}

/** A low analytical score never clears a price exception. The operational ledger decides authorization. */
export function pendingPriceReview(result: ReturnType<typeof compareUnitPrices>,
  resolution?: { reason: string; reviewedAt: string; reviewerRole: string; decision: "clarified" | "inconclusive" }) {
  if (result.status === "insufficient") return true; // A note cannot replace missing comparables.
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


/** Explicit synthetic quote; the reference lot remains fixed and comparable only
 * within the existing cohort's quantity/specification rules. */
export function quoteDemoWater(quantity: number, priceCop: number) {
  const reference: UnitPrice = {
    id: "DEMO-WATER-QUOTE", source: "synthetic", evidence: "Cotización introducida en la simulación",
    unspsc: "V1.50202301", specification: "Agua 12 × 500 ml", unit: "caja",
    quantity: 100, unitCents: 1000000, currency: "COP", vatBps: 0,
    includesVat: true, includesTransport: true, territory: "27001", date: "2026-12-12",
  };
  const refs = [900000, 1000000, 1100000].map((unitCents, i) => ({
    ...reference, id: "SIM-REF-" + i, evidence: "Referencia sintética " + (i + 1), unitCents,
  }));
  return compareUnitPrices({ ...reference, quantity, unitCents: priceCop * 100 }, refs);
}
