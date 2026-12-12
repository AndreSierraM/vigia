// Inventory only. No CREATE, INSERT, external data load or changes to Vercel.
import { loadEnv } from "../src/lib/env";

loadEnv();

const tables = ["contracts", "municipalities", "secop_public_contracts"] as const;
type Table = (typeof tables)[number];

async function main() {
  const user = process.env.CLICKHOUSE_USER?.trim();
  const password = process.env.CLICKHOUSE_PASSWORD;
  const database = process.env.CLICKHOUSE_DATABASE?.trim();
  if (!user || !password || !database || !process.env.CLICKHOUSE_URL?.trim()) {
    throw new Error("Faltan variables de ClickHouse: URL, usuario, contraseña o base.");
  }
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
  const counts: Partial<Record<Table, string>> = {};
  const coverage: Partial<Record<Table, { synthetic: string; first?: string | null; last?: string | null }>> = {};
  for (const table of tables) {
    if (!inventory.some(({ name }) => name === table)) continue;
    const extra = table === "contracts"
      ? ", toString(countIf(startsWith(id,'SIM-'))) AS synthetic, min(sign_date) AS first, max(sign_date) AS last"
      : table === "municipalities"
        ? ", toString(countIf(startsWith(territory_code,'SIM-'))) AS synthetic" : "";
    const [result] = await query<{ n: string; synthetic?: string; first?: string | null; last?: string | null }>(
      `SELECT toString(count()) AS n${extra} FROM ${table} FINAL`);
    if (!result || !/^\d+$/.test(result.n)) throw new Error("Conteo inválido.");
    counts[table] = result.n;
    if (extra) {
      if (!result.synthetic || !/^\d+$/.test(result.synthetic)) throw new Error("Conteo inválido.");
      coverage[table] = { synthetic: result.synthetic, first: result.first, last: result.last };
    }
  }

  const complete = BigInt(counts.contracts ?? 0) > 0 && BigInt(counts.municipalities ?? 0) > 0;
  const stage = database === "vigia_secop" || (!complete && counts.secop_public_contracts !== undefined);
  const synthetic = database === "vigia_demo" || Object.values(coverage).some(c => c.synthetic !== "0");
  const status = synthetic ? "simulación o mezcla con registros sintéticos"
    : stage ? "staging SECOP"
    : complete ? "tablas del tablero con datos; falta validar db:smoke y Preview"
    : "tablas del tablero ausentes, vacías o sin acceso";
  console.log(JSON.stringify({ status, counts, coverage }, null, 2));
  if (!complete || stage || synthetic) process.exitCode = 2;
}

main().catch((error: unknown) => {
  // Never print driver details, endpoint, credentials, server body or stack traces.
  const message = error instanceof Error ? error.message : "";
  const safe = /^(Faltan variables de ClickHouse:|Se requiere el endpoint HTTPS de ClickHouse Cloud|Error HTTP \d{3}\. Verifica acceso|Respuesta de inventario inválida\.|Conteo inválido\.)/;
  console.error(safe.test(message) ? message : "No se pudo verificar ClickHouse Cloud. Revisa HTTPS, red y credenciales.");
  process.exitCode = 1;
});
