import test from "node:test";
import assert from "node:assert/strict";
import { resolveMunicipality, recordKey, to2025, codeCorrespondence, corporateNit, riskFacts, cents, allocateExecution } from "../src/lib/canonical";

test("DIVIPOLA: desambigua con departamento y rechaza sede incompatible", () => {
  assert.equal(resolveMunicipality({city:"La Unión"}), null);
  assert.equal(resolveMunicipality({city:"La Union", departmentCode:"05"}), "05400");
  assert.equal(resolveMunicipality({city:"La Unión", departmentCode:"76"}), "76400");
  assert.equal(resolveMunicipality({code:"05400", departmentCode:"76"}), null);
  assert.equal(resolveMunicipality({city:"La Unión/Tuluá", departmentCode:"76"}), null);
  assert.equal(resolveMunicipality({code:"99999"}), null);
});

test("El inventario 2018–2025 no autoriza homologar límites sin evidencia", () => {
  assert.equal(codeCorrespondence.length,1122);
  assert.equal(codeCorrespondence.filter(x => x.to2025).length,1058);
  assert.equal(to2025("27001"),null);
  const links = [{from2018:"27001", to2025:"27001", source:"prueba", boundaryVerified:true}];
  assert.equal(to2025("27001",links),"27001");
  assert.equal(to2025("27001",[...links,{...links[0],from2018:"05001"}]),null);
  assert.equal(to2025("27001",[...links,{...links[0],to2025:"05001"}]),null);
});

test("Dos ubicaciones documentadas no multiplican el monto ni absorben lo desconocido", () => {
  const first = {code:"27001",amountCop:"15.99",evidence:"anexo A"};
  const second = {code:"05001",amountCop:"4.01",evidence:"anexo B"};
  const allocation = allocateExecution("25.00",[first,second]);
  assert.deepEqual([...allocation.byCode.values()],[1599n,401n]);
  assert.equal(allocation.unassigned,500n);
  assert.throws(() => allocateExecution("25.00",[first,first]));
  assert.throws(() => allocateExecution("10",[first]));
  assert.equal(allocateExecution(null,[]).unassigned,null);
});

test("Clave, DV y montos: cero, identidad privada e incertidumbre no se confunden", () => {
  assert.notEqual(recordKey("secop_i","1"),recordKey("secop_ii","1"));
  assert.equal(corporateNit("123.456.789-6","legal")?.dv,"6");
  assert.equal(corporateNit("123456789-5","legal"),null);
  assert.equal(corporateNit("123456789","natural"),null);
  assert.equal(cents("9999999999999999.99"),999999999999999999n);
  assert.throws(() => cents("1.999"));
  const amounts = {initial:"200",additions:"50",current:null,invoiced:"0",paid:"1",authorized:null};
  assert.deepEqual(riskFacts(amounts),{amendmentBps:2500,overpaid:null});
  assert.equal(riskFacts(amounts,true).overpaid,true);
  assert.equal(riskFacts({...amounts,invoiced:null},true).overpaid,null);
});
