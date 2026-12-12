import assert from "node:assert/strict";
import {test} from "node:test";
import {financialSignals} from "../src/lib/financial-signals";
import {evaluateRisk} from "../src/lib/risk";
import {makeNetwork} from "../src/lib/contract-network";
import {capturedInvestigation,publicCapture} from "../src/lib/public-investigation-capture";
const cut=publicCapture.asOf;
test("cero reportado sin conciliación no aumenta cobertura ni inventa adiciones",()=>{
  const facts=financialSignals(cut,{asOf:cut,paid:"0",invoiced:"0.00",additions:null});
  assert.equal(facts.overpaid,null);assert.equal(facts.amendmentBps,null);
  const report=evaluateRisk({asOf:cut,competitive:false,recordedSanctions:0,...facts});
  assert.equal(report.evaluated,10);assert.equal(report.applicable,90);assert.equal(report.score,null);
});
test("distinto corte, ausencia y anticipos no se convierten en falsos hallazgos",()=>{
  assert.deepEqual(financialSignals(cut,{asOf:"2026-12-11",paid:"0",invoiced:"0"}),{});
  assert.equal(financialSignals(cut,{asOf:cut,paid:"100",invoiced:"10"}).overpaid,null);
  assert.equal(financialSignals(cut,{asOf:cut,paid:"100",invoiced:"10",reconciledWithoutAdvance:true}).overpaid,true);
  assert.equal(financialSignals(cut,{asOf:cut,paid:"0",invoiced:"0",reconciledWithoutAdvance:true}).overpaid,false);
  assert.equal(financialSignals(cut,{asOf:cut,paid:"10",invoiced:"100"}).overpaid,null);
  assert.equal(financialSignals(cut,{asOf:cut,initial:"100",additions:"25"}).amendmentBps,2500);
});
test("capturas reales aisladas y grafo no acepta aristas huérfanas",()=>{
  assert.equal(capturedInvestigation("secop_ii:CO1.PCCNTR.10236930")?.supplier.contracts,44);
  assert.equal(capturedInvestigation("secop_ii:CO1.PCCNTR.10236930","2026-12-11"),null);
  const n=makeNetwork("c","SECOP",cut,[{id:"c",kind:"contract",label:"c"},{id:"p",kind:"provider",label:"p"}],[{from:"c",to:"p",kind:"awarded",evidence:"SECOP"},{from:"c",to:"p",kind:"awarded",evidence:"SECOP"},{from:"c",to:"z",kind:"awarded",evidence:"SECOP"}],"muestra");
  assert.equal(n?.edges.length,1);assert.equal(n?.subcontracts,"not_observed");
});
