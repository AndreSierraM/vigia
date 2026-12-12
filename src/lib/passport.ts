import { coordinateWith, demoActivities, reviewProposal } from "./coordination-core";
import { quoteDemoWater, compareUnitPrices, type UnitPrice } from "./pricing";
import { balances, committed, DEMO_CUFE, transition, type Ledger } from "./ledger";
import type { Activity } from "./coordination";

// Fixtures only: never infer price per unit from a SECOP contract total.
export function coverage(s: Ledger, activity: Activity) {
  if (activity.unit !== "caja") return reviewProposal(s,activity);
  const prior = {...activity, actorId:"ong", activityId:"BASE-ENTREGA", status:"delivered" as const,
    quantity:80, source:"Recibido sintético inicial"};
  return coordinateWith(code=>code==="27001",activity,[prior,...demoActivities(s)],"complete",
    {required:180,source:"Necesidad sintética: 180 cajas de 12 × 500 ml"});
}

export function quote(activity: Activity, high: boolean, override?: number) {
  const quantity = activity.quantity ?? 0;
  if (activity.unit === "caja") {
    const price = override ?? 14000;
    return {name:"Agua de 12 × 500 ml",quantity,price,amount:price*quantity,result:quoteDemoWater(quantity,price)};
  }
  const item = activity.needId === "agua" ? { price: 2000, name: "Agua potable", code:"50202301" } :
    activity.needId === "salud" ? { price:40000, name:"Kit de primeros auxilios", code:"42172001" } :
    { price:30000, name:"Kit de abrigo", code:"52121508" };
  const price = override ?? (high ? item.price * 1.25 : item.price);
  const target: UnitPrice = { source:"synthetic", id:"SIM-A1", evidence:"Cotización simulada", date:activity.start,
    unit:activity.unit, specification:item.name, territory:activity.executionCode ?? "", unspsc:item.code,
    quantity, currency:"COP", unitCents:price*100, vatBps:0, includesTransport:true, includesVat:true };
  const references = [95,100,105].map((factor,i)=>({...target,quantity:activity.needId==="agua"?24000:100,unitCents:item.price*factor,
    id:"SIM-REF-"+i,evidence:"Comparable de prueba "+(i+1)}));
  const result = compareUnitPrices(target,references);
  return { name:item.name, quantity, price, amount:quantity*price, result };
}

export function propose(s: Ledger, activity: Activity, provider: string, high: boolean, id="A1", unitPrice?:number) {
  const {amount,result}=quote(activity,high,unitPrice);
  return transition(s, { emergency:s.emergency, by:"Compras demo", at:new Date().toISOString(),
    action:"reserve", reason:"Reserva registrada · "+activity.needId+" · "+activity.quantity+" "+activity.unit,
    purchase:{id,actor:activity.actorId, bucket:activity.needId, provider, amount,
      activity:{...activity,activityId:id},price:result.status==="within"?"ok":result.status} });
}

export function registerInvoice(s: Ledger) {
  const row = s.allocations.find(a=>a.id==="A1");
  const existing = s.invoices.find(i=>i.allocation==="A1");
  return transition(s, {emergency:s.emergency, by:"Compras demo", at:new Date().toISOString(),
    action:"invoice", reason:"Factura registrada · DIAN simulada",
    invoice:existing ?? {amount:row?.amount ?? 0,provider:row?.provider ?? "", allocation:"A1",
      cufe:DEMO_CUFE, number:"SIM-001", verified:true} });
}

export function publicHistory(s: Ledger) {
  const rows = balances(s);
  const ref = (id:string)=>"R"+(s.allocations.findIndex(a=>a.id===id)+1);
  return { version:"vigia.sim.v2", emergency:s.emergency, simulated:true, rules:"preventive.v1",
    scope:"Simulación local. No es un certificado, consulta DIAN/RUES u orden de pago.",
    state:rows.some(r=>r.excess)?"frozen":s.pending.length?"review":!s.allocations.length?"draft":
      s.allocations.every(r=>s.invoices.filter(b=>b.allocation===r.id && b.authorized)
        .reduce((v,b)=>v+b.amount,0)===r.amount)?"authorized-simulation":
      s.invoices.length?"in-progress":"reserved",
    committed:committed(s), balances:rows,
    allocations:s.allocations.map(({id,actor,amount,bucket,activity})=>({ref:ref(id),actor,bucket,amount,
      ...(activity && {quantity:activity.quantity,unit:activity.unit,
        unitPrice:activity.quantity?amount/activity.quantity:null,executionCode:activity.executionCode,
        start:activity.start,end:activity.end})})),
    invoices:s.invoices.map(({allocation,amount,received,authorized})=>({ref:ref(allocation),amount,received,authorized})),
    audit:s.audit.map(({action,at,ok,reason,before,after,by})=>({action,at,ok,
      reason:ok && action==="resolve"?"Excepción justificada en la sesión":ok && action==="receipt"?"Recibido registrado":reason,
      before,after,by})),
  };
}
