import { clickhouse, insert, rows } from "../src/lib/clickhouse";
import { loadEnv, required } from "../src/lib/env";
import { key } from "../src/lib/territory";

loadEnv();

// This fixture is for local analytics tests only. Never mix it with a real dataset.
const endpoint = new URL(required("CLICKHOUSE_URL"));
if (!["127.0.0.1", "[::1]", "localhost"].includes(endpoint.hostname) ||
    process.env.CLICKHOUSE_DATABASE !== "vigia_demo" || process.env.VERCEL) {
  throw new Error("Semilla solo permitida en ClickHouse local y la base vigia_demo.");
}

const cities = ["Quibdó", "Istmina"];
const contracts = [
  [0, "Albergue por emergencia", 12000000, "Contratación directa", "2026-08-11"],
  [0, "Mantenimiento ordinario", 3000000, "Licitación pública", "2026-08-15"],
  [1, "Ayuda humanitaria", 5000000, "Contratación directa", "2026-08-21"],
] as const;

try {
  const [check] = await rows<{ db: string; n: number }>(
    "SELECT currentDatabase() AS db, (SELECT count() FROM contracts) + (SELECT count() FROM municipalities) AS n",
  );
  if (check.db !== "vigia_demo") throw new Error("La base de destino no es vigia_demo.");
  if (check.n !== 0) {
    console.log("Sin cambios: ya hay datos en la base. No se mezcló la simulación.");
  } else {
    await insert("municipalities", cities.map((city, i) => ({
      territory_code: `SIM-${i}`, name: city, municipality_key: key(city),
      department_code: "27", department: "Chocó", population: (i + 1) * 10000,
      dwellings_without_water: (i + 1) * 200, ipm: null, ipm_rural: null,
    })));
    await insert("contracts", contracts.map(([city, subject, value, modality, date], i) => ({
      id: `SIM-${i}`, platform: "SIMULACIÓN", entity: `Entidad de prueba ${city}`,
      entity_nit: `SIM-E-${city}`, entity_department: "Chocó", entity_city: cities[city],
      municipality_key: key(cities[city]), provider: `Proveedor de prueba ${i}`,
      provider_document: `SIM-P-${i}`, object: `[SIMULACIÓN] ${subject}`, value,
      modality, sign_date: date, url: `#simulacion-${i}`,
    })));
    console.log("SIMULACIÓN local: 3 contratos ficticios y 2 municipios con cifras de prueba. No son datos SECOP/DANE.");
  }
} finally {
  await clickhouse().close();
}
