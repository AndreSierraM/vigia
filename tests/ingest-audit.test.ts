import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exclusive, matchesPilot, progress, validateResume, verifyLoader } from "../src/lib/ingest-audit";
import { ingestContracts, ledger, reserve } from "../src/lib/ingest-engine";
import { BudgetStop, type SecopContract } from "../src/lib/croma";

const from = "2026-08-10", to = "2026-12-12", cut = "2026-12-12T15:29:35.395Z";
const noop = () => {};

// Replay the observed partition sizes only. IDs and row fields are synthetic.
test("piloto: interrumpir después de la mitad reciente y conciliar 815 + 665 sin gastar llamadas adicionales", async () => {
  let state = ledger(from, to);
  for (let i = 0; i < 2; i++) reserve(state, 19, noop); // DANE
  const ids = new Set<string>();
  const pull = async (a: string, b: string, n: number) => {
    const broad = a === from && b === to;
    const total = broad ? 1000 : a === from ? 815 : 665;
    const count = Math.min(total - 100 * (n - 1), 100);
    const results = Array.from({ length: count }, (_, i) => ({
      id: "secop_ii:test-" + a + "-" + n + "-" + i, platform: "secop_ii", value: 1,
      entity_department: "Chocó", sign_date: a === from ? from : "2026-12-09",
    } as SecopContract));
    return { total, count, page: n, total_pages: Math.ceil(total / 100), as_of: cut, total_is_exact: !broad, results };
  };
  const write = async (batch: {id: string}[]) => {
    for (const r of batch) { assert.ok(!ids.has(r.id)); ids.add(r.id); }
  };
  await ingestContracts(state, "Chocó", 19, pull, write, noop,
    () => reserve(state, 19, noop, state.requests === 10));
  const now = Date.parse(cut) + 60000;
  assert.equal(state.stop, "interrupted");
  assert.equal(ids.size, 665);
  assert.equal(progress(state, now).through, null);
  assert.equal(progress(state, now).lastSignDate, "2026-12-09");
  assert.equal(progress(state, now).sourceAgeSeconds, null);
  state = JSON.parse(JSON.stringify(state));
  validateResume(state, from, to);
  await ingestContracts(state, "Chocó", 19, pull, write, noop);
  assert.equal(state.state, "complete");
  assert.equal(state.requests, 19);
  assert.equal(ids.size, 1480);
  const report = progress(state, now);
  assert.equal(report.sourceAgeSeconds, 60);
  assert.equal(report.through, to);
  assert.equal(report.lastKnownUpdate, null);
  assert.equal(report.expected, report.unique);
  assert.equal(state.windows[0].from, "2026-10-12");
  state.windows[0].from = "2026-10-13";
  assert.throws(() => validateResume(state, from, to));
});

test("no se gasta la cuota de una respuesta agotada, ni siquiera al reanudar", () => {
  const state = ledger(from, to);
  state.allowanceRemaining = 0;
  const resumed = JSON.parse(JSON.stringify(state));
  assert.throws(() => reserve(resumed, 40, noop), BudgetStop);
  assert.equal(resumed.stop, "quota");
  assert.equal(resumed.requests, 0);
});

test("bloqueo exclusivo de destino libera el archivo tras excepción", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vigia-audit-"));
  try {
    const file = join(dir, "writer.lock");
    await assert.rejects(exclusive(file, async () => {
      await assert.rejects(exclusive(file, async () => assert.fail()), { code: "EEXIST" });
      throw Error("interrupción");
    }), /interrupción/);
    await exclusive(file, async () => {});
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("solo admite lector y cargador separados en el mismo servicio de Cloud", () => {
  const reader = { CLICKHOUSE_URL: "https://test.clickhouse.cloud:8443", CLICKHOUSE_DATABASE: "vigia",
    CLICKHOUSE_USER: "vigia_vercel_reader", CLICKHOUSE_PASSWORD: "fixture-reader" };
  const loader = { ...reader, CLICKHOUSE_USER: "vigia_loader_0123abcd", CLICKHOUSE_PASSWORD: "fixture-loader" };
  verifyLoader(reader, loader);
  for (const patch of [{ CLICKHOUSE_USER: "default" }, { CLICKHOUSE_DATABASE: "other" },
    { CLICKHOUSE_URL: "https://another.clickhouse.cloud:8443" }, { CLICKHOUSE_PASSWORD: reader.CLICKHOUSE_PASSWORD }]) {
    assert.throws(() => verifyLoader(reader, { ...loader, ...patch }));
  }
  assert.throws(() => verifyLoader({ ...reader, CLICKHOUSE_USER: "admin" }, loader));
});

test("una discrepancia impide certificar el corte histórico", () => {
  const sample = { total: "1480", unique: "1480", mentions: "46", first: from, last: "2026-12-09",
    early: "815", late: "665", municipalities: "30", invalid: "0", invalidMunicipalities: "0" };
  assert.equal(matchesPilot(sample), true);
  for (const field of Object.keys(sample)) assert.equal(matchesPilot({ ...sample, [field]: "1" }), false);
});
