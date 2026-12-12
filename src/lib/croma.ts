import { required } from "./env";

const BASE = "https://api.croma.run";

export interface Page<T> {
  as_of?: string | null;
  page?: number;
  total: number;
  total_is_exact: boolean;
  total_pages: number;
  count: number;
  results: T[];
}

export class BudgetStop extends Error {}
export class CromaError extends Error {
  constructor(public readonly status: number, public readonly retryMs: number | null = null) {
    super("Croma: " + (status ? "HTTP " + status : "red o tiempo de espera"));
  }
}

export interface Usage {
  requests: number;
  creditsLeft: number | null;
  bytes: number;
}
export const usage: Usage = { requests: 0, creditsLeft: null, bytes: 0 };

export function retryAfter(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const t = Date.parse(value);
  return Number.isFinite(t) ? Math.max(0, t - now) : null;
}

// Reserve a call before spending it, including failed attempts and DANE requests.
export async function bounded<T>(call: () => Promise<T>, reserve: () => void,
  sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))) {
  for (let attempt = 0; ; attempt++) {
    reserve();
    try { return await call(); }
    catch (err) {
      if (!(err instanceof CromaError) || attempt >= 2 ||
          ![0, 429, 500, 502, 503, 504].includes(err.status)) throw err;
      const delay = err.retryMs ?? (500 * 2 ** attempt);
      if (delay > 15000) throw err; // do not retry earlier than the server permits
      await sleep(delay + Math.floor(Math.random() * 200));
    }
  }
}

export async function croma<T>(path: string, body: Record<string, unknown>): Promise<T> {
  if (!/^\/co\/[a-z0-9-]+\/[a-z0-9-]+\/v\d+$/.test(path)) throw Error("Ruta de Croma inválida.");
  const token = required("CROMA_API_KEY");
  usage.requests++;
  let response: Response;
  let text: string;
  try {
    response = await fetch(BASE + path, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    text = await response.text();
  } catch { throw new CromaError(0); }
  usage.bytes += Buffer.byteLength(text);
  const left = response.headers.get("x-ratelimit-remaining");
  if (left !== null && /^\d+$/.test(left)) usage.creditsLeft = Number(left);
  if (!response.ok) throw new CromaError(response.status, retryAfter(response.headers.get("retry-after")));
  const payload = JSON.parse(text);
  if (!payload || typeof payload !== "object" || !("data" in payload)) throw Error("Respuesta inválida.");
  return payload.data as T;
}

export interface SecopContract {
  id: string;
  updated_date?: string | null;
  platform: string | null;
  entity: string | null;
  entity_nit: string | null;
  entity_level: string | null;
  entity_department: string | null;
  entity_city: string | null;
  provider: string | null;
  provider_document: string | null;
  object: string | null;
  contract_type: string | null;
  modality: string | null;
  modality_justification: string | null;
  status: string | null;
  value: number | null;
  additions_value: number | null;
  sign_date: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_days: number | null;
  url: string | null;
}

export interface CensusMunicipality {
  territory_code: string;
  territory_name: string;
  department_code: string;
  department_name: string;
  latitude: number | null;
  longitude: number | null;
  population: { total: number };
  households: number;
  dwellings: { total: number };
  services: { no_water: number; no_electricity: number };
}

export interface MunicipalIpm {
  territory_code: string;
  ipm: number | null;
  ipm_rural: number | null;
}

export function searchContracts(filters: Record<string, unknown>): Promise<Page<SecopContract>> {
  return croma("/co/secop/contracts-search/v1", { per_page: 100, sort: "recent", ...filters });
}

export function censusByDepartment(code: string): Promise<Page<CensusMunicipality>> {
  return croma("/co/dane/census-municipalities/v1", { territory_code: code, per_page: 500 });
}

export function ipmByDepartment(code: string): Promise<Page<MunicipalIpm>> {
  return croma("/co/dane/municipal-ipm/v1", { territory_code: code, per_page: 500 });
}
