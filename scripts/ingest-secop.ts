/**
 * SECOP I + II públicos, sin token ni Croma. Solo evidencia de contratación,
 * nunca facturas, pagos, precios unitarios ni clasificación de emergencia.
 * pnpm exec tsx scripts/ingest-secop.ts --from 2026-08-10 --to 2026-12-12
 * Para --write: ClickHouse local con CLICKHOUSE_DATABASE=vigia_secop.
 * No sumar con Croma ni con escenarios de prueba. Consultar un solo corte:
 * SELECT * FROM secop_public_contracts FINAL WHERE batch = '...'
 */
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { clickhouse, insert, rows } from "../src/lib/clickhouse";
import { loadEnv, required } from "../src/lib/env";

const { values } = parseArgs({ options: {
  from: { type: "string", default: "2026-08-10" },
  to: { type: "string", default: "2026-12-12" },
  write: { type: "boolean", default: false },
} });

const sources = [
  { platform: "secop_i", dataset: "f789-7hwg", id: "uid", dep: "departamento_entidad",
    city: "municipio_entidad", date: "fecha_de_firma_del_contrato", value: "cuantia_contrato",
    state: "estado_del_proceso", link: "ruta_proceso_en_secop_i" },
  { platform: "secop_ii", dataset: "jbjy-vk9h", id: "id_contrato", dep: "departamento",
    city: "ciudad", date: "fecha_de_firma", value: "valor_del_contrato", state: "estado_contrato", link: "urlproceso" },
] as const;

function day(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s) throw Error("Fecha inválida: use AAAA-MM-DD.");
  return Date.parse(s);
}
const start = day(values.from), end = day(values.to), DAY = 86400000;
if (start > end || end - start > 365 * DAY) throw Error("Use un intervalo ordenado de hasta 366 días.");
const stop = new Date(end + DAY).toISOString().slice(0, 10);

function publicLink(link: unknown): string {
  const raw = typeof link === "string" ? link :
    (link && typeof link === "object" && "url" in link ? link.url : null);
  if (typeof raw !== "string" || !URL.canParse(raw)) return "";
  const url = new URL(raw);
  if (!["community.secop.gov.co", "www.contratos.gov.co", "www.secop.gov.co"].includes(url.hostname)
    || !["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
  return url.href;
}

type Source = (typeof sources)[number];
type Row = { id: string; dataset: string; entity: string; entity_city: string;
  status: string; sign_date: string; value_cop: string; url: string };
async function read(source: Source) {
  const { platform, dataset, id, dep, city, date, state, value, link } = source;
  const query = new URL("https://www.datos.gov.co/resource/" + dataset + ".json");
  query.searchParams.set("$select", [id, "nombre_entidad", city, date, state, value, link].join(","));
  query.searchParams.set("$where", dep + "='Chocó' AND " + date + ">='" + values.from +
    "T00:00:00' AND " + date + "<'" + stop + "T00:00:00'");
  query.searchParams.set("$order", id + " ASC");
  // Una petición acotada por plataforma; rechazar un truncamiento, nunca publicarlo.
  query.searchParams.set("$limit", "10001");
  const response = await fetch(query, { signal: AbortSignal.timeout(30000), redirect: "error" });
  if (!response.ok) throw Error(dataset + ": HTTP " + response.status);
  const data: Record<string, unknown>[] = await response.json();
  if (!Array.isArray(data) || data.length > 10000)
    throw Error(dataset + ": corte no válido o demasiado grande. Acorte las fechas.");
  const distinct = new Map<string, Row>();
  for (const obj of data) {
    const uid = String(obj[id] ?? "").trim();
    const signed = String(obj[date] ?? "").slice(0, 10);
    const amount = String(obj[value] ?? "");
    if (!uid || day(signed) < start || day(signed) > end || !/^-?\d{1,16}(?:\.\d{1,2}0*)?$/.test(amount))
      throw Error(dataset + ": falta un identificador, fecha o monto válido. No se escribió el corte.");
    const row = { id: platform + ":" + uid, dataset, entity: String(obj.nombre_entidad ?? ""),
      status: String(obj[state] ?? ""), entity_city: String(obj[city] ?? ""), sign_date: signed, value_cop: amount, url: publicLink(obj[link]) };
    const old = distinct.get(uid);
    if (old && JSON.stringify(old) !== JSON.stringify(row))
      throw Error(dataset + ": valores contradictorios para " + uid + "; revisar antes de cargar.");
    distinct.set(uid, row);
  }
  console.log({ platform, dataset, rows: data.length, unique: distinct.size,
    duplicate_rows: data.length - distinct.size, query: query.href });
  return [...distinct.values()];
}

const records = (await Promise.all(sources.map(read))).flat().sort((a, b) => a.id.localeCompare(b.id, "en"));
if (!records.length) throw Error("Corte vacío, no se realiza carga.");
const batch = createHash("sha256").update(JSON.stringify([values.from, values.to, records])).digest("hex");
console.log({ mode: values.write ? "write" : "dry-run", batch, count: records.length, from: values.from,
  to: values.to, source: "Colombia Compra Eficiente · datos.gov.co · SECOP I y II",
  scope: "Chocó por sede de la entidad, no lugar de ejecución. Registros con fecha de firma sin filtrar estado: no equivalen a pagos ni a contratos activos.",
  withLink: records.filter((r) => r.url).length });

if (values.write) {
  loadEnv();
  const target = new URL(required("CLICKHOUSE_URL"));
  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) || process.env.VERCEL ||
    process.env.CLICKHOUSE_DATABASE !== "vigia_secop") throw Error("Destino requerido: vigia_secop local.");
  const table = "secop_public_contracts";
  try {
    const [db] = await rows<{ name: string }>("SELECT currentDatabase() AS name");
    if (db.name !== "vigia_secop") throw Error("Base no autorizada para este corte.");
    await clickhouse().command({ query: `CREATE TABLE IF NOT EXISTS secop_public_contracts (
      batch FixedString(64), from_date Date, to_date Date, dataset LowCardinality(String),
      id String, entity String, entity_city String, status LowCardinality(String), sign_date Date,
      value_cop Decimal(18,2), url String, ingested_at DateTime DEFAULT now()
    ) ENGINE = ReplacingMergeTree(ingested_at) ORDER BY (batch, id)` });
    const count = async () => Number((await rows<{ n: string }>(
      "SELECT count() AS n FROM secop_public_contracts FINAL WHERE batch={batch:String}", { batch }))[0].n);
    const before = await count();
    if (before !== 0 && before !== records.length) throw Error("El corte previo está incompleto. Revíselo.");
    if (!before) await insert(table, records.map((r) => ({
      ...r, batch, from_date: values.from, to_date: values.to,
    })));
    if (await count() !== records.length) throw Error("No se verificó el recuento tras la inserción.");
    console.log(before ? "Corte ya existente: no se insertó de nuevo." : "Corte guardado y verificado.");
  } finally { await clickhouse().close(); }
}
