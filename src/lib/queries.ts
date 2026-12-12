import { measured } from "./clickhouse";
import { KIND_SQL, isFiltered, where, type Filters } from "./filters";

export interface Summary {
  contracts: number;
  amount: number;
  emergency_contracts: number;
  emergency_amount: number;
  direct_amount: number;
  entities: number;
  providers: number;
  first_date: string | null;
  last_date: string | null;
}

export interface Week {
  week: string;
  amount: number;
  emergency_amount: number;
  contracts: number;
}

export interface Municipality {
  name: string;
  population: number;
  ipm: number | null;
  dwellings_without_water: number;
  contracts: number;
  amount: number;
  emergency_amount: number;
  amount_per_person: number | null;
}

export interface Modality {
  kind: string;
  contracts: number;
  amount: number;
}

export interface Provider {
  provider_name: string;
  provider_document: string;
  contracts: number;
  entities: number;
  amount: number;
}

export interface Contract {
  id: string;
  sign_date: string | null;
  entity: string;
  provider: string;
  object: string;
  kind: string;
  value: number;
  is_emergency: boolean;
  url: string;
}

export interface Option {
  value: string;
  label: string;
  contracts: number;
}

export interface Facets {
  municipalities: Option[];
  kinds: Option[];
}

export interface Timing {
  queries: number;
  rows_read: number;
  milliseconds: number;
}

export interface Stats {
  timing: Timing;
  summary: Summary;
  weeks: Week[];
  municipalities: Municipality[];
  modalities: Modality[];
  providers: Provider[];
  largest: Contract[];
}

export async function facets(filters: Filters): Promise<Facets> {
  const byMunicipality = where(filters, "municipality");
  const byKind = where(filters, "kind");

  const [municipalities, kinds] = await Promise.all([
    measured<Option>(
      `
      SELECT
        c.municipality_key AS value,
        if(m.name != '', m.name, c.city) AS label,
        c.contracts AS contracts
      FROM (
        SELECT municipality_key, any(entity_city) AS city, count() AS contracts
        FROM contracts FINAL
        WHERE municipality_key != '' AND ${byMunicipality.sql}
        GROUP BY municipality_key
      ) AS c
      LEFT JOIN (SELECT * FROM municipalities FINAL) AS m ON m.municipality_key = c.municipality_key
      ORDER BY label
    `,
      byMunicipality.params,
    ),
    measured<Option>(
      `
      SELECT ${KIND_SQL} AS value, value AS label, count() AS contracts
      FROM contracts FINAL
      WHERE ${byKind.sql}
      GROUP BY value
      ORDER BY contracts DESC
    `,
      byKind.params,
    ),
  ]);

  return { municipalities: municipalities.rows, kinds: kinds.rows };
}

export async function stats(filters: Filters): Promise<Stats> {
  const { sql: condition, params } = where(filters);
  const join = isFiltered(filters) ? "LEFT JOIN" : "FULL OUTER JOIN";
  const started = performance.now();

  const [summary, weeks, municipalities, modalities, providers, largest] = await Promise.all([
    measured<Summary>(
      `
      SELECT
        count() AS contracts,
        sum(value) AS amount,
        countIf(is_emergency) AS emergency_contracts,
        sumIf(value, is_emergency) AS emergency_amount,
        sumIf(value, modality ILIKE '%directa%') AS direct_amount,
        uniqExact(entity_nit) AS entities,
        uniqExact(provider_document) AS providers,
        min(sign_date) AS first_date,
        max(sign_date) AS last_date
      FROM contracts FINAL
      WHERE ${condition}
    `,
      params,
    ),
    measured<Week>(
      `
      SELECT
        toStartOfWeek(assumeNotNull(sign_date), 1) AS week,
        sum(value) AS amount,
        sumIf(value, is_emergency) AS emergency_amount,
        count() AS contracts
      FROM contracts FINAL
      WHERE sign_date IS NOT NULL AND ${condition}
      GROUP BY week
      ORDER BY week WITH FILL STEP INTERVAL 1 WEEK
    `,
      params,
    ),
    measured<Municipality>(
      `
      SELECT
        if(m.territory_code = '', if(c.city = '', 'Sin municipio', c.city), m.name) AS name,
        m.population AS population,
        m.ipm AS ipm,
        m.dwellings_without_water AS dwellings_without_water,
        c.contracts AS contracts,
        c.amount AS amount,
        c.emergency_amount AS emergency_amount,
        if(m.population > 0, c.amount / m.population, NULL) AS amount_per_person
      FROM (
        SELECT
          municipality_key,
          any(entity_city) AS city,
          count() AS contracts,
          sum(value) AS amount,
          sumIf(value, is_emergency) AS emergency_amount
        FROM contracts FINAL
        WHERE ${condition}
        GROUP BY municipality_key
      ) AS c
      ${join} (SELECT * FROM municipalities FINAL) AS m ON m.municipality_key = c.municipality_key
      ORDER BY amount DESC, population DESC
    `,
      params,
    ),
    measured<Modality>(
      `
      SELECT ${KIND_SQL} AS kind, count() AS contracts, sum(value) AS amount
      FROM contracts FINAL
      WHERE ${condition}
      GROUP BY kind
      ORDER BY amount DESC
    `,
      params,
    ),
    measured<Provider>(
      `
      SELECT
        any(provider) AS provider_name,
        provider_document,
        count() AS contracts,
        uniqExact(entity_nit) AS entities,
        sum(value) AS amount
      FROM contracts FINAL
      WHERE provider_document != '' AND ${condition}
      GROUP BY provider_document
      ORDER BY amount DESC
      LIMIT 10
    `,
      params,
    ),
    measured<Contract>(
      `
      SELECT id, toString(sign_date) AS sign_date, entity, provider, object, ${KIND_SQL} AS kind, value, is_emergency, url
      FROM contracts FINAL
      WHERE ${condition}
      ORDER BY value DESC
      LIMIT 12
    `,
      params,
    ),
  ]);

  const results = [summary, weeks, municipalities, modalities, providers, largest];

  return {
    timing: {
      queries: results.length,
      rows_read: results.reduce((total, result) => total + result.rowsRead, 0),
      milliseconds: Math.round(performance.now() - started),
    },
    summary: summary.rows[0],
    weeks: weeks.rows,
    municipalities: municipalities.rows,
    modalities: modalities.rows,
    providers: providers.rows,
    largest: largest.rows,
  };
}
