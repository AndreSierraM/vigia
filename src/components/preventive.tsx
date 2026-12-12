"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, ArrowUpRight, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Supports, Limits, whole } from "./purchase-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useDemoSession } from "./demo-session";
import { balances, demoLedger, demoStep, transition, type Ledger } from "@/lib/ledger";
import { actorLabel, demoProposal, type Activity } from "@/lib/coordination-core";
import { propose, quote, coverage } from "@/lib/passport";
import { nextPurchaseSerial } from "@/lib/purchase-progress";
import { cop, number } from "@/lib/format";
import "./passport-print.css";

const Budget = dynamic(() => import("./passport-budget").then(m => m.Budget), {
  loading: () => <div className="min-h-14 rounded-xl bg-muted p-3 text-sm text-soft" role="status">Cargando presupuesto…</div>,
});
const ActorsPanel = dynamic(() => import("./actors-panel").then(m => m.ActorsPanel));
const labels = ["Contexto","Propuesta","Reserva","Soportes","Decisión"];
const field = "mt-1 block h-11 w-full min-w-0 rounded-lg border border-input bg-card px-2 font-normal";
const card = "rounded-xl border bg-card p-4";
const demo = (s:Ledger,reason:string,by="Coordinación demo")=>({emergency:s.emergency,reason,by,at:new Date().toISOString()});

export function Preventive({context}:{context?:string}) {
  const { ledger:s, setLedger:update } = useDemoSession();
  const [open,setOpen] = useState(false);
  const [stage,setStage] = useState(0);
  const [directory,setDirectory] = useState(false);
  const [serial,setSerial] = useState(()=>nextPurchaseSerial(s));
  const [selected,setSelected] = useState("");
  const [quantity,setQuantity] = useState("30000");
  const [price,setPrice] = useState("2000");
  const id = selected || "COMPRA-"+serial;
  const [activity,setActivity] = useState(()=>demoProposal(s));
  const [supplier,setSupplier] = useState(s.suppliers[0].id);
  const [reason,setReason] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const bill = s.invoices.find(i=>i.allocation===id);
  const reservation = s.allocations.find(a=>a.id===id);
  const pending = s.pending.find(a=>a.id===id);
  const locked = !!reservation || !!pending;
  const bucket = activity.needId;
  const provider = s.suppliers.find(p=>p.id===supplier)!;
  const actor = s.actors.find(a=>a.id===activity.actorId)!;
  const candidate = useMemo(()=>({...activity,quantity:whole(quantity)}),[activity,quantity]);
  const offer = useMemo(()=>quote(candidate,false,whole(price)),[candidate,price]);
  const valid = offer.quantity>0 && offer.price>0 && Number.isSafeInteger(offer.amount) && Number.isSafeInteger(offer.price*100);
  const actorRemaining = actor.amount-s.allocations.filter(a=>a.actor===actor.id).reduce((n,a)=>n+a.amount,0);
  const providerRemaining = provider.limit-s.allocations.filter(a=>a.provider===supplier).reduce((n,a)=>n+a.amount,0);
  const fund=balances(s).find(b=>b.id===bucket)!;
  const blockers = [
    !valid && "Introduce cantidad y precio enteros positivos.",
    !provider.verified && "Proveedor sin validación de prueba.",
    valid && offer.amount>fund.available && "La compra supera el saldo del rubro.",
    !!fund.excess && "Rubro congelado por reducción de cupo.",
    valid && offer.amount>actorRemaining && "Saldo insuficiente del actor.",
    valid && offer.amount>providerRemaining && "Supera el límite del proveedor.",
  ].filter(Boolean);
  const review = useMemo(()=>coverage(s,candidate),[s,candidate]);
  const nextStage = bill ? 4 : reservation ? 3 : 1;
  const hasExtra = s.actors.some(a=>a.id==="ong" && a.amount===75000000);
  const focus = ()=>requestAnimationFrame(()=>heading.current?.focus());
  function go(n:number) { setStage(n); setDirectory(false); focus(); }

  function choose(a:Activity,unitPrice=quote(a,false).price) {
    setActivity(a);setPrice(String(unitPrice));setQuantity(String(a.quantity));setReason("");
  }
  function nextPurchase(){
    setSerial(nextPurchaseSerial(s));setSelected("");choose(demoProposal(s));setSupplier(s.suppliers[0].id);go(0);
  }
  function selectPurchase(key:string){
    const row=s.allocations.find(a=>a.id===key) ?? s.pending.find(a=>a.id===key);
    if(!row?.activity?.quantity) return;
    setSelected(key);setSupplier(row.provider);choose(row.activity,row.amount/row.activity.quantity);go(s.allocations.some(a=>a.id===key)?2:1);
  }
  const availablePurchases = [...s.allocations,...s.pending].filter(a=>a.activity?.quantity);
  const selector = availablePurchases.length>0 && <label className="grid gap-1 text-sm">Compra registrada o en revisión
    <select className={field} value={locked?id:""} onChange={e=>selectPurchase(e.target.value)}>
      {!locked && <option value="">Consultar una compra…</option>}
      {availablePurchases.map(a=><option key={a.id} value={a.id}>{a.id} · {a.bucket} · {cop(a.amount)}{s.pending.some(p=>p.id===a.id)?" · En revisión":""}</option>)}
    </select>
  </label>;
  function reset() {
    const next = demoLedger();
    update(next);setActivity(demoProposal(next));setSupplier(next.suppliers[0].id);
    setSerial(1);setSelected("");choose(demoProposal(next));go(0);
  }
  function supplierDemo() {
    const id = "SIM-P-"+(s.suppliers.length+1);
    const next = transition(s,{...demo(s,"Proveedor tardío · RUES simulado, máximo $5 M"),action:"supplier",id});
    update(next);
    if (next.audit.at(-1)?.ok) setSupplier(id);
  }
  function reserve() {
    const next = propose(s,candidate,supplier,false,id,offer.price);
    update(next);
    if (next.allocations.some(a=>a.id===id) || next.pending.some(p=>p.id===id)) setSelected(id);
    if (next.audit.at(-1)?.ok) go(2);
  }
  function supplement() {
    const next = transition(s,{...demo(s,"Reserva registrada · noviembre", "Compras demo"), action:"reserve",
      purchase:{id:"A2", actor:"ong",provider:"900000002",bucket:"agua",amount:15000000,price:"ok",
        activity:{...demoProposal(s,"ong","agua",7500),activityId:"A2",start:"2026-11-01",end:"2026-11-30"}}});
    update(next);
  }
  function transfer(from:string,to:string) {
    update(transition(s,{...demo(s,"Reasignación de 5 puntos: "+from+" a "+to),action:"transfer",from,to,bps:500}));
  }
  const transferSource = bucket==="salud"?"albergues":"salud";
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger render={<Button size="lg" className="h-11 px-4"/>}>Verificar compra <ArrowUpRight aria-hidden/></DialogTrigger>
    <DialogContent data-passport="" showCloseButton={false} className="flex h-[min(94dvh,790px)] max-h-dvh max-w-full flex-col gap-3 overflow-hidden p-3 max-md:h-dvh max-md:rounded-none sm:max-w-[min(96vw,1060px)] md:p-6 [&_button]:h-auto [&_button]:min-h-10 [&_button]:whitespace-normal">
      <div className="flex items-start justify-between gap-3 print:hidden">
        <div><DialogTitle className="text-xl font-semibold tracking-tight md:text-2xl">Pasaporte de compra</DialogTitle>
          <DialogDescription className="text-xs md:text-sm">Simulación local · DIAN y RUES de prueba. Sin giro. No uses datos privados. Recargar borra la sesión.</DialogDescription>
        </div>
        <DialogClose render={<Button size="icon-lg" variant="ghost" aria-label="Cerrar"/>}><X aria-hidden/></DialogClose>
      </div>
      <nav aria-label="Etapas de la compra" className="grid grid-cols-5 gap-1 border-b pb-2 print:hidden">
        {labels.map((label,i)=><Button key={label} variant={stage===i?"default":"ghost"}
          className="min-w-0 px-1 text-xs" disabled={i>nextStage}
          aria-current={stage===i?"step":undefined} aria-label={(i+1)+". "+label} onClick={()=>go(i)}>
          {i<stage?<Check aria-hidden/>:i+1}<span className="hidden sm:inline">{label}</span>
        </Button>)}
      </nav>
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-3 print:block md:grid-cols-[1fr_minmax(310px,36%)] md:grid-rows-1">
        <section className="min-w-0 space-y-4 overflow-y-auto overscroll-contain px-1 pb-4 leading-relaxed print:hidden md:pr-4 [&_button]:max-w-full">
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold tracking-tight focus:outline-none">{stage+1}. {directory?"Actores y aportes":labels[stage]} · Quibdó</h2>
          {stage===0 && (directory ? <>
            <Button variant="outline" onClick={()=>go(0)}>Volver a la compra</Button>
            {locked && <p>La compra actual está registrada. Puedes consultar sus aportes sin modificar la reserva.</p>}
            <ActorsPanel locked={locked} ledger={s} onLedgerChange={update} onPropose={p=>{if(!locked){choose(p.activity);go(1);}}}/>
          </> : <>
            <p>Selecciona quién asume la compra y qué se necesita. Revisa el saldo y las entregas antes de reservar.</p>
            {context && <p className="text-xs text-soft">El expediente {context} es solo contexto, no se evalúa a su proveedor.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 font-medium">Actor responsable
                <select className={field} value={actor.id} disabled={locked} onChange={e=>choose({...activity,actorId:e.target.value},whole(price))}>
                  {s.actors.map(a=><option key={a.id} value={a.id}>{actorLabel(a)} · {cop(a.amount)}</option>)}
                </select>
              </label>
              <label className="min-w-0 font-medium">Rubro
                <select className={field} value={bucket} disabled={locked} onChange={e=>choose(demoProposal(s,actor.id,e.target.value))}>
                  {s.buckets.map(b=><option key={b.id} value={b.id}>{b.id} · {b.bps/100}%</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={()=>go(1)}>Revisar propuesta<ArrowRight/></Button>
              {!locked && bucket==="agua" && <Button variant="outline" onClick={()=>{
                choose({...demoProposal(s,actor.id),quantity:120,unit:"caja",start:"2026-12-01",end:"2026-12-31"});go(1);
              }}>Cotizar por cajas</Button>}
              <Button variant="outline" onClick={()=>{setDirectory(true);focus();}}>Actores y aportes</Button>
            </div>
            {selector}
            <Limits state={s} setState={update}/>
          </>)}
          {stage===1 && <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">Cantidad ({activity.unit==="caja"?"cajas de 12 × 500 ml":activity.unit})
                <Input className="h-11" disabled={locked} inputMode="numeric" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
              <label className="grid gap-1 text-sm">Precio por unidad (COP)
                <Input className="h-11" disabled={locked} inputMode="numeric" value={price} onChange={e=>setPrice(e.target.value)}/></label>
            </div>
            <div className={card}>
              <h3 className="font-semibold">{actorLabel(actor)} · {number(offer.quantity)} {activity.unit} de {offer.name.toLowerCase()}</h3>
              {!locked && <><p className="my-2">{review.coverage==="complete" ? (activity.unit==="caja"?"Diciembre · meta de 180 cajas. ":"Octubre · meta de 80.000 litros. ")+"Entregados: "+number(review.delivered ?? 0)+". " : "Cobertura parcial. "}
                {review.reason ?? "No hay evidencia para confirmar otra entrega."}</p>
                {review.alternative != null && review.alternative>0 && <Button variant="outline"
                  onClick={()=>setQuantity(String(review.alternative))}>Ajustar a {number(review.alternative)} {activity.unit==="caja"?"cajas":activity.unit}</Button>}</>}
            </div>
            <label className="block font-medium">Proveedor de prueba
              <select className={field} disabled={locked} value={provider.id} onChange={e=>setSupplier(e.target.value)}>
                {s.suppliers.map((p,i)=><option key={p.id} value={p.id}>Proveedor {i+1} · {p.verified?p.late?"tardío":"validado":"sin validar"} · máx. {cop(p.limit)}</option>)}
              </select>
            </label>
            {!locked && <Button variant="outline" onClick={supplierDemo}>Registrar proveedor tardío · $5 M</Button>}
            <div className={card}>
              <h3 className="font-semibold">{number(offer.quantity)} × ${number(offer.price)} = {cop(offer.amount)} COP</h3>
              <p>Mediana: {offer.result.medianCents == null?"sin dato":cop(offer.result.medianCents/100)} · {offer.result.n} referencias simuladas. Umbral: +{offer.result.thresholdBps/100}%.</p>
              <p>{offer.result.deviationBps!=null && (offer.result.deviationBps/100).toFixed(1)+"% frente a mediana. "}{offer.result.reason}</p>
              {!locked && offer.result.medianCents!=null && <Button variant="link" className="mt-2 px-0" onClick={()=>setPrice(String(offer.result.medianCents!/(offer.result.status==="review"?100:80)))}>
                {offer.result.status==="review"?"Usar precio de referencia de prueba":"Probar precio atípico (+25%)"}</Button>}
              <p className="text-xs text-soft">Ejercicio sintético. No representa precios reales de SECOP.</p>
              {!locked && <div className="mt-2 text-sm">Saldo del actor: {cop(actorRemaining)} · proveedor: {cop(providerRemaining)}
                {blockers.map(b=><p className="text-destructive" key={String(b)}>{b}</p>)}</div>}
            </div>
            {pending ? <>
              <label className="block">Motivo del revisor
                <select value={reason} onChange={e=>setReason(e.target.value)} className={field}>
                  <option value="">Selecciona una justificación simulada</option>
                  <option>Entrega prioritaria documentada · SIM-URG</option>
                  <option>Verificación de acceso fluvial · SIM-RÍO</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">Justificación del revisor de prueba
                <Input value={reason} onChange={e=>setReason(e.target.value)} maxLength={120} placeholder="Motivo de la excepción, sin datos privados"/></label>
              <Button disabled={!reason.trim() || pending.price==="insufficient"} onClick={()=>{
                const next = transition(s,{...demo(s,reason,"Revisor demo"),action:"resolve",id});
                update(next);if(next.audit.at(-1)?.ok)go(2);
              }}>Justificar y reservar como revisor</Button>
              <Button variant="outline" onClick={()=>{
                const next=transition(s,{...demo(s,"Propuesta descartada"),action:"cancel-review",id});
                update(next);setSelected("");setSerial(nextPurchaseSerial(next));setReason("");
              }}>Descartar propuesta</Button>
            </> : reservation ? <Button onClick={()=>go(2)}>Ver reserva<ArrowRight/></Button> :
              <Button disabled={!valid} onClick={reserve}>Evaluar y reservar {cop(offer.amount)}<ArrowRight/></Button>}
          </>}
          {stage===2 && <>
            {selector}
            <p className={card}>Reserva vigente: <strong>{cop(reservation?.amount ?? 0)}</strong> · {actorLabel(actor)} · {bucket}. No se ha ejecutado ningún giro.</p>
            {<Button onClick={()=>go(3)}>Conciliar factura<ArrowRight/></Button>}
          </>}
          {(stage===3 || stage===4) && reservation && <>
            {selector}
            <Supports key={id} state={s} setState={update} selected={id} decide={stage===4} onReview={()=>go(4)}/>
          </>}
          {(stage===2 || stage===4) && <Button variant="outline" onClick={nextPurchase}>Nueva compra</Button>}
          {(stage===2 || stage===4) && <div className={card+" space-y-2"}>
            <h3 className="font-semibold">Aportes y topes</h3>
            {activity.unit==="litros" && !s.allocations.some(a=>a.id==="A2") && <p className="text-soft">Escenario adicional: la ONG solicita 7.500 litros en noviembre, a $2.000 por litro.</p>}
            <div className="flex flex-wrap gap-2">
              {activity.unit==="litros" && !s.allocations.some(a=>a.id==="A2") && <Button variant="outline" onClick={supplement}>Intentar otros $15 M</Button>}
              {s.actors.some(a=>a.id==="ong" && (a.amount===50000000 || a.amount===75000000) && a.evidence==="SIM-B") && <Button variant="outline" onClick={()=>update(demoStep(s,hasExtra?"reduce":"extra"))}>{hasExtra?"Retirar aporte":"Añadir aporte de $25 M"}</Button>}
            </div>
            <Limits state={s} setState={update}/>
            <details><summary>Reasignar topes sin cambiar el total</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="outline" onClick={()=>transfer(transferSource,bucket)}>5 puntos de {transferSource} a {bucket}</Button>
                <Button variant="outline" onClick={()=>transfer(bucket,transferSource)}>5 puntos de {bucket} a {transferSource}</Button>
              </div>
            </details>
          </div>}
        </section>
        <Budget ledger={s} selected={id} bucket={bucket} reset={reset}/>
      </div>
    </DialogContent>
  </Dialog>;
}
