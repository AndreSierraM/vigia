import type { MapEvidence } from "./map-coordination";
import type { Municipality, Summary } from "./queries";
import { key } from "./territory";
import type { NeedMetric } from "./needs";

export type MapRow = Municipality & { territory_code?: string | null; department_code?: string | null };
export type Shape = { code: string; name: string; d: string; box: number[] };
export type Geometry = { frame: number[]; box: number[]; features: Shape[] };
export type Metric = "amount" | "contracts" | "emergency_amount" | "signals" | NeedMetric;
export type Datum = Partial<Record<Metric, number | null>> & { population?: number };
export const metrics: Record<Metric, string> = {
  amount: "Valor contratado", contracts: "Contratos", emergency_amount: "Menciones de emergencia · COP", ipm: "Pobreza multidimensional",
  signals: "Cobertura de señales · destacados",
  water:"Sin acueducto",sewerage:"Sin alcantarillado",electricity:"Sin electricidad",internet:"Sin internet",
};

type Locations = Pick<Shape, "code" | "name">[];
type Directory = { byCode: Map<string,string>; byName: Map<string,string | null> };
// Geo files are immutable; amounts and filters never enter this index.
const directories = new WeakMap<Locations, Directory>();
function directory(shapes: Locations) {
  const found = directories.get(shapes);
  if (found) return found;
  const byCode = new Map<string,string>(), byName = new Map<string,string | null>();
  for (const shape of shapes) {
    const name = key(shape.name);
    byCode.set(shape.code, name);
    byName.set(name, byName.has(name) ? null : shape.code);
  }
  const index = { byCode, byName };
  directories.set(shapes, index);
  return index;
}

export function mapValues(shapes: Locations, rows: MapRow[], summary: Summary, department: string, scope: string | null) {
  const out = new Map<string, Datum>();
  // Never spread a single-department total across locations or assume execution sites.
  if (department === "co") {
    if (scope && shapes.some(s => s.code === scope)) {
      out.set(scope, { amount: summary.amount, contracts: summary.contracts, emergency_amount: summary.emergency_amount, ipm: null });
    }
    return out;
  }
  const { byCode, byName } = directory(shapes);
  const ambiguous = new Set<string>();
  for (const row of rows) {
    if (!row.name || row.name.includes("/") || (row.department_code && row.department_code !== department)) continue;
    const code = row.territory_code;
    // Historic Croma rollups lack DIVIPOLA. Require one exact normalized match within a known department.
    const name = key(row.name);
    const id = code || (scope === department ? byName.get(name) : undefined);
    if (!id || byCode.get(id) !== name) continue;
    if (out.has(id)) ambiguous.add(id);
    else out.set(id, row);
  }
  for (const id of ambiguous) out.delete(id);
  return out;
}

// Square-root breaks preserve small municipalities beside a department capital.
// Both rendering engines and the legend must use these exact same upper bounds.
const breaks = [0.0225, 0.16, 0.5625, 1];
const ramp = ["#aed8c8", "#67b59c", "#298572", "#104f44"];
export const missing = "#d1dbd8";
export const zero = "#f8faf9";
export function mapColor(value: number | null | undefined, max: number): string {
  if (value == null || !Number.isFinite(value) || value < 0) return missing;
  if (value === 0) return zero;
  const i = breaks.findIndex(frac => value <= frac * max);
  return ramp[i < 0 ? 3 : i];
}

export function bins(max: number, metric: Metric) {
  if (!Number.isFinite(max) || max <= 0) return [];
  const step = metric === "contracts" ? 1 : 0.01;
  let previous = 0;
  return breaks.flatMap((frac, i) => {
    const upper = frac === 1 ? max : Math.floor(max * frac / step) * step;
    if (upper <= previous) return [];
    const item = { lower:previous, upper, color:ramp[i] };
    previous = upper;
    return item;
  });
}

// Comparisons are made only within a single rendered map and its active filter set.
// No comparisons of coverage percentages across different sample denominators.
export function compareTerritories(data: Map<string, Datum>, metric: Metric, a: string, b: string) {
  if (!a || a === b || a.length !== b.length || (a.length === 5 && a.slice(0,2) !== b.slice(0,2))
      || metric === "signals") return null;
  const first = data.get(a)?.[metric], second = data.get(b)?.[metric];
  if (first == null || second == null || !Number.isFinite(first) || !Number.isFinite(second)) return null;
  return { first, second, difference: first - second };
}

export function view(box: number[]): string {
  const [x, y, w, h] = box;
  const pad = Math.max(w, h) * 0.06;
  return [x - pad, y - pad, w + 2 * pad, h + 2 * pad].join(" ");
}

export function mapLayer(metric: Metric, shapes: Pick<Shape, "code">[], values: Map<string, Datum>,
  signals?: MapEvidence) {
  const result = new Map<string, Datum>();
  if (metric !== "signals") return values;
  if (signals && signals.evaluated > 0 && signals.applicable >= signals.evaluated) {
    for (const code of [signals.department, signals.municipality]) {
      if (code && values.has(code) && shapes.some(s => s.code === code)) result.set(code, { signals:signals.percentage });
    }
  }
  return result;
}
