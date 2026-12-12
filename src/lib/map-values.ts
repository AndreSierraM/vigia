import type { MapDemo, MapEvidence } from "./map-coordination";
import type { Municipality, Summary } from "./queries";
import { key } from "./territory";

export type MapRow = Municipality & { territory_code?: string | null; department_code?: string | null };
export type Shape = { code: string; name: string; d: string; box: number[] };
export type Geometry = { frame: number[]; box: number[]; features: Shape[] };
export type Metric = "amount" | "contracts" | "ipm" | "emergency_amount" | "signals" | "4w";
export type Datum = Partial<Record<Metric, number | null>> & { population?: number };
export const metrics: Record<Metric, string> = {
  amount: "Valor contratado", contracts: "Contratos", emergency_amount: "Menciones de emergencia · COP", ipm: "Pobreza multidimensional",
  signals: "Cobertura de señales · destacados", "4w": "Brecha de agua · simulación 4W",
};

export function mapValues(shapes: Pick<Shape, "code" | "name">[], rows: MapRow[], summary: Summary, department: string, scope: string | null) {
  const out = new Map<string, Datum>();
  // Never spread a single-department total across locations or assume execution sites.
  if (department === "co") {
    if (scope && shapes.some(s => s.code === scope)) {
      out.set(scope, { amount: summary.amount, contracts: summary.contracts, emergency_amount: summary.emergency_amount, ipm: null });
    }
    return out;
  }
  const ambiguous = new Set<string>();
  for (const row of rows) {
    if (!row.name || row.name.includes("/") || (row.department_code && row.department_code !== department)) continue;
    const code = row.territory_code;
    // Historic Croma rollups lack DIVIPOLA. Require one exact normalized match within a known department.
    const candidates = code
      ? shapes.filter(s => s.code === code && key(s.name) === key(row.name))
      : scope === department ? shapes.filter(s => key(s.name) === key(row.name)) : [];
    if (candidates.length !== 1) continue;
    const id = candidates[0].code;
    if (out.has(id)) ambiguous.add(id);
    else out.set(id, row);
  }
  for (const id of ambiguous) out.delete(id);
  return out;
}

export function mapColor(value: number | null | undefined, max: number): string {
  if (value == null || !Number.isFinite(value)) return "#d8deda";
  if (value === 0) return "#f7f8f5";
  const ratio = Math.sqrt(Math.max(0, value) / Math.max(1, max));
  return ratio <= 0.15 ? "#b4dbbc" : ratio <= 0.4 ? "#69b599" : ratio <= 0.75 ? "#2c876e" : "#134f43";
}

export function view(box: number[]): string {
  const [x, y, w, h] = box;
  const pad = Math.max(w, h) * 0.06;
  return [x - pad, y - pad, w + 2 * pad, h + 2 * pad].join(" ");
}

// Never put simulated liters and procurement amounts on the same feature state.
export function mapLayer(metric: Metric, shapes: Pick<Shape, "code">[], values: Map<string, Datum>,
  signals?: MapEvidence, demo?: MapDemo) {
  const result = new Map<string, Datum>();
  if (metric === "4w") {
    if (demo?.executionCode && demo.gap != null && demo.unit === "litros" &&
        shapes.some(s => s.code === demo.executionCode)) result.set(demo.executionCode, {"4w":demo.gap});
    return result;
  }
  if (metric !== "signals") return values;
  if (signals && signals.evaluated > 0 && signals.applicable >= signals.evaluated) {
    for (const code of [signals.department, signals.municipality]) {
      if (code && values.has(code)) result.set(code, { signals:signals.percentage });
    }
  }
  return result;
}
