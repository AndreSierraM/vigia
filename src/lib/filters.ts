export const KINDS = [
  "Contratación directa",
  "Régimen especial",
  "Mínima cuantía",
  "Selección abreviada",
  "Licitación pública",
  "Concurso de méritos",
  "Otra",
] as const;

export const KIND_SQL = `multiIf(
  modality ILIKE '%directa%', 'Contratación directa',
  modality ILIKE '%especial%', 'Régimen especial',
  modality ILIKE '%nima cuant%', 'Mínima cuantía',
  modality ILIKE '%abreviada%', 'Selección abreviada',
  modality ILIKE '%licitaci%', 'Licitación pública',
  modality ILIKE '%concurso%', 'Concurso de méritos',
  'Otra'
)`;

export interface Filters {
  municipality: string;
  kind: string;
  emergency: boolean;
  q: string;
}

type Input = Record<string, string | string[] | undefined> | URLSearchParams;

function read(input: Input, name: string): string {
  const value = input instanceof URLSearchParams ? input.get(name) : input[name];
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 120) ?? "";
}

export function parseFilters(input: Input): Filters {
  return {
    municipality: read(input, "municipio"),
    kind: read(input, "modalidad"),
    emergency: read(input, "emergencia") === "1",
    q: read(input, "q"),
  };
}

export function isFiltered(filters: Filters): boolean {
  return Boolean(filters.municipality || filters.kind || filters.emergency || filters.q);
}

export function toSearch(filters: Filters): string {
  const search = new URLSearchParams();
  if (filters.municipality) search.set("municipio", filters.municipality);
  if (filters.kind) search.set("modalidad", filters.kind);
  if (filters.emergency) search.set("emergencia", "1");
  if (filters.q) search.set("q", filters.q);
  return search.toString();
}

export function where(filters: Filters): { sql: string; params: Record<string, string> } {
  const conditions = ["1"];
  const params: Record<string, string> = {};

  if (filters.municipality) {
    conditions.push("municipality_key = {municipality:String}");
    params.municipality = filters.municipality;
  }
  if (filters.kind) {
    conditions.push(`${KIND_SQL} = {kind:String}`);
    params.kind = filters.kind;
  }
  if (filters.emergency) conditions.push("is_emergency");
  if (filters.q) {
    conditions.push("positionCaseInsensitiveUTF8(concat(object, ' ', provider, ' ', entity), {q:String}) > 0");
    params.q = filters.q;
  }

  return { sql: conditions.join(" AND "), params };
}
