import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { CromaError } from "../src/lib/croma";
import { FEATURED_CONTRACT_ID, type SupplierLookup } from "../src/lib/supplier";
import { supplierBatch } from "../src/lib/supplier-server";

const ids = ["secop_ii:CO1.PCCNTR.1", "secop_ii:CO1.PCCNTR.2"];
const token = "a".repeat(40);
const config = { recordIds: ids, token, live: true };
const as_of = "2026-12-12T15:29:35.395Z";

function configure(t: TestContext) {
  const env = { VIGIA_PROFILE_TOKEN: token, VIGIA_PROFILE_ALLOWLIST: ids.join(","),
    VIGIA_PROFILE_MAX_CALLS: "2", CROMA_API_KEY: "dummy-offline-test" };
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key];
    t.after(() => { if (original === undefined) delete process.env[key]; else process.env[key] = original; });
    process.env[key] = value;
  }
}

const stub: SupplierLookup = async (_, body) => body.record_id ?
  { record_id: body.record_id, found: true, as_of, contract: { id: body.record_id, provider_document: "11111" } } :
  { document: "11111", found: true, as_of, as_contractor: { contracts: 4, sanctions: 1, first_contract_date: "2022-01-01" } };

test("sin clave o sin opt-in: copia fechada solo para el contrato verificado; cero solicitudes", async t => {
  configure(t);
  const recordIds = [FEATURED_CONTRACT_ID, ids[1]];
  let n = 0;
  const counter = async () => { n++; };
  assert.equal((await supplierBatch({ recordIds }, counter)).mode, "offline");
  delete process.env.CROMA_API_KEY;
  const out = await supplierBatch({ recordIds, live: true }, counter);
  assert.equal(out.calls, 0);
  assert.equal(n, 0);
  assert.deepEqual(out.results.map(r => r.supplier.status), ["snapshot", "unavailable"]);
});

test("token, lista, cupo e IDs se validan antes de la primera solicitud", async t => {
  configure(t);
  let calls = 0;
  const counter = async () => { calls++; };
  for (const args of [{ ...config, token: undefined }, { ...config, token: token.toUpperCase() },
    { ...config, recordIds: [...ids, "123456"] }, { ...config, recordIds: [FEATURED_CONTRACT_ID] }]) {
    await assert.rejects(supplierBatch(args, counter));
  }
  for (const budget of ["", "-1", "1", "2.5", "21"]) {
    process.env.VIGIA_PROFILE_MAX_CALLS = budget;
    await assert.rejects(supplierBatch(config, counter));
  }
  assert.equal(calls, 0);
});

test("contratos en lote: tope, deduplicación por proveedor y corte, salida minimizada", async t => {
  configure(t);
  const limited = await supplierBatch(config, stub);
  assert.equal(limited.calls, 2);
  assert.deepEqual(limited.results.map(r => r.supplier.status), ["observed", "limited"]);
  process.env.VIGIA_PROFILE_MAX_CALLS = "4";
  const batch = await supplierBatch({ ...config, recordIds: [...ids, ...ids] }, stub);
  assert.equal(batch.calls, 3);
  assert.deepEqual(batch.results.map(r => r.supplier.contracts), [4, 4]);
  assert.doesNotMatch(JSON.stringify(batch), /11111|document|dummy-offline|aaaaa/);
  const partial = await supplierBatch(config, async (path, body) =>
    body.record_id ? stub(path, body) : { ...await stub(path, body) as object, as_of: "2026-12-10" });
  assert.equal(partial.results[0].supplier.status, "partial");
  assert.equal(partial.results[0].supplier.sanctions, null);
});

test("rechazo o cuota agotada detiene todas las llamadas siguientes sin reenviar excepciones", async t => {
  configure(t);
  for (const code of [401, 402, 403, 429]) {
    const output = await supplierBatch(config, async () => { throw new CromaError(code); });
    assert.equal(output.calls, 1);
    assert.ok(output.results.every(r => !r.supplier.sanctions && r.supplier.status !== "observed"));
  }
});
