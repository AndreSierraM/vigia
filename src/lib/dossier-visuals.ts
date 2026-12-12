import { type evaluateRisk, reviewDistribution } from "./risk";

export type RiskReport = ReturnType<typeof evaluateRisk>;
export type Signal = RiskReport["signals"][number];
export type Cohort = { eligible: number; reports: readonly RiskReport[] };

export function sameCohort(risk: RiskReport, cohort?: Cohort) {
  if (!cohort || !cohort.eligible || cohort.reports.length !== cohort.eligible ||
      cohort.reports.some(r => r.version !== risk.version || r.asOf !== risk.asOf ||
        r.policy.minCoverage !== risk.policy.minCoverage || r.policy.priceThresholdBps !== risk.policy.priceThresholdBps)) return null;
  return reviewDistribution(cohort.reports);
}

const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
export function share(ratio: number) { return decimal.format(100 * ratio) + " %"; }

// Preserve Decimal(18,2) text from the evidence table, including explicit zero.
export function pesos(value: string | number | null | undefined): string | null {
  if (value == null || (typeof value === "number" && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER))) return null;
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) return null;
  const fraction = match[2]?.padEnd(2, "0");
  return "$" + BigInt(match[1]).toLocaleString("es-CO") + (fraction && fraction !== "00" ? "," + fraction : "");
}

const day = new Intl.DateTimeFormat("es-CO", { day:"numeric", month:"short", year:"numeric", timeZone:"UTC" });
export function when(date?: string | null) {
  const cut = date?.slice(0, 10);
  return cut && /^\d{4}-\d{2}-\d{2}$/.test(cut) && Number.isFinite(Date.parse(cut)) &&
    new Date(cut).toISOString().slice(0, 10) === cut ? day.format(new Date(cut)) : null;
}

// Keep score arithmetic in evaluateRisk. Reorder only for readability.
export function rankedSignals(report: RiskReport) {
  return [...report.signals].sort((a, b) =>
    (b.severity ?? -1) - (a.severity ?? -1) || b.weight - a.weight || a.id.localeCompare(b.id));
}

export const signalHelp = {
  priceDeviationBps: ["Compras", "Cotizaciones por unidad", "Solicitar cantidades, ficha técnica y precios con flete e IVA comparables."],
  recordedSanctions: ["Jurídica", "Perfil SECOP", "Consultar el perfil y comprobar la vigencia de cada acto."],
  bids: ["Contratación", "Ofertas recibidas", "Confirmar la modalidad y revisar todas las ofertas, no solo las adjudicadas."],
  hhi: ["Analista de compras", "Participaciones por rubro", "Reunir el total de compras del rubro y su distribución entre proveedores."],
  amendmentBps: ["Supervisión", "Modificaciones del contrato", "Contrastar el monto inicial y las adiciones con los otrosíes."],
  overpaid: ["Tesorería", "Facturas y pagos", "Conciliar pagos, facturas y anticipos del mismo periodo."],
} as const;

export function observation(signal: Signal) {
  const v = signal.value;
  if (v == null) return "Sin evidencia";
  if (typeof v === "boolean") return v ? "Pago mayor a lo facturado" : "Pago no superior a lo facturado";
  if (signal.id === "recordedSanctions") return v === 1 ? "1 sanción registrada" : v + " sanciones registradas";
  if (signal.id === "bids") return v === 1 ? "1 oferta" : v + " ofertas";
  if (signal.id === "hhi") return "HHI " + v.toLocaleString("es-CO", {maximumFractionDigits: 4});
  return (v / 100).toLocaleString("es-CO", { maximumFractionDigits: 2, signDisplay: "exceptZero" }) + " %";
}

