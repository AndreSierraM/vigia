import { required } from "./env";

const BASE = "https://api.croma.run";

export interface Page<T> {
  total: number;
  total_is_exact: boolean;
  total_pages: number;
  count: number;
  results: T[];
}

export interface Usage {
  requests: number;
  creditsLeft: number | null;
}

export const usage: Usage = { requests: 0, creditsLeft: null };

export async function croma<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${required("CROMA_API_KEY")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  usage.requests += 1;
  const left = response.headers.get("x-ratelimit-remaining");
  if (left !== null) usage.creditsLeft = Number(left);

  if (!response.ok) {
    throw new Error(`Croma respondió ${response.status} en ${path}: ${(await response.text()).slice(0, 300)}`);
  }

  const payload = (await response.json()) as { data: T };
  return payload.data;
}

export interface SecopContract {
  id: string;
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
