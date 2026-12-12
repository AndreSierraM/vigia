import assert from "node:assert/strict";
import { clickhouse, rows } from "../src/lib/clickhouse";
import { loadEnv, required } from "../src/lib/env";
import { parseFilters } from "../src/lib/filters";
import { stats, facets } from "../src/lib/queries";

loadEnv();
required("CLICKHOUSE_URL"); // Do not silently exercise the public fallback.
try {
  const [server] = await rows<{ db: string; version: string; cities: number }>(
    "SELECT currentDatabase() AS db, version() AS version, (SELECT count() FROM municipalities FINAL) AS cities",
  );
  assert.equal(server.db, process.env.CLICKHOUSE_DATABASE || "default");
  assert.ok(server.cities > 0, "No hay municipios: verifica la carga.");
  const filters = parseFilters({});
  const data = await stats(filters);
  const options = await facets(filters);
  assert.ok(Number.isSafeInteger(data.summary.contracts) && data.summary.contracts > 0, "Faltan contratos.");
  assert.ok(options.municipalities.length && options.kinds.length, "Faltan filtros.");
  const emergency = await stats(parseFilters({ emergencia: "1" }));
  assert.equal(emergency.summary.contracts, data.summary.emergency_contracts);
  assert.equal(data.modalities.reduce((n, row) => n + row.contracts, 0), data.summary.contracts);
  if (server.db === "vigia_demo") {
    assert.equal(data.summary.contracts, 3);
    assert.equal(data.summary.amount, 20000000);
    assert.equal(emergency.summary.contracts, 2);
    assert.equal(emergency.summary.amount, 17000000);
    const specific = await stats(parseFilters({ municipio: "QUIBDO", emergencia: "1" }));
    assert.equal(specific.summary.contracts, 1);
    assert.equal(specific.summary.amount, 12000000);
  }
  if (process.env.VIGIA_SMOKE_URL) {
    const endpoint = new URL("/api/stats?emergencia=1", process.env.VIGIA_SMOKE_URL);
    if (!["127.0.0.1", "[::1]", "localhost"].includes(endpoint.hostname)) {
      throw new Error("La prueba HTTP solo admite la aplicación local.");
    }
    const response = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Data-Source"), server.db === "vigia_demo" ? "clickhouse-demo" : "clickhouse-direct");
    const payload = await response.json();
    assert.equal(payload.summary.contracts, emergency.summary.contracts);
    assert.equal(payload.summary.amount, emergency.summary.amount);
  }
  console.log(server.db === "vigia_demo" ? "SIMULACIÓN" : "Consulta directa", {
    version: server.version, municipalities: server.cities, contracts: data.summary.contracts,
    emergency: emergency.summary.contracts, api: Boolean(process.env.VIGIA_SMOKE_URL),
  });
} finally {
  await clickhouse().close();
}
