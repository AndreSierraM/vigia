import {test} from "node:test";
import assert from "node:assert/strict";
import {reconcileContract,sameFinanceCut,summarizeContractFinance,
  type FinanceCut,type FinanceInput,type FinanceEvent} from "../src/lib/contract-finance";
import {financialSignals} from "../src/lib/financial-signals";
import {evaluateRisk} from "../src/lib/risk";

const cut:FinanceCut = {source:"SECOP",platform:"secop_ii",contractId:"secop_ii:CO1.PCCNTR.12345",
  version:"lote-1",asOf:"2026-12-12T14:00:00Z"};
const closure = {cut,evidence:"balance",invoiceBasis:"gross" as const,noAdvances:true};
function event(id:string, kind:FinanceEvent["kind"], amount:string, parts?:Record<string,string>):FinanceEvent {
  const basis = ["invoice","credit","debit"].includes(kind) ? "gross" : ["approval","withholding"].includes(kind) ? "net" : "cash";
  return {id,kind,amount,basis,vatBasis:"included",currency:"COP",cut,evidence:"private-reference",partyKey:"private-UT",date:"2026-12-10",revision:1,
    allocations:parts && Object.entries(parts).map(([invoiceId,amount])=>({invoiceId,amount}))};
}
const invoices = [event("i1","invoice","60"),event("i2","invoice","40")];
const events = [...invoices,event("p1","payment","20",{i1:"20"}),event("p2","payment","40",{i1:"40"}),event("p3","payment","15",{i2:"15"})];
const reported = {contracted:"120",paid:"75",invoiced:"100"};
const reconcile = (extra:Partial<FinanceInput>={})=>reconcileContract({cut,events,reported,vatBasis:"included",verifiedPartyKey:"private-UT",closure,...extra})!;

test("El contrato 120 no se multiplica por aristas o reingestas: 100 facturado, 75 aplicado y 25 de saldo",()=>{
  const value = reconcile({events:[...events,...events].reverse()});
  assert.deepEqual(value,reconcile());
  assert.equal(value.status,"reconciled");
  assert.equal(value.reported.contracted,"120");
  assert.equal(value.invoicedGross,"100.00");
  assert.equal(value.paidApplied,"75.00");
  assert.equal(value.invoiceBalance,"25.00");
  assert.equal(value.movements?.length,5);
  assert.doesNotMatch(JSON.stringify(value),/private-reference|private-UT|"i1"|"p1"/);
});

test("Abono repartido, notas, reversos y retención no se suman al importe pagado",()=>{
  const payment = event("p","payment","80",{i1:"50",i2:"30"});
  const reversal = {...event("r","reversal","5",{i2:"5"}),reverses:"p"};
  const value = reconcile({events:[reversal,...invoices,payment,
    event("c","credit","5",{i2:"5"}),event("d","debit","2",{i2:"2"}),
    event("w","withholding","3",{i1:"3"}),event("a","approval","97",{i1:"60",i2:"37"})]});
  assert.equal(value.invoicedGross,"100.00");
  assert.equal(value.invoicedNet,"97.00");
  assert.equal(value.approved,"97.00");
  assert.equal(value.paidApplied,"75.00");
  assert.equal(value.withheld,"3.00");
  assert.equal(value.invoiceBalance,"19.00");
  assert.equal(value.movements?.find(e=>e.kind==="payment")?.allocations?.length,2);
  const excessive = {...event("r","reversal","31",{i2:"31"}),reverses:"p"};
  assert.equal(reconcile({events:[...invoices,payment,excessive]}).status,"conflict");
});

test("Anticipos y abonos parcialmente aplicados permanecen separados",()=>{
  const value = reconcile({closure:{...closure,noAdvances:false},
    events:[...invoices,event("P","payment","60",{i1:"50"}),event("A","advance","15")]});
  assert.equal(value.status,"partial");
  assert.equal(value.advances,"15.00");
  assert.equal(value.unallocated,"10.00");
  assert.equal(value.paidApplied,"50.00");
  assert.equal(value.invoiceBalance,null);
  assert.equal(value.reconciledWithoutAdvance,false);
  assert.equal(value.movements?.find(m=>m.kind==="payment")?.status,"partial");
});

test("No mezcla fuentes, versiones, contratos, horas ni contrapartes homónimas",()=>{
  for (const different of [{...cut,asOf:"2026-12-12T15:00:00Z"},{...cut,version:"lote-2"},
    {...cut,source:"Otra fuente"},{...cut,contractId:"secop_ii:CO1.PCCNTR.00001"},{...cut,version:null}]) {
    assert.equal(sameFinanceCut(cut,different),false);
    const value = reconcile({events:[...events,{...events[0],cut:different}]});
    assert.equal(value.status,"partial");
    assert.equal(value.invoiceBalance,null);
    assert.deepEqual(value.reported,reported);
  }
  assert.equal(reconcile({verifiedPartyKey:"otro"}).status,"partial");
  assert.equal(reconcile({verifiedPartyKey:null}).status,"partial");
  assert.equal(reconcile({closure:undefined}).invoiceBalance,null);
});

test("Actualizaciones válidas sustituyen el documento; conflictos y monedas incompatibles preservan el original",()=>{
  const updated = {...events[0],amount:"50",revision:0};
  assert.deepEqual(reconcile({events:[...events,updated]}),reconcile());
  for (const invalid of [{...updated,revision:1},{...updated,currency:"USD",revision:2},
    {...updated,basis:"cash" as const,revision:2},{...updated,amount:"1.002",revision:2},
    {...updated,date:"2026-12-13",revision:2},event("p4","payment","1",{i99:"1"})]) {
    const value = reconcile({events:[invalid,...events]});
    assert.equal(value.status,"conflict");
    assert.equal(value.invoiceBalance,null);
    assert.deepEqual(value.reported,reported);
  }
  assert.equal(reconcile({reported:{...reported,paid:"76"}}).status,"conflict");
});

test("Solo un cierre explícito de ambas bases hace verificable un periodo de 0/0",()=>{
  const totals = {...reported,paid:"0",invoiced:"0.00"};
  const aggregate = summarizeContractFinance(cut.contractId,{...totals,...cut})!;
  assert.equal(aggregate.status,"reported");
  assert.equal(aggregate.movements,undefined);
  assert.equal(aggregate.paidApplied,null);
  assert.equal(reconcile({events:[],reported:{...totals,paid:null},closure:undefined}).reported.paid,null);
  const verified = reconcile({events:[],reported:totals});
  assert.equal(verified.status,"reconciled");
  assert.equal(verified.invoiceBalance,"0.00");
  const coverage = [aggregate,verified].map(f=>evaluateRisk({asOf:cut.asOf,
    ...financialSignals(cut.asOf,{asOf:cut.asOf,...f.reported,reconciledWithoutAdvance:f.reconciledWithoutAdvance})}).evaluated);
  assert.deepEqual(coverage,[0,25]);
  assert.equal(financialSignals(cut.asOf,{asOf:cut.asOf,invoiced:"100",paid:"90"}).overpaid,null);
});

test("Conserva los centavos por encima de la precisión de Number",()=>{
  const value = reconcile({reported:{contracted:"9999999999999999.99",paid:"9999999999999999.98",invoiced:"9999999999999999.99"},
    events:[event("i","invoice","9999999999999999.99"),event("p","payment","9999999999999999.98",{i:"9999999999999999.98"})]});
  assert.equal(value.invoiceBalance,"0.01");
});

test("Sin soporte no infiere ni IVA ni valor vigente; bases distintas no generan saldo",()=>{
  const value = summarizeContractFinance(cut.contractId,{...reported,...cut})!;
  assert.equal(value.vatBasis,"unknown");
  assert.equal(value.awarded,null);
  assert.equal(value.current,null);
  assert.equal(reconcile({vatBasis:"unknown"}).status,"partial");
  const incompatible = reconcile({events:[{...events[0],vatBasis:"excluded"},...events.slice(1)]});
  assert.equal(incompatible.status,"conflict");
  assert.equal(incompatible.invoiceBalance,null);
});
