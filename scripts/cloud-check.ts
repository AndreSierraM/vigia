// Inventory only. No CREATE, INSERT, external data load or changes to Vercel.
import { parseArgs } from "node:util";
import { inventorySQL, verifyInventory, matchesPilot, type PilotShape } from "../src/lib/ingest-audit";

const tables = ["contracts", "municipalities", "secop_public_contracts"] as const;
type Table = (typeof tables)[number];

async function main() {
  const { values } = parseArgs({ options: { "pilot-20261212": { type: "boolean" } } });
  const user = process.env.CLICKHOUSE_USER?.trim();
  const password = process.env.CLICKHOUSE_PASSWORD;
  const database = process.env.CLICKHOUSE_DATABASE?.trim();
  if (!user || !password || !database || !process.env.CLICKHOUSE_URL?.trim()) {
    throw new Error("Faltan variables de ClickHouse: URL, usuario, contraseña o base.");
  }
  if (user !== "vigia_vercel_reader" || process.env.VERCEL)
    throw Error("Usar únicamente la identidad lectora de Vigía desde un entorno privado.");
  const url = new URL(process.env.CLICKHOUSE_URL.trim());
  if (
    url.protocol !== "https:" || !url.hostname.endsWith(".clickhouse.cloud") ||
    !["8443", ""].includes(url.port) || url.username || url.password ||
    url.search || url.hash || url.pathname !== "/"
  ) {
    throw new Error("Se requiere el endpoint HTTPS de ClickHouse Cloud, sin claves, ruta ni parámetros.");
  }

  url.searchParams.set("database", database);
  const auth = Buffer.from(`${user}:${password}`).toString("base64");
  async function query<T>(sql: string): Promise<T[]> {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "text/plain; charset=utf-8" },
      body: `${sql} FORMAT JSON`,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("Error HTTP " + response.status + ". Verifica acceso, permisos y esquema.");
    }
    const result = await response.json() as { data?: T[] };
    if (!Array.isArray(result.data)) throw new Error("Respuesta de inventario inválida.");
    return result.data;
  }

  const inventory = await query<{ name: string }>(
    "SELECT name FROM system.tables WHERE database = currentDatabase() " +
      "AND name IN ('contracts', 'municipalities', 'secop_public_contracts')",
  );
  if (["contracts", "municipalities"].every(table => inventory.some(t => t.name === table)))
    verifyInventory(await query(inventorySQL));
  const counts: Partial<Record<Table, string>> = {};
  const coverage: Partial<Record<Table, { synthetic: string; first?: string | null; last?: string | null; loadAgeSeconds: string | null }>> = {};
  for (const table of tables) {
    if (!inventory.some(({ name }) => name === table)) continue;
    const age = ", toString(dateDiff('second',maxOrNull(ingested_at),now())) AS age";
    const extra = table === "contracts"
      ? age + ", toString(countIf(startsWith(id,'SIM-'))) AS synthetic, min(sign_date) AS first, max(sign_date) AS last"
      : table === "municipalities"
        ? age + ", toString(countIf(startsWith(territory_code,'SIM-'))) AS synthetic" : "";
    const [result] = await query<{ n: string; age?: string | null; synthetic?: string; first?: string | null; last?: string | null }>(
      `SELECT toString(count()) AS n${extra} FROM ${table} FINAL`);
    if (!result || !/^\d+$/.test(result.n)) throw new Error("Conteo inválido.");
    counts[table] = result.n;
    if (extra) {
      if (!result.synthetic || !/^\d+$/.test(result.synthetic)) throw new Error("Conteo inválido.");
      coverage[table] = { synthetic: result.synthetic, first: result.first, last: result.last, loadAgeSeconds: result.age ?? null };
    }
  }

  const complete = BigInt(counts.contracts ?? 0) > 0 && BigInt(counts.municipalities ?? 0) > 0;
  const stage = database === "vigia_secop" || (!complete && counts.secop_public_contracts !== undefined);
  const synthetic = database === "vigia_demo" || Object.values(coverage).some(c => c.synthetic !== "0");
  let pilot: { matches: boolean; observed: PilotShape } | undefined;
  if (values["pilot-20261212"] && complete && !synthetic && !stage) {
    const [aggregates] = await query<Pick<PilotShape, "unique" | "mentions" | "early" | "late" |
      "invalid" | "invalidMunicipalities">>(`
      SELECT toString(uniqExact(id)) AS unique,
        toString(countIf(is_emergency)) AS mentions,
        toString(countIf(sign_date BETWEEN '2026-08-10' AND '2026-10-11')) AS early,
        toString(countIf(sign_date BETWEEN '2026-10-12' AND '2026-12-12')) AS late,
        toString(countIf(entity_department != 'Chocó' OR platform NOT IN ('secop_i','secop_ii')
          OR NOT startsWith(id, concat(platform, ':')) OR NOT isFinite(value))) AS invalid,
        (SELECT toString(countIf(department_code != '27' OR NOT startsWith(territory_code, '27')))
           FROM municipalities FINAL) AS invalidMunicipalities
      FROM contracts FINAL`);
    const observed: PilotShape = { ...aggregates, total: counts.contracts!, municipalities: counts.municipalities!,
      first: coverage.contracts?.first ?? null, last: coverage.contracts?.last ?? null };
    pilot = { observed, matches: matchesPilot(observed) };
  }
  const status = synthetic ? "simulación o mezcla con registros sintéticos"
    : stage ? "staging SECOP"
    : pilot && !pilot.matches ? "no concilia con el piloto del 12 de diciembre de 2026"
    : complete ? "tablas del tablero con datos; falta validar db:smoke y Preview"
    : "tablas del tablero ausentes, vacías o sin acceso";
  console.log(JSON.stringify({ status, counts, coverage, pilot }, null, 2));
  if (!complete || stage || synthetic || (values["pilot-20261212"] && !pilot?.matches)) process.exitCode = 2;
}

main().catch((error: unknown) => {
  // Never print driver details, endpoint, credentials, server body or stack traces.
  const message = error instanceof Error ? error.message : "";
  const safe = /^(Esquema de lectura incompleto|Usar únicamente la identidad lectora|Faltan variables de ClickHouse:|Se requiere el endpoint HTTPS de ClickHouse Cloud|Error HTTP \d{3}\. Verifica acceso|Respuesta de inventario inválida\.|Conteo inválido\.)/;
  console.error(safe.test(message) ? message : "No se pudo verificar ClickHouse Cloud. Revisa HTTPS, red y credenciales.");
  process.exitCode = 1;
});
