import test from "node:test";
import assert from "node:assert/strict";
import { actorBalances, actorLabel, demoActivities, demoCoordination, demoProposal, reviewProposal } from "../src/lib/coordination-core";
import { balances, committed, demoLedger, demoStep, transition } from "../src/lib/ledger";
import { propose, registerInvoice } from "../src/lib/passport";

const meta = {emergency:"SIM-CHOCO", at:"2026-12-12T12:00:00Z", by:"Gestor demo", reason:"Acta simulada"};

test("Una inscripción respaldada cambia el cupo, no equivale a una entrega física", () => {
  const ledger = demoLedger();
  const actor = {id:"sim-3", type:"Privado" as const, role:"Aportante" as const, amount:25000000, evidence:"SIM-ACTA-3"};
  const next = transition(ledger,{...meta,action:"commit",actor});
  assert.equal(actorLabel(actor),"Privado 3");
  assert.equal(committed(next),175000000);
  assert.equal(balances(next)[0].limit,70000000);
  assert.equal(actorBalances(next).length,3);
  assert.equal(demoCoordination(next).gap,24000);
  assert.equal(demoActivities(next).some(a => a.actorId === actor.id),false);
  const copy = transition(next,{...meta,action:"commit",actor:{...actor,id:"sim-4"}});
  assert.equal(committed(copy),175000000);
});

test("4W y pasaporte concilian sin duplicar compromisos, factura ni recibido al autorizar", () => {
  const ledger = demoLedger();
  const draft = demoProposal(ledger);
  const first = reviewProposal(ledger,draft);
  assert.equal(first.alert,"possible_overlap");
  assert.equal(first.alternative,24000);
  const revised = {...draft,quantity:first.alternative};
  assert.equal(reviewProposal(ledger,revised).alert,"complementary");
  assert.equal(reviewProposal(ledger,revised).alternative,null);
  const reserved = propose(ledger,revised,"900000001",false);
  assert.equal(demoCoordination(reserved).gap,24000);
  assert.equal(demoCoordination(reserved).alternative,0);
  assert.equal(actorBalances(reserved)[0].reserved,48000000);
  const billed = registerInvoice(reserved);
  assert.equal(demoActivities(billed).at(-1)?.status,"active");
  assert.equal(demoCoordination(billed).delivered,56000);
  const received = demoStep(billed,"receipt");
  assert.equal(demoCoordination(received).gap,0);
  const authorized = demoStep(received,"authorize");
  assert.equal(demoCoordination(authorized).delivered,80000);
  const replay = demoStep(authorized,"receipt");
  assert.equal(demoCoordination(replay).delivered,80000);
  const row = actorBalances(replay)[0];
  assert.equal(row.invoiced,48000000);
  assert.equal(row.authorized,row.invoiced);
  assert.equal(row.available,52000000);
});

test("Sin meta, fuera del período o con una reserva sin ubicación no se recomienda cantidad", () => {
  const ledger = demoLedger();
  const health = demoProposal(ledger,"ong","salud");
  assert.equal(health.unit,"kits");
  assert.equal(reviewProposal(ledger,health).alternative,null);
  const november = {...demoProposal(ledger),start:"2026-11-01",end:"2026-11-30"};
  assert.equal(reviewProposal(ledger,november).alternative,null);
  assert.equal(demoCoordination(propose(ledger,november,"900000001",false)).gap,24000);
  const absent = transition(ledger,{...meta,action:"reserve",purchase:{id:"partial",amount:2000,
    actor:"alcaldia",provider:"900000001",bucket:"agua",price:"ok"}});
  assert.equal(demoCoordination(absent).gap,null);
  assert.equal(demoCoordination(absent).alternative,null);
});
