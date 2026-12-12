"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, CheckCircle2, CircleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { balances, committed, demoLedger, transition, type Command, type Ledger } from "@/lib/ledger";
import { quoteDemoWater } from "@/lib/pricing";
import { coordinate, type Activity } from "@/lib/coordination";
import { cop, number } from "@/lib/format";

const InvoiceLocal = dynamic(() => import("@/components/invoice-local").then(m => m.InvoiceLocal));
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
const whole = (value: string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : 0;
const pesos = (value: number) => value.toLocaleString("es-CO");
const labels: Record<string,string> = { alcaldia:"Alcaldía (prueba)", ong:"ONG (prueba)", agua:"Agua", albergues:"Albergues", salud:"Salud" };
const title = (id: string) => labels[id] ?? id;
const providerName = (id:string) => (({ "900000001":"Proveedor A · validado", "900000002":"Proveedor B · validado", "900000003":"Proveedor C · ingreso tardío", "900000004":"Proveedor D · sin validar" } as Record<string,string>)[id] ?? id);
type Proposal = { id:string; actor:string; bucket:string; provider:string; quantity:number; unitPrice:number };
const initial = {actor:"alcaldia", bucket:"agua", provider:"900000001", quantity:"120", price:"14000"};
const meta = (state:Ledger, reason:string, by="Gestor demo") => ({ emergency:state.emergency, at:new Date().toISOString(), reason, by });
const receivedTotal = (state:Ledger,id:string) => state.invoices.filter(i=>i.allocation===id && i.received).reduce((n,i)=>n+i.amount,0);

export function Preventive({context}:{context?:string}) {
  const [state,setState] = useState(demoLedger);
  const [form,setForm] = useState(initial);
  const [serial,setSerial] = useState(1);
  const [proposals,setProposals] = useState<Proposal[]>([]);
  const [selected,setSelected] = useState("");
  const [billNumber,setBillNumber] = useState("SIM-001");
  const [billAmount,setBillAmount] = useState("");
  const [receipt,setReceipt] = useState("");
  const [reviewReason,setReviewReason] = useState("");
  const [actorId,setActorId] = useState("ong");
  const [contribution,setContribution] = useState("75000000");
  const [contributionRef,setContributionRef] = useState("SIM-B");
  const [capBucket,setCapBucket] = useState("agua");
  const [capValue,setCapValue] = useState("40");
  const id = "COMPRA-"+serial;
  const quantity = whole(form.quantity), unitPrice = whole(form.price);
  const amount = quantity*unitPrice;
  const valid = quantity>0 && unitPrice>0 && Number.isSafeInteger(amount);
  const quote = form.bucket==="agua" && valid ? quoteDemoWater(quantity,unitPrice) : null;
  const price = quote?.status==="within" ? "ok" : quote?.status==="review" ? "review" : "insufficient";
  const funds = balances(state), fund = funds.find(b=>b.id===form.bucket);
  const actor = state.actors.find(a=>a.id===form.actor);
  const actorRemaining = (actor?.amount??0)-state.allocations.filter(a=>a.actor===form.actor).reduce((n,a)=>n+a.amount,0);
  const provider = state.suppliers.find(p=>p.id===form.provider);
  const providerRemaining = (provider?.limit??0)-state.allocations.filter(a=>a.provider===form.provider).reduce((n,a)=>n+a.amount,0);
  const blockers = [
    !valid && "Introduce cantidad y precio enteros positivos.",
    !provider?.verified && "Proveedor sin validación de prueba.",
    valid && amount>(fund?.available??0) && "La compra supera el saldo del rubro.",
    !!fund?.excess && "Rubro congelado por reducción de cupo.",
    valid && amount>actorRemaining && "El actor no tiene recursos suficientes.",
    valid && amount>providerRemaining && "Supera el límite del proveedor.",
  ].filter(Boolean);
  const pending = state.pending.find(p=>p.id===id);
  const allocation = state.allocations.find(a=>a.id===selected);
  const allocationInvoices = state.invoices.filter(i=>i.allocation===selected);
  const remaining = allocation ? allocation.amount-allocationInvoices.reduce((n,i)=>n+i.amount,0) : 0;
  const last = state.audit.at(-1);
  const activity = (p:Proposal,status:Activity["status"]):Activity => ({
    eventId:state.emergency,actorId:p.actor,activityId:p.id,needId:"agua",executionCode:"27001",
    start:"2026-12-01",end:"2026-12-31",status,quantity:p.quantity,unit:"caja",source:"Caso sintético · "+p.id,
  });
  const candidate = activity({id,actor:form.actor,provider:form.provider,bucket:form.bucket,quantity,unitPrice},"committed");
  const priorActivities = proposals.filter(p=>p.bucket==="agua" && p.id!==id && state.allocations.some(a=>a.id===p.id)).map(p=>
    activity(p,receivedTotal(state,p.id)>=p.quantity*p.unitPrice?"delivered":"committed"));
  const coordination = form.bucket==="agua" && valid ? coordinate(candidate,[
    {...candidate,actorId:"ong",activityId:"BASE-ENTREGA",status:"delivered",quantity:80,source:"Recibido sintético inicial"},
    ...priorActivities
  ],"complete",{required:180,source:"Necesidad sintética: 180 cajas de 12 × 500 ml"}) : null;
  const uncommitted = Math.max(0,180-80-priorActivities.reduce((n,p)=>n+(p.quantity??0),0));
  function patch(key:keyof typeof initial,value:string){setForm(f=>({...f,[key]:value}));}
  function apply(command:Command){const next=transition(state,command);setState(next);return next;}
  function openAllocation(allocationId:string,next:Ledger){
    setSelected(allocationId);const a=next.allocations.find(r=>r.id===allocationId);
    setBillAmount(String((a?.amount??0)-next.invoices.filter(i=>i.allocation===allocationId).reduce((n,i)=>n+i.amount,0)));
    setBillNumber("SIM-"+String(next.invoices.length+1).padStart(3,"0"));setReceipt("");
  }
  function reserve(){
    if(!valid || pending)return;
    const proposal={id,actor:form.actor,bucket:form.bucket,provider:form.provider,quantity,unitPrice};
    const next=apply({...meta(state,"Reserva de compra registrada"),action:"reserve",purchase:{id,actor:form.actor,bucket:form.bucket,provider:form.provider,amount,price}});
    if(next.allocations.some(a=>a.id===id)||next.pending.some(p=>p.id===id)){
      setProposals(rows=>[...rows.filter(p=>p.id!==id),proposal]);
    }
    if(next.allocations.some(a=>a.id===id)){openAllocation(id,next);setSerial(s=>s+1);}
  }
  function resolve(){
    if(!pending||!reviewReason.trim())return;
    const next=apply({...meta(state,reviewReason,"Revisor demo"),action:"resolve",id});
    if(next.allocations.some(a=>a.id===id)){openAllocation(id,next);setSerial(s=>s+1);setReviewReason("");}
  }
  function registerBill(){
    if(!allocation)return;
    const normalized=billNumber.trim().toUpperCase();
    const next=apply({...meta(state,"Factura introducida en simulación; DIAN simulada"),action:"invoice",invoice:{
      allocation:allocation.id,provider:allocation.provider,number:normalized,cufe:"SIM-"+allocation.provider+"-"+normalized,
      amount:whole(billAmount),verified:true,
    }});
    if(next.audit.at(-1)?.ok){setBillAmount(String(allocation.amount-next.invoices.filter(i=>i.allocation===selected).reduce((n,i)=>n+i.amount,0)));setBillNumber("SIM-"+String(next.invoices.length+1).padStart(3,"0"));}
  }
  function download(){
    const payload={version:"vigia.sim.v2",simulated:true,scope:"Simulación local; no es certificación ni orden de giro.",emergency:state.emergency,
      committed:committed(state),balances:funds,proposals:proposals.map(({id,actor,bucket,quantity,unitPrice})=>({id,actor,bucket,quantity,unitPrice})),allocations:state.allocations.map(({id,actor,bucket,amount})=>({id,actor,bucket,amount})),
      invoices:state.invoices.map(({allocation,amount,received,authorized})=>({allocation,amount,received,authorized})),
      audit:state.audit.map(({action,at,ok,before,after,by,reason})=>({action,at,ok,before,after,by,reason}))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="vigia-simulacion.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <Dialog>
    <DialogTrigger render={<Button size="lg" className="h-11 px-4"/>}>Verificar compra <ArrowUpRight aria-hidden/></DialogTrigger>
    <DialogContent showCloseButton={false} className="block max-h-[92dvh] max-w-full overflow-y-auto overscroll-contain p-4 max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-[min(94vw,1080px)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div><p className="eyebrow">Control previo · entorno de prueba</p><DialogTitle className="mt-1 text-2xl font-semibold tracking-tight">¿Podemos comprometer esta compra?</DialogTitle></div>
        <DialogClose render={<Button variant="ghost" size="icon-lg"/>}><X aria-hidden/><span className="sr-only">Cerrar</span></DialogClose>
      </div>
      <DialogDescription className="mt-2 mb-5 text-sm">Edita una propuesta, consulta sus límites y registra la reserva, factura y recibido. Los recursos, referencias y actores de este ejercicio son sintéticos; no autoriza pagos reales ni consulta DIAN/RUES. No introduzcas datos privados. La sesión se conserva mientras esta página permanezca abierta.
      {context && <span className="block mt-1">Expediente público de contexto: {context}. No es la compra sintética ni valida su proveedor.</span>}</DialogDescription>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="space-y-4 min-w-0">
          <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">1. Propuesta de compra</h3><span className="text-xs text-muted-foreground">Quibdó · {id}</span></div>
          <fieldset disabled={!!pending} className="grid gap-3 sm:grid-cols-2 disabled:opacity-70">
            <label className="grid gap-1.5 text-sm">Actor aportante<select className={selectClass} value={form.actor} onChange={e=>patch("actor",e.target.value)}>{state.actors.map(a=><option key={a.id} value={a.id}>{title(a.id)}</option>)}</select></label>
            <label className="grid gap-1.5 text-sm">Rubro<select className={selectClass} value={form.bucket} onChange={e=>patch("bucket",e.target.value)}>{state.buckets.map(b=><option key={b.id} value={b.id}>{title(b.id)}</option>)}</select></label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">Proveedor de prueba<select className={selectClass} value={form.provider} onChange={e=>patch("provider",e.target.value)}>{state.suppliers.map(p=><option key={p.id} value={p.id}>{providerName(p.id)} · límite {cop(p.limit)}</option>)}</select></label>
            <label className="grid gap-1.5 text-sm">Cantidad ({form.bucket==="agua"?"cajas de 12 × 500 ml":"unidades de prueba"})<Input className="h-10" inputMode="numeric" value={form.quantity} onChange={e=>patch("quantity",e.target.value)} /></label>
            <label className="grid gap-1.5 text-sm">Precio por unidad (COP)<Input className="h-10" inputMode="numeric" value={form.price} onChange={e=>patch("price",e.target.value)} /></label>
          </fieldset>
          <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Valor solicitado · COP</p><p className="text-3xl font-semibold tabular-nums">{valid?pesos(amount):"—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{valid?quantity+" × "+pesos(unitPrice):"Revisa cantidad y precio."}</p>
          </div>
          {coordination && <div className="rounded-xl border p-4 text-sm">
            <h4 className="font-semibold">Coordinación de agua · referencias de prueba</h4>
            <div className="my-3 flex h-3 overflow-hidden rounded-full bg-muted" aria-label="Cobertura de la necesidad de prueba"><div className="bg-primary" style={{width:(Math.min(180,coordination.delivered??0)/180*100)+"%"}}/><div className="bg-ring" style={{width:(Math.min(Math.max(0,180-(coordination.delivered??0)),Math.max(0,180-uncommitted-(coordination.delivered??0)))/180*100)+"%"}}/></div>
            <p>{coordination.delivered??"Sin dato"} entregadas · {uncommitted} cajas sin compromiso de 180 requeridas.</p>
            {quantity>uncommitted && <div className="mt-2 text-signal"><p>La propuesta supera en {quantity-uncommitted} cajas la necesidad sin comprometer. Revisa la coordinación; no prueba una duplicidad.</p>{!pending && uncommitted>0 && <Button className="mt-2" variant="outline" type="button" onClick={()=>patch("quantity",String(uncommitted))}>Ajustar a {uncommitted} cajas</Button>}</div>}
          </div>}
          <div className="rounded-xl border p-4 text-sm">
            <h4 className="font-semibold">Comparación de precio</h4>
            {quote?.medianCents!=null ? <><div className="my-2 grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">Cotización</p><strong>{pesos(unitPrice)} COP</strong></div><div><p className="text-xs text-muted-foreground">Mediana de {quote.n} referencias sintéticas</p><strong>{pesos(quote.medianCents/100)} COP</strong></div></div><p className={price==="review"?"text-signal":"text-primary"}>{((quote.deviationBps??0)/100).toFixed(1)}% frente a mediana · {quote.reason}</p>{!pending && price==="review" && <Button className="mt-2" type="button" variant="outline" onClick={()=>patch("price",String(quote.medianCents!/100))}>Usar precio de referencia de prueba</Button>}</> : <p className="mt-2 text-signal">Sin comparables suficientes para esta propuesta. Se exige revisión antes de reservar.</p>}
            <p className="mt-2 text-xs text-muted-foreground">No es un precio observado en SECOP ni una cotización de mercado real.</p>
          </div>
          {!pending ? <Button className="h-11 w-full" type="button" onClick={reserve} disabled={!valid}>Evaluar y reservar</Button> : <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-medium text-signal">Pendiente de revisión de precio · {cop(pending.amount)}</p><label className="grid gap-1 text-sm">Justificación del revisor de prueba<Input value={reviewReason} onChange={e=>setReviewReason(e.target.value)} placeholder="Motivo de la excepción"/></label><Button type="button" onClick={resolve} disabled={!reviewReason.trim()}>Resolver revisión y reservar</Button><Button type="button" variant="outline" onClick={()=>{const next=apply({...meta(state,"Propuesta descartada por el operador de prueba"),action:"cancel-review",id});if(next.audit.at(-1)?.ok){setProposals(rows=>rows.filter(p=>p.id!==id));setSerial(s=>s+1);setReviewReason("");}}}>Descartar propuesta</Button></div>}
        </section>
        <aside className="space-y-4 min-w-0">
          <div className="rounded-xl border bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Compromisos respaldados · COP</p><p className="text-2xl font-semibold">{cop(committed(state))}</p>
            <div className="my-3 space-y-3">{funds.map(b=><div key={b.id}><div className="flex justify-between gap-2 text-sm"><span>{title(b.id)} · {state.buckets.find(x=>x.id===b.id)!.bps/100}%</span><strong>{cop(b.available)} libre</strong></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className={b.excess?"h-full bg-destructive":"h-full bg-primary"} style={{width:(b.limit?Math.min(100,b.allocated/b.limit*100):b.allocated?100:0)+"%"}}/></div><p className="mt-1 text-xs text-muted-foreground">{cop(b.allocated)} reservado / {cop(b.limit)} tope</p>{b.excess>0&&<p className="text-sm text-destructive">Rubro congelado · exceso {cop(b.excess)}</p>}</div>)}</div>
            <details className="border-t pt-3"><summary className="cursor-pointer text-sm font-medium">Gestionar aportes y topes</summary><div className="mt-3 space-y-2">
              {state.actors.map(a=><p key={a.id} className="flex justify-between text-sm"><span>{title(a.id)}</span><strong>{cop(a.amount)}</strong></p>)}
              <label className="grid gap-1 text-sm">Actor<select className={selectClass} value={actorId} onChange={e=>{setActorId(e.target.value);const a=state.actors.find(a=>a.id===e.target.value);setContribution(String(a?.amount??0));setContributionRef(a?.evidence??"");}}>{state.actors.map(a=><option key={a.id} value={a.id}>{title(a.id)}</option>)}{!state.actors.some(a=>a.id==="nuevo-privado")&&<option value="nuevo-privado">Nuevo aportante privado (prueba)</option>}</select></label>
              <label className="grid gap-1 text-sm">Nuevo total del aporte (COP)<Input value={contribution} onChange={e=>setContribution(e.target.value)} inputMode="numeric"/></label>
              <label className="grid gap-1 text-sm">Referencia de respaldo sintético<Input value={contributionRef} onChange={e=>setContributionRef(e.target.value)}/></label>
              <Button variant="outline" type="button" disabled={!/^\d+$/.test(contribution)||!Number.isSafeInteger(Number(contribution))||!contributionRef.trim()} onClick={()=>apply({...meta(state,"Aporte de prueba actualizado"),action:"commit",actor:{id:actorId,amount:whole(contribution),evidence:contributionRef}})}>Actualizar aporte</Button>
              <label className="grid gap-1 text-sm">Rubro<select className={selectClass} value={capBucket} onChange={e=>{setCapBucket(e.target.value);setCapValue(String((state.buckets.find(b=>b.id===e.target.value)?.bps??0)/100));}}>{state.buckets.map(b=><option key={b.id} value={b.id}>{title(b.id)}</option>)}</select></label>
              <label className="grid gap-1 text-sm">Tope (% entero)<Input value={capValue} inputMode="numeric" onChange={e=>setCapValue(e.target.value)}/></label>
              <Button variant="outline" type="button" disabled={!/^\d+$/.test(capValue)||whole(capValue)>100} onClick={()=>apply({...meta(state,"Tope de prueba actualizado"),action:"cap",bucket:capBucket,bps:whole(capValue)*100})}>Actualizar tope</Button>
            </div></details>
          </div>
          <div className="rounded-xl border p-4 text-sm" aria-live="polite">
            <h3 className="font-semibold">Resultado preventivo</h3>
            <p className="mt-2 text-muted-foreground">Disponible por actor: {cop(Math.max(0,actorRemaining))} · proveedor: {cop(Math.max(0,providerRemaining))}</p>
            {blockers.length ? <div className="mt-3 space-y-1 text-destructive">{blockers.map(b=><p key={String(b)}><CircleAlert className="inline size-4 mr-1"/>{b}</p>)}</div> : <p className="mt-3 text-primary"><CheckCircle2 className="inline size-4 mr-1"/>Cupo y proveedor de prueba compatibles.</p>}
            {price!=="ok" && <p className="mt-2 text-signal">Precio pendiente de revisión.</p>}
            {last&&<p className={"mt-3 border-t pt-3 font-medium "+(last.ok?"text-primary":"text-destructive")}>{last.ok?"Registrado: ":"Bloqueado: "}{last.reason}</p>}
          </div>
          <section className="rounded-xl border p-4">
            <h3 className="font-semibold">2. Reservas, facturas y recibido</h3>
            {state.allocations.length===0 ? <p className="mt-2 text-sm text-muted-foreground">Cuando registres una reserva, podrás conciliar una factura contra ella.</p> : <div className="mt-3 space-y-3">
              <label className="grid gap-1 text-sm">Reserva<select className={selectClass} value={selected} onChange={e=>openAllocation(e.target.value,state)}>{state.allocations.map(a=><option key={a.id} value={a.id}>{a.id} · {title(a.bucket)} · {cop(a.amount)}</option>)}</select></label>
              {allocation && <><p className="text-sm">Saldo por facturar: <strong>{cop(remaining)}</strong></p>
                <label className="grid gap-1 text-sm">Número de factura sintética<Input value={billNumber} onChange={e=>setBillNumber(e.target.value)}/></label>
                <label className="grid gap-1 text-sm">Importe facturado (COP)<Input value={billAmount} inputMode="numeric" onChange={e=>setBillAmount(e.target.value)}/></label>
                <Button type="button" onClick={registerBill} disabled={!billNumber.trim()||whole(billAmount)<=0}>Registrar factura</Button>
                <InvoiceLocal key={selected} state={state} onChange={next=>{setState(next);setBillAmount(String(allocation.amount-next.invoices.filter(i=>i.allocation===selected).reduce((n,i)=>n+i.amount,0)));}} allocationId={selected}/>
                {allocationInvoices.map(i=><div key={i.cufe} className="rounded-lg border p-3 text-sm">
                  <p className="font-medium">{i.number} · {cop(i.amount)}</p><p className="text-muted-foreground">{i.authorized?"Autorizada en simulación":i.received?"Recibido registrado":"Falta recibido"}</p>
                  {!i.received&&<><label className="mt-2 grid gap-1">Referencia de recibido sintético<Input value={receipt} onChange={e=>setReceipt(e.target.value)}/></label><Button className="mt-2" type="button" variant="outline" disabled={!receipt.trim()} onClick={()=>{apply({...meta(state,"Recibido de prueba: "+receipt),action:"receipt",cufe:i.cufe});setReceipt("");}}>Confirmar recibido</Button></>}
                  {i.received&&!i.authorized&&<Button className="mt-2" type="button" onClick={()=>apply({...meta(state,"Autorización simulada, sin giro"),action:"authorize",cufe:i.cufe})}>Autorizar en simulación</Button>}
                  <Button className="mt-2 ml-1" type="button" variant="ghost" onClick={()=>apply({...meta(state,"Comprobación de factura repetida"),action:"invoice",invoice:{allocation:i.allocation,provider:i.provider,number:i.number,cufe:i.cufe,amount:i.amount,verified:i.verified}})}>Comprobar duplicado</Button>
                </div>)}
              </>}
            </div>}
          </section>
        </aside>
      </div>
      <details className="mt-5 border-t pt-3 text-sm"><summary className="cursor-pointer font-medium">Historial de decisiones ({state.audit.length})</summary><ol className="mt-2 divide-y">{state.audit.map((a,i)=><li key={i} className="py-2">{a.at.slice(11,19)} UTC · {a.by} · {a.ok?"Aceptado":"No aplicado"}: {a.reason}</li>)}</ol></details>
      <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!state.audit.length} onClick={download}>Exportar expediente de prueba</Button><Button type="button" variant="ghost" onClick={()=>{setState(demoLedger());setForm(initial);setSerial(1);setProposals([]);setSelected("");setReviewReason("");setReceipt("");setActorId("ong");setContribution("75000000");setContributionRef("SIM-B");setCapBucket("agua");setCapValue("40");}}>Reiniciar sesión</Button></div>
    </DialogContent>
  </Dialog>;
}
