import assert from "node:assert/strict";
import { test } from "node:test";
import { compareUnitPrices, pendingPriceReview, syntheticPriceComparison, type UnitPrice } from "../src/lib/pricing";

const target: UnitPrice = { id: "target", source: "synthetic", evidence: "Ejemplo A1", unspsc: "V1.50202301",
  unit: "caja", specification: "Agua 12 × 500 ml", quantity: 100, unitCents: 14000, vatBps: 0, includesVat: true,
  includesTransport: true, currency: "COP", territory: "27001", date: "2026-12-12" };
const refs = [9000, 10000, 11000, 999000].map((unitCents, i) => ({ ...target, id: String(i), unitCents }));
test("mediana, IQR, MAD y revisión con atípico; solo se aclara con motivo", () => {
  const r = compareUnitPrices(target, refs);
  assert.equal(r.status, "review"); assert.equal(r.medianCents, 10500); assert.equal(r.madCents, 1000);
  assert.equal(r.iqrCents, 248250); assert.equal(r.deviationBps, 3333); assert.ok(r.synthetic);
  assert.ok(pendingPriceReview(r));
  assert.equal(pendingPriceReview(r, { reason: "Flete de último tramo verificado", reviewerRole: "revisor",
    reviewedAt: "2026-12-13", decision: "clarified" }), false);
  assert.equal(compareUnitPrices({ ...target, unitCents: 12000 }, refs.slice(0, 3)).status, "within");
});
test("sin unidades verificadas, sin precio unitario global inferido", () => {
  assert.equal(compareUnitPrices(null, refs).deviationBps, null);
  assert.equal(compareUnitPrices(target, [refs[0], refs[0], refs[1], target]).status, "insufficient");
  for (const patch of [{ includesVat: false }, { unit: "unidad" }, { vatBps: 1900 }, { includesTransport: false },
    { quantity: 0 }, { quantity: 1000 }, { date: "2026-12-13" }, { unspsc: "50202301" }, { evidence: "" },
    { source: "SECOP" as const }]) {
    assert.equal(compareUnitPrices(target, refs.map(x => ({ ...x, ...patch }))).status, "insufficient");
  }
});
test("ampliación solo explícita; no se mezcla por defecto", () => {
  const distant = refs.map(x => ({ ...x, territory: "11001" }));
  assert.equal(compareUnitPrices(target, distant).n, 0);
  assert.ok(compareUnitPrices(target, distant, { expandGeography: true }).expanded);
  assert.equal(compareUnitPrices({ ...target, unitCents: 99999990 }, refs).status, "review");
});

test("la demo de 100 cajas exige revisión y no usa contratos reales", () => {
  const r = syntheticPriceComparison();
  assert.equal(r.medianCents, 1050000);
  assert.equal(r.deviationBps, 3333);
  assert.ok(r.synthetic && pendingPriceReview(r));
});
