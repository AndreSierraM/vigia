"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actorLabel } from "@/lib/coordination-core";
import { transition, type Ledger, type Command } from "@/lib/ledger";
import { cop } from "@/lib/format";

const InvoiceLocal = dynamic(() => import("./invoice-local").then(m => m.InvoiceLocal));
const selectClass = "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm";
export const whole = (value:string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : 0;
const meta = (state:Ledger, reason:string, by="Gestor demo") => ({ emergency:state.emergency, at:new Date().toISOString(), reason, by });
type Props = {state:Ledger; setState:(s:Ledger)=>void};

export function Limits({state,setState}:Props) {
  const title = (id:string)=>{const a=state.actors.find(a=>a.id===id);return a?actorLabel(a):id;};
  const apply = (command:Command)=>setState(transition(state,command));
  const [actorId,setActorId] = useState("ong");
  const [contribution,setContribution] = useState(String(state.actors.find(a=>a.id==="ong")?.amount ?? 0));
  const [contributionRef,setContributionRef] = useState(state.actors.find(a=>a.id==="ong")?.evidence ?? "");
  const [capBucket,setCapBucket] = useState("agua");
  const [capValue,setCapValue] = useState(String((state.buckets.find(b=>b.id==="agua")?.bps??0)/100));

  return <details className="border-t pt-3"><summary className="cursor-pointer text-sm font-medium">Gestionar aportes y topes</summary><div className="mt-3 space-y-2">
              {state.actors.map(a=><p key={a.id} className="flex justify-between text-sm"><span>{title(a.id)}</span><strong>{cop(a.amount)}</strong></p>)}
              <label className="grid gap-1 text-sm">Actor<select className={selectClass} value={actorId} onChange={e=>{setActorId(e.target.value);const a=state.actors.find(a=>a.id===e.target.value);setContribution(String(a?.amount??0));setContributionRef(a?.evidence??"");}}>{state.actors.map(a=><option key={a.id} value={a.id}>{title(a.id)}</option>)}{!state.actors.some(a=>a.id==="nuevo-privado")&&<option value="nuevo-privado">Nuevo aportante privado (prueba)</option>}</select></label>
              <label className="grid gap-1 text-sm">Nuevo total del aporte (COP)<Input value={contribution} onChange={e=>setContribution(e.target.value)} inputMode="numeric"/></label>
              <label className="grid gap-1 text-sm">Respaldo sintético (SIM-…)<Input value={contributionRef} onChange={e=>setContributionRef(e.target.value)}/></label>
              <Button variant="outline" type="button" disabled={!/^\d+$/.test(contribution)||!Number.isSafeInteger(Number(contribution))||!/^SIM-[A-Z0-9-]{1,32}$/.test(contributionRef)} onClick={()=>apply({...meta(state,"Aporte de prueba actualizado"),action:"commit",actor:{id:actorId,amount:whole(contribution),evidence:contributionRef}})}>Actualizar aporte</Button>
              <label className="grid gap-1 text-sm">Rubro<select className={selectClass} value={capBucket} onChange={e=>{setCapBucket(e.target.value);setCapValue(String((state.buckets.find(b=>b.id===e.target.value)?.bps??0)/100));}}>{state.buckets.map(b=><option key={b.id} value={b.id}>{title(b.id)}</option>)}</select></label>
              <label className="grid gap-1 text-sm">Tope (% entero)<Input value={capValue} inputMode="numeric" onChange={e=>setCapValue(e.target.value)}/></label>
              <Button variant="outline" type="button" disabled={!/^\d+$/.test(capValue)||whole(capValue)>100} onClick={()=>apply({...meta(state,"Tope de prueba actualizado"),action:"cap",bucket:capBucket,bps:whole(capValue)*100})}>Actualizar tope</Button>
            </div></details>;
}

export function Supports({state,setState,selected,decide,onReview}:Props & {
  selected:string;decide:boolean;onReview:()=>void;
}) {
  const allocation = state.allocations.find(a=>a.id===selected)!;
  const bills = state.invoices.filter(i=>i.allocation===selected);
  const remaining = allocation.amount-bills.reduce((n,i)=>n+i.amount,0);
  const [billNumber,setBillNumber] = useState("SIM-"+String(state.invoices.length+1).padStart(3,"0"));
  const [billAmount,setBillAmount] = useState(String(remaining));
  const [receipts,setReceipts] = useState<Record<string,string>>({});
  function apply(command:Command){const next=transition(state,command);setState(next);return next;}
  function registerBill(){
    const number=billNumber.trim().toUpperCase();
    const next=apply({...meta(state,"Factura registrada · DIAN simulada"),action:"invoice",invoice:{
      allocation:selected,provider:allocation.provider,number,cufe:"SIM-"+allocation.provider+"-"+number,
      amount:whole(billAmount),verified:true,
    }});
    if(next.audit.at(-1)?.ok){setBillAmount(String(remaining-whole(billAmount)));setBillNumber("SIM-"+String(next.invoices.length+1).padStart(3,"0"));}
  }
  return <>
    {!decide && remaining>0 && <>
      <p>Saldo por facturar: <strong>{cop(remaining)}</strong>. Para autorizar, completa el saldo y confirma cada recibido.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Número de factura sintética (SIM-…)
          <Input className="h-11" value={billNumber} onChange={e=>setBillNumber(e.target.value.toUpperCase())}/></label>
        <label className="grid gap-1 text-sm">Importe de factura (COP)
          <Input className="h-11" value={billAmount} inputMode="numeric" onChange={e=>setBillAmount(e.target.value)}/></label>
      </div>
      <Button onClick={registerBill} disabled={!/^SIM-[A-Z0-9-]{1,32}$/.test(billNumber)||whole(billAmount)<=0}>Registrar factura simulada</Button>
      {bills.length===0 && <InvoiceLocal state={state} allocationId={selected} onChange={next=>{setState(next);const nextRemaining=allocation.amount-next.invoices.filter(i=>i.allocation===selected).reduce((n,i)=>n+i.amount,0);setBillAmount(String(nextRemaining));setBillNumber("SIM-"+String(next.invoices.length+1).padStart(3,"0"));}}/>}
    </>}
    {bills.map((i,n)=>{
      const receipt=receipts[i.cufe]??"";
      return <div key={i.cufe} className="space-y-3 rounded-xl border bg-card p-4">
        <p className="font-semibold">Factura {n+1} · {cop(i.amount)}</p>
        <p>{i.received?"Recibido registrado":"Falta recibido"} · {i.authorized?"Autorizada en simulación":"Sin autorización"}</p>
        {!i.received && <label className="grid gap-1 text-sm">Referencia de recibido sintético (SIM-…)
          <Input className="h-11" value={receipt} placeholder="SIM-REC-001" onChange={e=>setReceipts({...receipts,[i.cufe]:e.target.value.toUpperCase()})}/></label>}
        <div className="flex flex-wrap gap-2">
          {!i.received && <Button variant="outline" disabled={!/^SIM-[A-Z0-9-]{1,32}$/.test(receipt)}
            onClick={()=>apply({...meta(state,"Recibido registrado · "+receipt,"Recepción demo"),action:"receipt",cufe:i.cufe})}>Confirmar recibido</Button>}
          {decide && !i.authorized && <Button onClick={()=>apply({...meta(state,"Autorizada en simulación, sin giro","Autorizador demo"),action:"authorize",cufe:i.cufe})}>Autorizar en simulación</Button>}
          <Button variant="ghost" onClick={()=>apply({...meta(state,"Comprobación de factura repetida"),action:"invoice",invoice:i})}>Comprobar duplicado</Button>
        </div>
      </div>;
    })}
    {!decide && bills.length>0 && <Button onClick={onReview}>Revisar decisión</Button>}
    {decide && remaining>0 && <p>Faltan {cop(remaining)} por facturar. Vuelve a Soportes para completar la reserva.</p>}
  </>;
}
