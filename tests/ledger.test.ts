import assert from "node:assert/strict";
import { test } from "node:test";
import { balances, committed, demoLedger, demoStep, transition, type Command, type DemoStep } from "../src/lib/ledger";

const run = (...steps: DemoStep[]) => steps.reduce((s, step) => demoStep(s, step), demoLedger());
const meta = { by: "Operador demo", at: "2026-12-12T17:00:00Z", reason: "Prueba", emergency: "SIM-CHOCO" };
const invoice = (amount: number, number: string, cufe: string): Command =>
  ({ ...meta, action: "invoice", invoice: { allocation: "A1", amount, number, cufe, provider: "900000001", verified: true } });

test("cupo real, rechazo, aporte, reserva, reducción y recuperación", () => {
  const start = run("reserve");
  assert.equal(committed(start),150000000);
  assert.deepEqual(balances(start).map(b => b.limit),[60000000,52500000,37500000]);
  const denied = demoStep(start,"over");
  assert.equal(denied.audit.at(-1)?.ok,false);
  assert.deepEqual(start.allocations,denied.allocations);
  const next = run("reserve","extra","over","reduce");
  assert.equal(next.allocations.length,2);
  assert.equal(balances(next)[0].excess,3000000);
  const stopped = run("reserve","extra","over","invoice","receipt","reduce","authorize");
  assert.equal(stopped.invoices[0].authorized,false);
  assert.equal(demoStep(demoStep(stopped,"restore"),"authorize").invoices[0].authorized,true);
});
test("proveedor tardío, desconocido o sin validar y saldo propio del actor", () => {
  for(const step of ["late","unverified"] as const) assert.equal(run(step).allocations.length,0);
  const p = { id:"x",amount:50000001,provider:"900000001",actor:"ong",bucket:"agua",price:"ok" as const };
  const denied = transition(demoLedger(),{...meta,action:"reserve",purchase:p});
  assert.match(denied.audit.at(-1)!.reason,/actor/);
  assert.equal(transition(demoLedger(),{...meta, action:"reserve",purchase:{...p,amount:50000000}}).allocations.length,1);
});
test("no duplicar reserva, ni permitir cambiarla o saltar la revisión de precio", () => {
  const s=run("reserve","reserve"); assert.equal(s.allocations.length,1);
  const pending=run("review"); assert.equal(pending.allocations.length,0);
  assert.equal(transition(pending,{...meta,action:"resolve",id:"REV"}).allocations.length,0);
  const change = transition(pending,{...meta,action:"reserve",purchase:{...pending.pending[0],price:"ok"}});
  assert.equal(change.allocations.length,0);
  const reviewed=demoStep(pending,"resolve");
  assert.equal(reviewed.allocations.length,1); assert.equal(reviewed.pending.length,0);
  assert.equal(reviewed.audit.at(-1)?.by,"Revisor demo");
});
test("topes >100%, aportes sin respaldo, monto inseguro, otra emergencia y rechazo con historial", () => {
  const s = demoLedger();
  for(const command of [
    {...meta,action:"cap",bucket:"agua",bps:4001},
    {...meta,action:"commit",actor:{id:"tercero",amount:1,evidence:" "}},
    {...meta,action:"commit",actor:{id:"tercero",amount:1,evidence:"SIM-A"}},
    {...meta,action:"commit",actor:{id:"tercero",amount:Number.MAX_SAFE_INTEGER,evidence:"SIM-C"}},
    {...meta,action:"cap",bucket:"agua",bps:3000,emergency:"otra"},
  ] as const) {
    const next = transition(s,command);
    assert.equal(next.audit[0].ok,false);assert.deepEqual({...next,audit:[]},s);
  }
});
test("clave dual de duplicado y facturación acumulativa en frontera exacta",()=>{
  const s = transition(run("reserve"),invoice(20000000,"f-12","abc-123"));
  for(const bill of [invoice(1,"f13","ABC123"),invoice(1,"F12","diferente"),invoice(28000001,"F13","nuevo")]) {
    const result=transition(s,bill);
    assert.equal(result.audit.at(-1)?.ok,false);assert.deepEqual(result.invoices,s.invoices);
  }
  assert.equal(transition(s,invoice(28000000,"F13","nuevo")).invoices.length,2);
});
test("recibido vinculado, autorización única y duplicado sin movimiento financiero",()=>{
  const blocked=run("reserve","invoice","duplicate","authorize");
  assert.equal(blocked.invoices.length,1);assert.equal(blocked.invoices[0].authorized,false);
  const valid=demoStep(demoStep(blocked,"receipt"),"authorize");
  assert.equal(valid.invoices[0].authorized,true);
  const replay=demoStep(valid,"authorize");
  assert.equal(replay.audit.at(-1)?.ok,false);assert.deepEqual(replay.invoices,valid.invoices);
  assert.equal(balances(valid)[0].available,12000000);
});

test("sin evidencia no se reserva y repetir duplicado antes de facturar no crea una factura",()=>{
  const s=run("reserve","duplicate");
  assert.equal(s.invoices.length,0);
  const held=transition(s,{...meta,action:"reserve",purchase:{id:"otra",amount:1,provider:"900000002",actor:"ong",bucket:"salud",price:"insufficient"}});
  assert.equal(held.pending.length,1);
  assert.equal(held.allocations.length,1);
  const missing=transition(held,{...meta,action:"resolve",by:"Revisor demo",id:"otra"});
  assert.deepEqual(missing.allocations,held.allocations);
  assert.match(missing.audit.at(-1)!.reason,/Faltan comparables/);
});
