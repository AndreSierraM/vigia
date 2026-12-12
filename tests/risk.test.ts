import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateRisk, appendReview, publicEvidence, reviewDistribution } from "../src/lib/risk";
const asOf = "2026-12-12";
const zero = { asOf, competitive: true, bids: 5, hhi: 0.1, recordedSanctions: 0, priceDeviationBps: 500,
  overpaid: false, amendmentBps: 0 };

test("ponderaciones manuales, orden y monotonicidad", () => {
  const facts = { ...zero, bids: 1, priceDeviationBps: 2500 };
  const r = evaluateRisk(facts);
  assert.equal(r.score, 40);
  assert.equal(r.coverage, 1);
  assert.equal(r.signals.find(s => s.id === "bids")?.contribution, 10);
  assert.deepEqual(r, evaluateRisk({ asOf, ...Object.fromEntries(Object.entries(facts).reverse()) }));
  assert.equal(evaluateRisk({ ...facts, overpaid: true }).score, 65);
  assert.equal(evaluateRisk(zero).score, 0);
});
test("sin datos no hay verde; población no evaluada explícita", () => {
  const partial = evaluateRisk({ asOf, recordedSanctions: 0, competitive: false, overpaid: false });
  assert.equal(partial.score, null);
  assert.equal(partial.coverage, 35 / 90);
  assert.equal(evaluateRisk({ asOf, competitive: false, bids: 1 }).evaluated, 0);
  assert.equal(evaluateRisk({ asOf, hhi: Number.NaN, bids: 1, amendmentBps: -3 }).score, null);
  assert.equal(evaluateRisk({ asOf, priceDeviationBps: 5000, amendmentBps: 0, overpaid: false }).score, 43);
  assert.deepEqual(reviewDistribution([evaluateRisk(zero), partial]), { population: 2, evaluated: 1,
    insufficient: 1, below30: 1, from30to59: 0, atLeast60: 0 });
});
test("revisión deja historial sin publicar motivos privados", () => {
  const event = { at: asOf, reviewerRole: "revisor", reason: "privado" };
  const h = appendReview([], { ...event, state: "detected" });
  assert.throws(() => appendReview(h, { ...event, state: "clarified" }));
  const next = appendReview(h, { ...event, state: "reviewing" });
  assert.throws(() => appendReview(next, { ...event, state: "clarified", reason: "" }));
  const final = appendReview(next, { ...event, state: "clarified" });
  assert.equal(h.length, 1);
  const exported = publicEvidence(evaluateRisk(zero), final);
  assert.deepEqual(exported.history.map(x => x.state), ["detected", "reviewing", "clarified"]);
  assert.doesNotMatch(JSON.stringify(exported), /privado|revisor/);
});

test("sensibilidad reproducible: política, modalidad y evidencia ausente no son equivalentes", () => {
  const facts = { ...zero, bids: 1, priceDeviationBps: 2500 };
  assert.equal(evaluateRisk(facts, { priceThresholdBps: 2500 }).score, 10);
  const direct = evaluateRisk({ ...facts, competitive: false });
  assert.equal(direct.applicable, 90);
  assert.equal(direct.score, 33);
  const onlyTwo = evaluateRisk({ asOf, priceDeviationBps: 2500, overpaid: true });
  assert.equal(onlyTwo.coverage, 0.55);
  assert.equal(onlyTwo.score, null);
});
