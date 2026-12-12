import { dashboardFilters, dataSource } from "@/lib/observatory";
import { publicStats } from "@/lib/public-croma";
import { stats, type Stats, type Contract } from "@/lib/queries";
import { classifyEmergency, emergencyLabels } from "@/lib/emergency";
import { evaluateRisk } from "@/lib/risk";
import type { Filters } from "@/lib/filters";

export const scope = "Referencia de contratación. No es un certificado, una orden de pago ni una declaración de irregularidad.";
export const version = "vigia.v1";

export function filterError(params: URLSearchParams) {
  for (const field of ["q", "municipio", "modalidad", "emergencia", "id"]) {
    if (params.getAll(field).length > 1 || (params.get(field)?.length ?? 0) > 120) return "Usa un solo valor de hasta 120 caracteres por filtro.";
  }
  if (!["", "1", "0"].includes(params.get("emergencia") ?? "")) return "El filtro de emergencia admite 1 o 0.";
  for (const field of ["q", "municipio", "modalidad"]) {
    const value = params.get(field) ?? "";
    if (/[@:<>#\\]|\p{Cc}|(?:\d[\s.\-/]*){6}/u.test(value)) return "Usa términos públicos, sin documentos, direcciones ni datos de contacto.";
  }
  return null;
}

export function paramsFromPage(input: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [field,value] of Object.entries(input)) {
    if (value) for (const part of Array.isArray(value) ? value : [value]) params.append(field,part);
  }
  return params;
}

export function preparedFilters(params: URLSearchParams) {
  return dashboardFilters(params);
}

export function loadStats(filters: Filters) {
  return dataSource() === "croma-public" ? publicStats(filters) : stats(filters);
}

export function sourceMetadata(data: Stats) {
  const source = dataSource();
  return { version, source, simulated: source === "clickhouse-demo", consultedAt: new Date().toISOString(),
    dates: { firstSigned: data.summary.first_date, lastSigned: data.summary.last_date, updatedAt: null },
    coverage: "Muestra de contratos con mayor valor del filtro actual. La fecha de firma no equivale a la fecha de actualización." };
}

export function validReference(id:string){return /^[a-zA-Z0-9.:_/-]{1,120}$/.test(id);}

function officialLink(raw: string) {
  try {
    const link = new URL(raw);
    if (link.protocol !== "https:" || link.username || link.password) return "";
    if (!/(^|\.)(contratos\.gov\.co|secop\.gov\.co|colombiacompra\.gov\.co|datos\.gov\.co)$/.test(link.hostname)) return "";
    return link.toString();
  } catch { return ""; }
}

function cleaned(text: string) {
  return (text || "").replace(/[\w.+-]+@[\w.-]+/g, "[dato omitido]").replace(/(?:\d[.\s-]*){7,}/g,"[dato omitido] ").trim();
}

export function publicContract(contract: Contract) {
  const {id,sign_date,kind,value,is_emergency}=contract;
  return {id,sign_date,kind,value,is_emergency, entity:cleaned(contract.entity),
    object:cleaned(contract.object),url: dataSource() === "clickhouse-demo" ? "" : officialLink(contract.url)};
}

export function publicStatsDto(data: Stats) {
  return { ...sourceMetadata(data), timing:data.timing, summary:data.summary, weeks:data.weeks,
    modalities:data.modalities, municipalities:data.municipalities,
    providers:data.providers.map(({contracts,entities,amount},i)=>({provider_name:"Proveedor "+(i+1), contracts,entities,amount})),
    largest:data.largest.map(publicContract) };
}

export function dossier(contract: Contract, at: string, sanctions?: number | null) {
  const record = publicContract(contract);
  const emergency = classifyEmergency({ object: record.object, signDate:record.sign_date, legacySignal:record.is_emergency, source:record.url });
  const risk = evaluateRisk({ asOf: at.slice(0,10), ...(record.kind === "Contratación directa" && {competitive:false}), ...(sanctions != null && {recordedSanctions:sanctions}) });
  return { record, emergency:{...emergency,label:emergencyLabels[emergency.status]}, risk, scope,
    price:"Sin referencia unitaria: faltan cantidades, unidades o comparables homogéneos." };
}
