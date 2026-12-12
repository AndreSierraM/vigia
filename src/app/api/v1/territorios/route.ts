import { filterError, loadStats, preparedFilters, sourceMetadata } from "@/app/data";
import { dataSource } from "@/lib/observatory";
import { mapValues } from "@/lib/map-values";
import index from "@/lib/map-index.json";

const allowed = new Set(["nivel", "departamento", "bbox", "q", "municipio", "modalidad", "emergencia"]);
const regions = Object.entries(index).map(([code, [name, ...bounds]]) =>
  ({ code, name: String(name), bounds: bounds.map(Number) }));
const departments = new Set(regions.filter(r => r.code.length === 2).map(r => r.code));
const pilot = "27";

function bbox(input: string | null) {
  if (input === null) return [-180, -90, 180, 90];
  const parts = input.split(",");
  if (input.length > 100 || parts.length !== 4 || parts.some(s => !/^-?\d{1,3}(?:\.\d+)?$/.test(s))) return null;
  const [w, s, e, n] = parts.map(Number);
  return w >= -180 && e <= 180 && s >= -90 && n <= 90 && w < e && s < n ? [w,s,e,n] : null;
}

export async function GET(request: Request) {
  const source = dataSource();
  const headers = { "X-Data-Source": source, "Cache-Control": "private, no-store" };
  const params = new URL(request.url).searchParams;
  const nivel = params.get("nivel") ?? "departamento";
  const dept = params.get("departamento");
  const box = bbox(params.get("bbox"));
  const invalid = filterError(params);
  if (!box || invalid || [...params.keys()].some(k => !allowed.has(k) || params.getAll(k).length !== 1)
    || !["departamento", "municipio"].includes(nivel) || (dept !== null && !departments.has(dept))
    || (nivel === "municipio" && !dept)) {
    return Response.json({ source, error: invalid ?? "Revisa nivel, departamento DIVIPOLA, bbox oeste,sur,este,norte y filtros." },
      { status: 400, headers });
  }
  const [w,s,e,n] = box;
  const visible = regions.filter(r => {
    const [x0,y0,x1,y1] = r.bounds;
    return r.code.length === (nivel === "municipio" ? 5 : 2) && (!dept || r.code.startsWith(dept))
      && x0 <= e && x1 >= w && y0 <= n && y1 >= s;
  });
  const coverage = "Sede de la entidad en Chocó (27), no lugar de ejecución. El recuadro filtra límites, no recorta cifras.";
  const base = { source, simulated: source === "clickhouse-demo", nivel, coverage, total: visible.length };
  const blank = visible.map(({code,name}) => ({code, name, metrics:null}));
  // Avoid querying a paid source for regions outside the current pilot.
  if (!visible.some(r => r.code.startsWith(pilot))) {
    return Response.json({ ...base, covered:0, territories:blank }, { headers });
  }
  try {
    const data = await loadStats(preparedFilters(params));
    const values = mapValues(visible, data.municipalities, data.summary, nivel === "municipio" ? pilot : "co", pilot);
    const territories = blank.map(({code, name}) => {
      const v = values.get(code);
      return { code, name, metrics:v ? { contracts:v.contracts, amount:v.amount,
        emergency_amount:v.emergency_amount, ipm:v.ipm, population:v.population ?? null } : null };
    });
    return Response.json({ ...sourceMetadata(data), ...base, covered:values.size, territories }, { headers });
  } catch {
    return Response.json({ source, error:"No se pudieron consultar los agregados." }, { status:503, headers });
  }
}
