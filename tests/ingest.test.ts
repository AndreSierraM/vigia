import { test } from "node:test";
import assert from "node:assert/strict";
import { bounded, BudgetStop, CromaError, retryAfter, type Page, type SecopContract } from "../src/lib/croma";
import { ingestContracts, ledger, reserve } from "../src/lib/ingest-engine";

const date = "2026-08-10";
const next = "2026-08-11";
function row(value: number | null, id = "1", signed = date): SecopContract {
  return {
    platform: "secop_ii", id: "secop_ii:" + id, value, sign_date: signed,
    entity_department: "Chocó", entity_city: "Quibdó", additions_value: null,
    provider: null, provider_document: null, entity: null, entity_nit: null,
    modality: null, status: null, url: null, object: null, entity_level: null,
    duration_days: null, contract_type: null, modality_justification: null, start_date: null, end_date: null,
  };
}
function page(results: SecopContract[], extra: Partial<Page<SecopContract>> = {}): Page<SecopContract> {
  return { page: 1, total_pages: 1, total: results.length, count: results.length, total_is_exact: true, results, ...extra };
}
const noop = () => {};

test("cero resultados con total exacto es una ventana completa, no una escritura con valor 0", async () => {
  const state = ledger(date, date);
  await ingestContracts(state, "Chocó", 1, async () => page([], { total_pages: 0 }),
    async () => assert.fail("no debe insertar"), noop);
  assert.equal(state.state, "complete");
  assert.equal(state.windows[0].total, 0);
  assert.equal(state.writes, 0);
  assert.equal(state.requests, 1);
});

test("SECOP I y II no comparten identidad aunque el identificador local sea el mismo", async () => {
  const state = ledger(date, date);
  const ids: string[] = [];
  await ingestContracts(state, "Chocó", 1, async () => page([
    { ...row(12), platform: "secop_i", id: "secop_i:1" }, row(13),
    { ...row(14), platform: "secop_i" },
  ]), async batch => { ids.push(...batch.map(r => r.id)); }, noop);
  assert.deepEqual(ids, ["secop_i:1", "secop_ii:1"]);
  assert.equal(state.state, "partial");
  assert.equal(state.windows[0].reason, "quarantine");
  assert.equal(state.writes, 2);
});

test("el presupuesto incluye dos llamadas DANE y los reintentos tras 429", async () => {
  const state = ledger(date, date);
  reserve(state, 3, noop); reserve(state, 3, noop);
  let calls = 0;
  const delays: number[] = [];
  await assert.rejects(bounded(async () => { calls++; throw new CromaError(429, 1000); },
    () => reserve(state, 3, noop), async (ms) => { delays.push(ms); }), BudgetStop);
  assert.equal(calls, 1);
  assert.equal(state.requests, 3);
  assert.ok(delays[0] >= 1000 && delays[0] < 1200);
  assert.equal(retryAfter("Mon, 10 Aug 2026 04:00:00 GMT", Date.parse("2026-08-10T03:59:59Z")), 1000);
  assert.throws(() => reserve(state, NaN, noop), BudgetStop);
});

test("dos páginas: interrupción tras insertar, reanudar sin repetir la primera ni gastar de más", async () => {
  let state = ledger(date, date);
  const persisted: number[] = [];
  const fetchPage = async (_a: string, _b: string, n: number) =>
    page([row(n * 2, String(n))], { total: 2, page: n, total_pages: 2 });
  const write = async (batch: { value: number | null }[]) => { for (const r of batch) persisted.push(Number(r.value)); };
  await ingestContracts(state, "Chocó", 1, fetchPage, write, noop);
  assert.equal(state.state, "partial");
  assert.equal(state.windows[0].next, 2);
  state = JSON.parse(JSON.stringify(state));
  await ingestContracts(state, "Chocó", 2, fetchPage, write, noop);
  await ingestContracts(state, "Chocó", 2, fetchPage, write, noop);
  assert.deepEqual(persisted, [2, 4]);
  assert.equal(state.state, "complete");
  assert.equal(state.requests, 2);
});

test("corta rangos, conserva el día saturado como parcial y no oculta nulos", async () => {
  const state = ledger(date, next);
  await ingestContracts(state, "Chocó", 3, async (a,b) =>
    a !== b ? page([], { total_is_exact: false }) :
    a === date ? page([row(null)]) : page([row(4, "2", next)], { total_is_exact: false }),
    async (batch) => { assert.equal(batch[0].additions_value, "nan"); }, noop);
  assert.equal(state.state, "partial");
  assert.deepEqual(state.windows.map(w => [w.from, w.to, w.reason]), [[next,next,"capped"],[date,date,"quarantine"]]);
  assert.equal(Object.values(state.rejected)[0], 1);
  assert.equal(state.writes, 1);
  assert.equal(state.requests, 3);
});

test("mismo contrato repetido, corregido y reintentado sin duplicar versión anterior", async () => {
  const state = ledger(date, date);
  const stored = new Map<string, number>();
  const versions = [row(10), row(10), { ...row(15), updated_date: next }, { ...row(10), updated_date: date }];
  await ingestContracts(state, "Chocó", 4, async (_a,_b,n) =>
    page([versions[n-1]], { page: n, total: 4, total_pages: 4 }),
    async batch => { for (const r of batch) stored.set(r.id, Number(r.value)); }, noop);
  assert.deepEqual([...stored.values()], [15]);
  assert.equal(state.duplicates, 2);
  assert.equal(state.writes, 2);
  // One unique ID cannot reconcile an advertised total of four.
  assert.equal(state.state, "partial");
  assert.equal(state.lastKnownUpdate, next);
});

test("un fallo al guardar conserva la página y no registra la versión como escrita", async () => {
  const state = ledger(date, date);
  await ingestContracts(state, "Chocó", 2, async () => page([row(10)]),
    async () => { throw Error("unavailable"); }, noop);
  assert.equal(state.state, "error");
  assert.equal(state.windows[0].next, 1);
  assert.deepEqual(state.versions, {});
  await ingestContracts(state, "Chocó", 2, async () => page([row(10)]), async () => {}, noop);
  assert.equal(state.state, "complete");
  assert.equal(state.writes, 1);
});

test("si as_of cambia durante la paginación el rango no se anuncia completo", async () => {
  const state = ledger(date, date);
  await ingestContracts(state, "Chocó", 2, async (_a,_b,n) =>
    page([row(n)], { page:n, total_pages:2, total:2, as_of:n === 1 ? date : next }), async () => {}, noop);
  assert.equal(state.state, "partial");
  assert.equal(state.windows[0].reason, "drift");
  assert.equal(state.writes, 1);
});
