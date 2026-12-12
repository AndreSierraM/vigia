import { cachedAggregate, validateAggregateFilters, type AggregatePolicy, type Cached } from "@/lib/aggregate-cache";
import { publicId } from "@/lib/explorer";
import { publicTerm } from "@/lib/search-terms";
import { publicInputError, cleaned } from "@/lib/public-input";
import { dashboardFilters, dataSource } from "@/lib/observatory";
import { publicStats } from "@/lib/public-croma";
import { stats, type Stats, type Contract } from "@/lib/queries";
import { classifyEmergency, emergencyLabels } from "@/lib/emergency";
import { evaluateRisk } from "@/lib/risk";
import { financialSignals, type FinancialEvidence } from "@/lib/financial-signals";
import type { Filters } from "@/lib/filters";

export const scope = "Referencia de contratación. No es un certificado, una orden de pago ni una declaración de irregularidad.";
export const version = "vigia.v1";

export function filterError(params: URLSearchParams) {
  if (params.get("municipio")?.includes("/")) return "Elige un solo municipio del piloto de Chocó.";
  return publicInputError(params) ?? validateAggregateFilters(dashboardFilters(params), dataSource());
}

export function paramsFromPage(input: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [field,value] of Object.entries(input)) {
    if (value) for (const part of Array.isArray(value) ? value : [value]) params.append(field,part);
  }
  return params;
}

export function preparedFilters(params: URLSearchParams) {
  const filters = dashboardFilters(params);
  if (dataSource() === "croma-public") filters.q = publicTerm(filters.q) ?? filters.q;
  return filters;
}

export function loadStats(filters: Filters, policy?: AggregatePolicy) {
  const source = dataSource();
  return cachedAggregate(source,filters,async () => {
    const raw = await (source === "croma-public" ? publicStats(filters) : stats(filters));
    return aggregateSafe(raw);
  },policy);
}

export function sourceMetadata(data: Stats & Partial<Pick<Cached,"cache">>) {
  const source = dataSource();
  return { version, source, cache:data.cache, simulated: source === "clickhouse-demo", consultedAt: new Date().toISOString(),
    dates: { firstSigned: data.summary.first_date, lastSigned: data.summary.last_date, updatedAt: null },
    coverage: "Muestra de contratos con mayor valor del filtro actual. La fecha de firma no equivale a la fecha de actualización." };
}

// Only official public identifiers and the simulator's fixtures may be emitted.
export function validReference(id: string) {
  return publicId(id) || /^[a-z]{1,24}$/i.test(id); // unrecognized short references resolve to 404
}

function officialLink(raw: string) {
  try {
    const link = new URL(raw);
    if (link.protocol !== "https:" || link.username || link.password || link.port) return "";
    const { hostname, pathname, searchParams, origin } = link;
    const notice = searchParams.get("noticeUID") ?? "";
    const process = searchParams.get("numConstancia") ?? "";
    // Rebuild recognized URLs rather than forwarding tokens, fragments or redirects.
    if (hostname === "community.secop.gov.co" && /^\/Public\/Tendering\/OpportunityDetail\/Index$/i.test(pathname)
      && /^CO1\.NTC\.\d{1,16}$/.test(notice)) return origin + pathname + "?noticeUID=" + notice + "&isFromPublicArea=True";
    if (["www.contratos.gov.co","www.secop.gov.co"].includes(hostname)
      && /^\/consultas\/detalleProceso\.do$/i.test(pathname) && /^\d{2}-\d{1,3}-\d{1,16}$/.test(process))
      return origin + pathname + "?numConstancia=" + process;
    if (["datos.gov.co", "www.datos.gov.co"].includes(hostname) && /^\/d\/[a-z\d]{4}-[a-z\d]{4}$/.test(pathname))
      return origin + pathname;
  } catch { /* missing or invalid link */ }
  return "";
}

function dateOnly(value: string | null) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
}

function metric(value: number) {
  if (!Number.isFinite(value)) throw Error("Métrica pública inválida");
  return value;
}

export function publicContract(c: Contract) {
  if (typeof c.is_emergency !== "boolean") throw Error("Indicador de emergencia inválido");
  return { id:publicId(c.id) ? c.id : "", sign_date:dateOnly(c.sign_date), kind:cleaned(c.kind), value:metric(c.value),
    is_emergency:c.is_emergency, entity:cleaned(c.entity), object:cleaned(c.object),
    url:dataSource() === "clickhouse-demo" ? "" : officialLink(c.url) };
}

// Never spread upstream objects: an added field must not leak via cache, RSC or JSON.
export function aggregateSafe(data: Stats): Stats {
  const { timing:t, summary:s } = data;
  if (s.contracts > 0 && (!dateOnly(s.first_date) || !dateOnly(s.last_date) || s.first_date! > s.last_date!)) throw Error("Período de firmas inválido");
  return {
    timing:{ queries:metric(t.queries), rows_read:metric(t.rows_read), milliseconds:metric(t.milliseconds) },
    summary:{ contracts:metric(s.contracts), amount:metric(s.amount), emergency_contracts:metric(s.emergency_contracts),
      emergency_amount:metric(s.emergency_amount), direct_amount:metric(s.direct_amount), providers:metric(s.providers),
      entities:metric(s.entities), first_date:dateOnly(s.first_date), last_date:dateOnly(s.last_date) },
    weeks:data.weeks.map(w => ({ week:dateOnly(w.week) ?? "", contracts:metric(w.contracts),
      amount:metric(w.amount), emergency_amount:metric(w.emergency_amount) })),
    modalities:data.modalities.map(m => ({ kind:cleaned(m.kind), amount:metric(m.amount), contracts:metric(m.contracts) })),
    municipalities:data.municipalities.map(m => ({ name:cleaned(m.name), contracts:metric(m.contracts), amount:metric(m.amount),
      emergency_amount:metric(m.emergency_amount), population:metric(m.population), dwellings_without_water:metric(m.dwellings_without_water),
      ipm:m.ipm == null ? null : metric(m.ipm), amount_per_person:m.amount_per_person == null ? null : metric(m.amount_per_person) })),
    providers:data.providers.map((p,i) => ({ provider_name:"Proveedor "+(i+1), provider_document:"",
      contracts:metric(p.contracts), entities:metric(p.entities), amount:metric(p.amount) })),
    largest:data.largest.filter(c => publicId(c.id)).map(c => ({ ...publicContract(c), provider:"" })),
  };
}

export function publicStatsDto(data: Stats) {
  const safe = aggregateSafe(data);
  return { ...sourceMetadata(data), ...safe,
    providers:safe.providers.map(({provider_name, contracts, entities, amount}) => ({provider_name, contracts, entities, amount})),
    largest:safe.largest.map(publicContract) };
}

export function dossier(contract: Contract, at: string, sanctions?: number | null, financial?: FinancialEvidence|null) {
  const record = publicContract(contract);
  const emergency = classifyEmergency({ object: record.object, signDate:record.sign_date, legacySignal:record.is_emergency, source:record.url });
  const risk = evaluateRisk({ asOf: at.slice(0,10), ...financialSignals(at,financial), ...(record.kind === "Contratación directa" && {competitive:false}), ...(sanctions != null && {recordedSanctions:sanctions}) });
  return { record, emergency:{...emergency,label:emergencyLabels[emergency.status]}, risk, scope,
    price:"Sin referencia unitaria: faltan cantidades, unidades o comparables homogéneos." };
}
