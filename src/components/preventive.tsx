"use client";

import { useState } from "react";
import { ArrowUpRight, Ban, CircleCheck, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import dynamic from "next/dynamic";
import { balances, committed, demoLedger, demoStep, type DemoStep } from "@/lib/ledger";
import { cop, number } from "@/lib/format";

const InvoiceLocal = dynamic(() => import("@/components/invoice-local").then(m => m.InvoiceLocal));

export function Preventive({context,children}:{context?:string;children:React.ReactNode}) {
  const [revision, reset] = useState(0);
  const [state, update] = useState(demoLedger);
  const ledger = balances(state);
  const last = state.audit.at(-1);
  const invoice = state.invoices.at(-1);
  const reserved = state.allocations.some(row => row.id === "A1");
  const next = !reserved ? "reserve" : !invoice ? "invoice" : !invoice.received ? "receipt" : !invoice.authorized ? "authorize" : null;
  const review = !last?.ok && state.pending.length > 0 && last?.action === "reserve" && last.target === state.pending[0].id;
  const StatusIcon = last?.ok ? CircleCheck : review ? TriangleAlert : Ban;
  function step(key:DemoStep, label:string) {
    return <Button variant={next === key ? "default" : "outline"} size="lg" type="button"
      onClick={() => update(demoStep(state,key))}>{label}</Button>;
  }
  function download() {
    const data = {version:"vigia.sim.v1", emergency:state.emergency, simulated:true,
      scope:"Simulación local. No es un certificado, una consulta DIAN/RUES ni una orden de pago.",
      committed:committed(state), balances:ledger,
      invoices:state.invoices.map(({amount,received,authorized}) => ({amount,received,authorized})),
      audit:state.audit.map(({action,at,ok,reason,before,after,by}) => ({action,at,ok,reason,before,after,by}))};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    const a = document.createElement("a");
    a.href=url; a.download="vigia-simulacion.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  return <Dialog>
    <DialogTrigger render={<Button size="lg" className="h-11 px-4"/>}>
      Verificar compra <ArrowUpRight aria-hidden/>
    </DialogTrigger>
    <DialogContent showCloseButton={false} className="block max-h-[92dvh] max-w-full overflow-y-auto overscroll-contain p-4 max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-[min(94vw,740px)] sm:p-7 [&_button]:h-auto [&_button]:min-h-11 [&_button]:whitespace-normal">
      <div className="flex items-start justify-between gap-2">
        <div><p className="eyebrow">Simulación local · Chocó</p>
          <DialogTitle className="mt-1 text-2xl font-semibold tracking-tight">Pasaporte de compra</DialogTitle></div>
        <DialogClose render={<Button variant="ghost" size="icon-lg"/>}><X aria-hidden/><span className="sr-only">Cerrar</span></DialogClose>
      </div>
      <DialogDescription className="my-3">Compra de agua. DIAN y RUES simulados, sin giro real. La sesión se pierde al recargar.
        {context && " El expediente "+context+" es solo contexto: no se evalúa a su proveedor."}</DialogDescription>
      <div className="rounded-xl bg-muted p-4">
        <p className="font-medium">Comprometido: {cop(committed(state))} COP</p>
        <p className="mb-3 text-xs text-soft">Alcaldía: {cop(state.actors[0].amount)} · ONG: {cop(state.actors[1].amount)}</p>
        <table className="w-full text-right text-xs tabular-nums sm:text-sm">
          <thead><tr><th scope="col" className="text-left">Rubro</th><th scope="col">Tope</th><th scope="col">Reserva</th><th scope="col">Saldo</th></tr></thead>
          <tbody>{ledger.map((b,i) => <tr key={b.id}><th scope="row" className="py-1 text-left font-medium capitalize">{b.id} {state.buckets[i].bps/100}%</th>
            <td>{cop(b.limit)}</td><td>{cop(b.allocated)}</td><td>{cop(b.available)}</td></tr>)}</tbody>
        </table>
        {ledger.filter(row=>row.excess>0).map(row=><p key={row.id} className="mt-2 font-medium text-destructive">Rubro congelado: {row.id} excede el tope por ${number(row.excess)}.</p>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {step("reserve","1. Reservar $48 M")}{step("invoice","2. Registrar factura")}{step("receipt","3. Confirmar recibido")}{step("authorize","4. Autorizar")}
      </div>
      <div role="status" className="my-3 border-l-4 border-line pl-3">
        {last ? <p className={last.ok ? "text-primary" : review ? "text-signal" : "text-destructive"}>
          <StatusIcon className="mr-1 inline size-4" aria-hidden/><strong>{last.ok ? "Registrado" : review ? "En revisión" : "Bloqueado"}:</strong> {last.reason}</p>
          : <p>Reserva $48 M con el proveedor verificado de prueba y luego intenta comprometer otros $15 M.</p>}
        {invoice && <p>Factura de ${number(invoice.amount)} · {invoice.authorized ? "Autorizada en simulación" : invoice.received ? "Recibido registrado" : "Falta recibido"}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {step("over","Intentar otros $15 M")}{step("extra","Añadir aporte de $25 M")}{step("reduce","Retirar aporte")}
      </div>
      <details className="mt-4"><summary className="font-medium">Probar otros controles</summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {step("late","Superar límite del proveedor")}{step("unverified","Proveedor sin validar")}
          {step("review","Precio atípico")}{state.pending.length > 0 && step("resolve","Justificar como revisor")}
          {invoice && step("duplicate","Repetir factura")}
        </div>
      </details>
      {children}
      <InvoiceLocal key={revision} state={state} onChange={update}/>
      <details className="mb-4"><summary className="font-medium">Historial de la sesión ({state.audit.length})</summary>
        <ol className="mt-2 divide-y">{state.audit.map((item,i) => <li className="py-2" key={i}>
          {item.at.slice(11,19)} UTC · {item.by} · {item.ok ? "Aceptado" : "No aplicado"}: {item.reason}
          {item.before != null && item.after != null && <p className="text-xs text-soft">{item.action === "commit" ? "Aporte" : item.action === "invoice" ? "Facturado" : "Disponible"}: ${number(item.before)} → ${number(item.after)}</p>}
        </li>)}</ol>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="lg" type="button" onClick={download}>Descargar historial JSON</Button>
        <Button variant="outline" size="lg" type="button" onClick={() => {update(demoLedger());reset(revision+1);}}>Reiniciar prueba</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
