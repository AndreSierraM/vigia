import assert from "node:assert/strict";
import {test} from "node:test";
import {quoteDemoWater} from "../src/lib/pricing";
import {demoLedger,transition,postInvoice} from "../src/lib/ledger";

const meta={emergency:"SIM-CHOCO",at:"2026-12-12T12:00:00Z",by:"Gestor demo",reason:"Fixture"};
test("precio introducido activa revisión y el ajuste usa los comparables",()=>{
  assert.equal(quoteDemoWater(120,14000).status,"review");
  assert.equal(quoteDemoWater(100,10000).status,"within");
  assert.equal(quoteDemoWater(300,10000).status,"insufficient");
});
test("reserva editable y conciliación contra su propio identificador",()=>{
  const s=transition(demoLedger(),{...meta,action:"reserve",purchase:{id:"COMPRA-7",actor:"ong",provider:"900000002",bucket:"agua",amount:1000000,price:"ok"}});
  assert.equal(s.allocations[0].id,"COMPRA-7");
  const bill={cufe:"a1".repeat(48),number:"SIM-7",provider:"900000002",date:"2026-12-12",currency:"COP" as const,lines:[],taxes:0,total:1000000,bucket:"agua",receipt:null};
  const posted=postInvoice(s,bill,meta.at,"COMPRA-7");
  assert.equal(posted.invoices[0].allocation,"COMPRA-7");
  assert.equal(postInvoice(posted,bill,meta.at,"COMPRA-7").invoices.length,1);
  assert.equal(postInvoice(s,{...bill,bucket:"salud"},meta.at,"COMPRA-7").invoices.length,0);
});
