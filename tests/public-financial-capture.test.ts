import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import test from "node:test";
import {financialControls, publicFinancialCapture} from "../src/lib/public-financial-capture";
import raw from "../src/lib/public-financial-capture.json";
import croma from "../src/lib/public-investigation-capture.json";

test("Solo se conoce el alcance de los cinco expedientes consultados, no hay movimientos ni comprobantes",()=>{
  assert.equal(raw.pilot.length,5);
  assert.notEqual(raw.asOf,croma.asOf);
  assert.ok(Date.parse(raw.invoicesUpdatedAt)<=Date.parse(raw.asOf));
  assert.ok(Date.parse(raw.planUpdatedAt)<=Date.parse(raw.asOf));
  for(const row of raw.pilot) {
    assert.ok(croma.records.some(c=>c.id===row.contractId));
    assert.deepEqual(Object.keys(row).sort(),["contractId","invoiceRows","planRows"]);
    const result=publicFinancialCapture(row.contractId);
    assert.ok(result);
    assert.equal(result.scope,"pilot");
    assert.equal(result.status,"no-breakdown");
    assert.equal(result.invoiceRows+result.planRows,0);
    assert.deepEqual(result.observations,[]);
    assert.ok(!("paid" in result) && !("invoiced" in result));
  }
  assert.equal(publicFinancialCapture("secop_i:25-11-14535332-13647994"),null);
  assert.equal(publicFinancialCapture("secop_ii:CO1.PCCNTR.999"),null);
});

test("Dos contratos distintos con la misma secuencia: cuatro filas, dos referencias, ningún giro acreditado",()=>{
  assert.equal(financialControls.length,2);
  const seen = new Set<string>();
  for (const c of financialControls) {
    assert.equal(publicFinancialCapture(c.contractId),null);
    assert.equal(c.scope,"control");
    assert.equal(c.status,"reported");
    assert.equal(c.invoiceRows+c.planRows,2);
    assert.equal(c.observations.length,1);
    const [r]=c.observations;
    assert.equal(r.ref,"fin-"+createHash("sha256").update(c.contractId+":3").digest("hex").slice(0,24));
    seen.add(r.ref);
    assert.equal(r.invoiceTotal,r.planInvoiceTotal);
    assert.equal(r.confirmed,true);
    assert.equal(r.bankVerified,false);
    assert.equal(r.planStatus,"Pagado");
  }
  assert.equal(seen.size,2);
  assert.deepEqual(financialControls.map(c=>c.observations[0].invoiceTotal),["1845000.00","2500000.00"]);
});

test("Ni la captura ni los DTO contienen campos identificativos, notas, archivos ni identificadores de factura",()=>{
  assert.deepEqual(Object.keys(raw).sort(),["asOf","controls","invoicesUpdatedAt","pilot","planUpdatedAt","version"]);
  for(const row of raw.controls) assert.deepEqual(Object.keys(row).sort(),[
    "amountDue","confirmed","contractId","invoiceDate","invoiceNet","invoiceRows","invoiceStatus","invoiceTotal",
    "planAmountDue","planInvoiceTotal","planRows","planStatus","ref","reportedPaymentDate",
  ]);
  const output=JSON.stringify([raw,financialControls,raw.pilot.map(p=>publicFinancialCapture(p.contractId))]);
  assert.doesNotMatch(output,/cufe|cuenta|nit_|supervisor|radicad|usuario_pago|notas|numero_de_factura|documento|@/i);
});
