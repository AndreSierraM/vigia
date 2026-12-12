import { rows } from "./clickhouse";

const MODALITY = `multiIf(
  modality ILIKE '%directa%', 'Contratación directa',
  modality ILIKE '%especial%', 'Régimen especial',
  modality ILIKE '%nima cuant%', 'Mínima cuantía',
  modality ILIKE '%abreviada%', 'Selección abreviada',
  modality ILIKE '%licitaci%', 'Licitación pública',
  modality ILIKE '%concurso%', 'Concurso de méritos',
  'Otra'
)`;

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
  provider: string;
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
  url: string;
}

export interface Stats {
  summary: Summary;
  weeks: Week[];
  municipalities: Municipality[];
  modalities: Modality[];
  providers: Provider[];
  emergency: Contract[];
}

export async function stats(): Promise<Stats> {
  const [summary, weeks, municipalities, modalities, providers, emergency] = await Promise.all([
    rows<Summary>(`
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
    `),
    rows<Week>(`
      SELECT
        toStartOfWeek(assumeNotNull(sign_date), 1) AS week,
        sum(value) AS amount,
        sumIf(value, is_emergency) AS emergency_amount,
        count() AS contracts
      FROM contracts FINAL
      WHERE sign_date IS NOT NULL
      GROUP BY week
      ORDER BY week WITH FILL STEP INTERVAL 1 WEEK
    `),
    rows<Municipality>(`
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
        GROUP BY municipality_key
      ) AS c
      FULL OUTER JOIN (SELECT * FROM municipalities FINAL) AS m ON m.municipality_key = c.municipality_key
      ORDER BY amount DESC, population DESC
    `),
    rows<Modality>(`
      SELECT ${MODALITY} AS kind, count() AS contracts, sum(value) AS amount
      FROM contracts FINAL
      GROUP BY kind
      ORDER BY amount DESC
    `),
    rows<Provider>(`
      SELECT
        any(provider) AS provider,
        provider_document,
        count() AS contracts,
        uniqExact(entity_nit) AS entities,
        sum(value) AS amount
      FROM contracts FINAL
      WHERE provider_document != ''
      GROUP BY provider_document
      ORDER BY amount DESC
      LIMIT 10
    `),
    rows<Contract>(`
      SELECT id, toString(sign_date) AS sign_date, entity, provider, object, ${MODALITY} AS kind, value, url
      FROM contracts FINAL
      WHERE is_emergency
      ORDER BY value DESC
      LIMIT 12
    `),
  ]);

  return { summary: summary[0], weeks, municipalities, modalities, providers, emergency };
}
