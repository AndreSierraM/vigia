import assert from "node:assert/strict";
import test from "node:test";
import { classifyEmergency } from "../src/lib/emergency";
import { evaluateEmergency, requireHumanReview, type Review } from "../src/lib/emergency-review";

test("La referencia sin determinar no inventa verdaderos negativos ni precisión", () => {
  const labels: Review[] = [
    {id:"a",label:"confirmed",reason:"ref. A"}, {id:"b",label:"probable",reason:"ref. B"},
    {id:"c",label:"unrelated",reason:"ref. C"}, {id:"d",label:"undetermined",reason:"ref. D"},
  ];
  const result = evaluateEmergency(labels, [
    {id:"b",status:"undetermined"}, {id:"c",status:"probable"},
    {id:"d",status:"probable"}, {id:"a",status:"probable"},
  ]);
  assert.equal(result.precision,0.5);
  assert.equal(result.recall,0.5);
  assert.equal(result.unresolved,1);
  assert.equal(result.tn,0);
  assert.equal(evaluateEmergency([labels[3]],[{id:"d",status:"probable"}]).precision,null);
  assert.equal(evaluateEmergency([labels[3]],[{id:"d",status:"probable"}]).recall,null);
  assert.throws(() => evaluateEmergency([labels[1],labels[1]],[{id:"b",status:"probable"},{id:"d",status:"unrelated"}]));
});

test("La preanotación asistida y cortes distintos no cuentan como revisión humana declarada", () => {
  const review = {kind:"assisted", reviewer:"RV-01", reviewedOn:"2026-12-12", sampleDigest:"x", labels:[]};
  assert.throws(() => requireHumanReview(review,"x"));
  assert.throws(() => requireHumanReview({...review,kind:"human-reviewed"},"other"));
});

test("Una fecha partida sí identifica el movimiento; una localidad sola no basta", () => {
  const signDate = "2026-10-01";
  const actual = classifyEmergency({object:"Movimiento sísmico del 10 de\nagosto de 2026", signDate});
  assert.equal(actual.status,"probable");
  assert.deepEqual(actual.evidence,["movimiento sismico", "10 de agosto de 2026"]);
  assert.equal(classifyEmergency({object:"Preparación ante terremotos en San José del Palmar",signDate}).status,"undetermined");
  assert.equal(classifyEmergency({object:"Apoyo por la inundación súbita",signDate}).status,"unrelated");
  assert.equal(classifyEmergency({object:"Sismo del 10 de agosto de 2026 y emergencia sanitaria",signDate}).status,"undetermined");
});
