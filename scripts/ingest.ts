import { parseArgs } from "node:util";

import { clickhouse, insert } from "../src/lib/clickhouse";
import { censusByDepartment, ipmByDepartment, searchContracts, usage, type SecopContract } from "../src/lib/croma";
import { loadEnv } from "../src/lib/env";
import { departmentCode, key } from "../src/lib/territory";

loadEnv();

const DAY = 86_400_000;

const { values: options } = parseArgs({
  options: {
    department: { type: "string", default: "Chocó" },
    code: { type: "string" },
    from: { type: "string", default: "2026-08-10" },
    to: { type: "string", default: new Date().toISOString().slice(0, 10) },
    "max-requests": { type: "string", default: "40" },
  },
});

const budget = Number(options["max-requests"]);
const skipped: string[] = [];

function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function contractRow(contract: SecopContract) {
  return {
    id: contract.id,
    platform: contract.platform ?? "",
    entity: contract.entity ?? "",
    entity_nit: contract.entity_nit ?? "",
    entity_level: contract.entity_level ?? "",
    entity_department: contract.entity_department ?? "",
    entity_city: contract.entity_city ?? "",
    municipality_key: key(contract.entity_city),
    provider: contract.provider ?? "",
    provider_document: contract.provider_document ?? "",
    object: contract.object ?? "",
    contract_type: contract.contract_type ?? "",
    modality: contract.modality ?? "",
    modality_justification: contract.modality_justification ?? "",
    status: contract.status ?? "",
    value: contract.value ?? 0,
    additions_value: contract.additions_value ?? 0,
    sign_date: contract.sign_date,
    start_date: contract.start_date,
    end_date: contract.end_date,
    duration_days: contract.duration_days,
    url: contract.url ?? "",
  };
}

async function ingestWindow(from: Date, to: Date): Promise<number> {
  const label = `${day(from)} a ${day(to)}`;
  if (usage.requests >= budget) {
    skipped.push(label);
    return 0;
  }

  const filters = { department: options.department, from_date: day(from), to_date: day(to) };
  const first = await searchContracts({ ...filters, page: 1 });
  const capped = !first.total_is_exact;

  if (capped && to.getTime() - from.getTime() >= DAY) {
    const middle = new Date(Math.floor((from.getTime() + to.getTime()) / 2 / DAY) * DAY);
    const recent = await ingestWindow(new Date(middle.getTime() + DAY), to);
    const older = await ingestWindow(from, middle);
    return recent + older;
  }

  let loaded = first.results.length;
  await insert("contracts", first.results.map(contractRow));

  for (let page = 2; page <= first.total_pages; page += 1) {
    if (usage.requests >= budget) {
      skipped.push(`${label}, desde la página ${page}`);
      break;
    }
    const next = await searchContracts({ ...filters, page });
    await insert("contracts", next.results.map(contractRow));
    loaded += next.results.length;
  }

  console.log(`${label}: ${loaded} contratos${capped ? " (el día pasa de 1.000, quedó incompleto)" : ""}`);
  return loaded;
}

async function ingestMunicipalities(code: string): Promise<number> {
  const [census, ipm] = await Promise.all([censusByDepartment(code), ipmByDepartment(code)]);
  const poverty = new Map(ipm.results.map((row) => [row.territory_code, row]));

  await insert(
    "municipalities",
    census.results.map((row) => ({
      territory_code: row.territory_code,
      name: row.territory_name,
      municipality_key: key(row.territory_name),
      department_code: row.department_code,
      department: row.department_name,
      latitude: row.latitude ?? 0,
      longitude: row.longitude ?? 0,
      population: row.population.total,
      households: row.households,
      dwellings: row.dwellings.total,
      dwellings_without_water: row.services.no_water,
      dwellings_without_electricity: row.services.no_electricity,
      ipm: poverty.get(row.territory_code)?.ipm ?? null,
      ipm_rural: poverty.get(row.territory_code)?.ipm_rural ?? null,
    })),
  );

  return census.results.length;
}

const code = options.code ?? departmentCode(options.department);
if (!code) throw new Error(`No conozco el código DANE de "${options.department}". Pásalo con --code, por ejemplo --code 27.`);

const municipalities = await ingestMunicipalities(code);
console.log(`${municipalities} municipios de ${options.department} con censo y pobreza multidimensional`);

const contracts = await ingestWindow(new Date(options.from), new Date(options.to));

console.log(`\n${contracts} contratos cargados en ClickHouse con ${usage.requests} llamadas a Croma`);
if (usage.creditsLeft !== null) console.log(`Créditos de Croma restantes: ${usage.creditsLeft}`);
if (skipped.length > 0) {
  console.log(`\nSe acabó el presupuesto de ${budget} llamadas. Faltó:`);
  for (const window of skipped) console.log(`  ${window}`);
  console.log("Sube --max-requests o corre de nuevo con --from y --to sobre ese rango.");
}

await clickhouse().close();
