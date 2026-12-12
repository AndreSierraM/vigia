import { test } from "node:test";
import assert from "node:assert/strict";
import { createSupplierResolver, supplierEvidence, FEATURED_CONTRACT_ID } from "../src/lib/supplier";

const ids = ["secop_ii:mock1", "secop_ii:mock2", "secop_i:mock3"];
const as_of = "2026-12-12T15:29:35.395Z";
function record(id: string, doc = "10000") {
  return { record_id: id, found: true, as_of, contract: { id, provider_document: doc, provider: "Homónimo" } };
}
function profile(doc = "10000") {
  return { document: doc, found: true, as_of, supplier: { legal_rep_name: "Privado", address: "Privada" },
    as_contractor: { contracts: doc === "10000" ? 3 : 7, sanctions: 0, first_contract_date: "2025-01-10" } };
}

test("sin proveedor público correlacionado no se inventa historial", async () => {
  const example = await supplierEvidence(FEATURED_CONTRACT_ID);
  assert.equal(example.contracts, 29);
  assert.equal(example.firstContract, "2006-12-20");
  assert.equal(example.asOf, as_of);
  assert.equal((await supplierEvidence(ids[0])).contracts, null);
});
test("deduplica simultáneas por contrato y proveedor; homónimos siguen separados", async () => {
  let calls = 0;
  let clock = 0;
  const resolve = createSupplierResolver({ allowedIds: ids, now: () => clock, ttlMs: 100, maxCalls: 7,
    lookup: async (_path, body) => {
      calls++;
      return body.record_id ? record(String(body.record_id), body.record_id === ids[2] ? "20000" : "10.000-1") :
        profile(String(body.document));
    } });
  const [a, b, c, d] = await Promise.all([resolve(ids[0]), resolve(ids[0]), resolve(ids[1]), resolve(ids[2])]);
  assert.equal(calls, 5);
  assert.deepEqual(a, b); assert.deepEqual(a, c); assert.equal(d.contracts, 7); assert.equal(a.contracts, 3);
  assert.doesNotMatch(JSON.stringify(a), /Privad|10000|Homónimo/);
  clock = 101;
  await resolve(ids[0]);
  assert.equal(calls, 7);
  assert.equal((await resolve(ids[2])).status, "limited");
});
test("errores y ausencia de datos no son cero ni rechazo", async () => {
  for (const status of [404, 429]) {
    const resolve = createSupplierResolver({ allowedIds: ids, maxCalls: 2, lookup: async () => { throw Error(String(status)); } });
    const r = await resolve(ids[0]);
    assert.equal(r.status, "unavailable"); assert.equal(r.sanctions, null);
  }
  const resolve = createSupplierResolver({ allowedIds: ids, maxCalls: 3,
    lookup: async (_, body) => body.record_id ? record(String(body.record_id)) : { document: "10000", as_of, found: false } });
  assert.equal((await resolve(ids[0])).status, "no_history");
  assert.equal((await resolve("secop_i:other")).status, "unavailable");
  const mismatch = createSupplierResolver({ allowedIds: ids, maxCalls: 2,
    lookup: async (_, body) => body.record_id ? record(String(body.record_id)) : profile("99999") });
  assert.equal((await mismatch(ids[0])).status, "partial");
});
