import { toSearch, type Filters } from "./filters";
import { key } from "./territory";
import type { Facets, Stats } from "./queries";

export function usesSharedCroma() {
  return !process.env.CLICKHOUSE_URL?.trim();
}

// Only transmit the four public filters. Never proxy arbitrary URLs, headers or credentials.
export async function publicStats(filters: Filters): Promise<Stats> {
  const endpoint = new URL("https://clickhouse.usecroma.com/api/stats");
  endpoint.search = toSearch({ ...filters, municipality: key(filters.municipality) });
  const response = await fetch(endpoint, {
    next: { revalidate: 3600 },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Croma no está disponible");
  const data: Stats = await response.json();
  if (!Number.isFinite(data?.summary?.contracts) || !data.timing ||
      ![data.municipalities, data.modalities, data.weeks, data.providers, data.largest].every(Array.isArray)) {
    throw new Error("Respuesta incompleta de Croma");
  }
  return data;
}

export async function publicDashboard(filters: Filters): Promise<{ data: Stats; facets: Facets }> {
  const current = publicStats(filters);
  const [data, byMunicipality, byKind] = await Promise.all([
    current,
    filters.municipality ? publicStats({ ...filters, municipality: "" }) : current,
    filters.kind ? publicStats({ ...filters, kind: "" }) : current,
  ]);

  const municipalities = byMunicipality.municipalities
    .filter(({ name, contracts }) => contracts > 0 && name !== "Sin municipio" && key(name))
    .map(({ name, contracts }) => ({ value: key(name), label: name, contracts }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));

  const kinds = byKind.modalities
    .map(({ kind, contracts }) => ({ value: kind, label: kind, contracts }))
    .sort((a, b) => b.contracts - a.contracts);

  return { data, facets: { municipalities, kinds } };
}
