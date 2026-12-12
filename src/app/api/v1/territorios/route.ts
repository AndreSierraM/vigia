import { Busy } from "@/lib/aggregate-cache";
import { filterError, loadStats, preparedFilters, sourceMetadata } from "@/app/data";
import { dataSource } from "@/lib/observatory";
import { mapValues } from "@/lib/map-values";
import { mapEvidence } from "@/lib/map-coordination";
import { coverageScope, readCoverage } from "@/lib/territorial-coverage";
import index from "@/lib/map-index.json";

const allowed = new Set(["nivel", "departamento", "bbox", "capa", "q", "municipio", "modalidad", "emergencia"]);
const coverageFields = new Set(["nivel","departamento","bbox","capa","corte","desde","hasta","base","evento","rubro"]);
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

  const params = new URL(request.url).searchParams;
  const layer = params.get("capa");
  const headers = { "X-Data-Source": source, "Cache-Control": "private, no-store" };
  const nivel = params.get("nivel") ?? "departamento";
  const dept = params.get("departamento");
  const box = bbox(params.get("bbox"));
  const invalid = filterError(params) ?? (params.get("municipio")?.includes("/") ? "Indica una sola sede." : null);
  const catalog = layer === "coverage";
  if (!box || invalid || (layer !== null && !["signals","coverage"].includes(layer))
    || [...params.keys()].some(k => !(catalog ? coverageFields : allowed).has(k) || params.getAll(k).length !== 1)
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
  if (catalog) {
    const scope = coverageScope(params);
    if (!scope || nivel !== "departamento") return Response.json({error:"Revisa el corte, el intervalo y la base territorial de la capa departamental."}, {status:400,headers});
    const result = await readCoverage(scope);
    const wanted = new Set(visible.map(r => r.code));
    const territories = result.rows.filter(r => wanted.has(r.code));
    return Response.json({ source, nivel, scope, rowsRead:result.rowsRead, territories,
      total:territories.length, covered:territories.filter(r => r.state === "complete").length,
      coverage: "Contratación por lote, no daño ni pagos. Los territorios sin consulta carecen de métricas." },
      {status:result.rowsRead === null ? 503 : 200,headers});
  }
  const coverage = "Sede de la entidad en Chocó (27), no lugar de ejecución. El recuadro filtra límites, no recorta cifras.";
  const base = { source, simulated: source === "clickhouse-demo", nivel, coverage, total: visible.length };
  const blank = visible.map(({code,name}) => ({code, name, metrics:null}));
  // Avoid querying a paid source for regions outside the current pilot.
  if (!visible.some(r => r.code.startsWith(pilot))) {
    return Response.json({ ...base, covered:0, territories:blank }, { headers });
  }
  try {
    const filters = preparedFilters(params);
    const data = await loadStats(filters);
    const signals = await mapEvidence(data, params.get("municipio") ?? "", source);
    const values = mapValues(visible, data.municipalities, data.summary, nivel === "municipio" ? pilot : "co", pilot);
    const territories = blank.map(({code, name}) => {
      const v = values.get(code);
      const evidence = signals && (code === signals.department || code === signals.municipality) && v ? signals : null;
      if (layer === "signals") return { code, name, metrics:evidence };
      return { code, name, metrics:v ? { contracts:v.contracts, amount:v.amount,
        emergency_amount:v.emergency_amount, ipm:v.ipm, population:v.population && v.population > 0 ? v.population : null, signals:evidence } : null };
    });
    return Response.json({ ...sourceMetadata(data), ...base, covered:territories.filter(r => r.metrics !== null).length, territories },
      { headers:{...headers, "X-Vigia-Cache":data.cache.state} });
  } catch (error) {
    if (error instanceof Busy) return Response.json({error:"Demasiadas consultas. Reintenta en unos segundos.",source},
      {status:429,headers:{...headers,"Retry-After":"5"}});
    return Response.json({ source, error:"No se pudieron consultar los agregados." }, { status:503, headers });
  }
}
