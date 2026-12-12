"use client";

import { useId, useState } from "react";
import { ChevronDown, Ban, CheckCircle2, Download, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { balances, committed, type Ledger } from "@/lib/ledger";
import { publicHistory } from "@/lib/passport";
import { purchaseProgress } from "@/lib/purchase-progress";
import { cop, number } from "@/lib/format";

function download(s:Ledger) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(publicHistory(s),null,2)],{type:"application/json"}));
  const link = document.createElement("a");
  link.href=href;
  link.download="vigia-simulacion.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}

function Trail({ledger}:{ledger:Ledger}) {
  return <ol className="divide-y">{ledger.audit.map((item,i)=><li className="py-2" key={i}>
    <span className="block text-soft">{item.at.slice(11,19)} UTC · {item.by}</span>
    {item.ok ? "Aceptado" : "No aplicado"}: {item.reason}
    {item.before != null && item.after != null && <p className="text-xs text-soft">
      {item.action==="transfer" || item.action==="cap"
        ? "Tope: "+item.before/100+"% → "+item.after/100+"%"
        : (item.action==="commit" ? "Aporte" : item.action==="invoice" ? "Facturado" : "Disponible")+": $"+number(item.before)+" → $"+number(item.after)}
    </p>}
  </li>)}</ol>;
}

export function Budget({ledger,selected,bucket,reset}:{ledger:Ledger;selected:string;bucket:string;reset:()=>void}) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const rows = balances(ledger);
  const active = rows.find(row => row.id === bucket);
  const last = ledger.audit.at(-1);
  const progress = purchaseProgress(ledger,selected);
  const Icon = last?.ok ? CheckCircle2 : Ban;
  const outcome = progress.status;
  return <>
    <aside aria-label="Presupuesto y seguimiento" className="min-w-0 max-h-[36dvh] overflow-y-auto overscroll-contain rounded-xl bg-muted p-2.5 text-xs md:max-h-full md:p-4 print:hidden">
      <button type="button" aria-expanded={expanded} aria-controls={detailsId} onClick={()=>setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-2 text-left md:hidden">
        <span className="min-w-0">
          <span className="block font-semibold capitalize">{bucket} · {active ? cop(active.available) + " disponibles" : "Sin saldo informado"}</span>
          <span className="text-soft">{outcome}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-primary">Presupuesto<ChevronDown className={"size-4 " + (expanded ? "rotate-180" : "")} aria-hidden/></span>
      </button>
      <div className="md:mt-0">
        {rows.filter(r=>r.excess>0).map(r=><p key={r.id} className="font-semibold text-destructive">Rubro congelado: {r.id} excede el tope por ${number(r.excess)}.</p>)}
        <div role="status" className="break-words [overflow-wrap:anywhere]">
          {last && <p className={"border-b border-foreground/15 pb-2 pt-1 md:mb-3 md:pt-0 " + (last.ok ? "text-primary" : "text-destructive")}><Icon className="mr-1 inline size-4" aria-hidden/>
            <strong>{last.ok?"Registrado":"Bloqueado"}:</strong> {last.reason}</p>}
        </div>
      </div>
      <div id={detailsId} className={expanded ? "pt-3 md:pt-0" : "max-md:hidden"}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold">Presupuesto de la emergencia</h3>
        <span className="text-xs text-soft">COP</span>
      </div>
      <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">{cop(committed(ledger))}</p>
      <p className="text-soft">Aportes comprometidos</p>
      <div className="mt-3 rounded-lg border bg-card p-3">
        <p className="font-medium">{outcome}</p>
        {progress.reserved>0 && <>
          <div className="mt-2 flex items-center justify-between text-xs text-soft"><span>Autorización de la reserva</span><span>{cop(progress.authorized)} / {cop(progress.reserved)}</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Importe autorizado" aria-valuemin={0} aria-valuemax={progress.reserved} aria-valuenow={Math.min(progress.authorized,progress.reserved)}>
            <div className="h-full bg-primary" style={{width:Math.min(100,progress.authorized/progress.reserved*100)+"%"}}/>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-1 text-soft"><span>Facturado {cop(progress.invoiced)}</span><span>Recibido {cop(progress.received)}</span></div>
        </>}
      </div>
      <table className="mt-3 w-full text-right tabular-nums">
        <caption className="sr-only">Topes por rubro, reservas y saldos disponibles en pesos</caption>
        <thead className="text-soft"><tr><th className="text-left">Rubro</th><th>Tope</th><th>Reserva</th><th>Saldo</th></tr></thead>
        <tbody>{rows.map((r,i)=><tr key={r.id} className={r.id===bucket ? "font-bold text-primary" : "text-soft"}>
          <th scope="row" className="py-1.5 text-left font-medium capitalize">{r.id} {ledger.buckets[i].bps/100}%</th>
          <td>{cop(r.limit)}</td><td>{cop(r.allocated)}</td><td>{cop(r.available)}</td>
        </tr>)}</tbody>
      </table>

      <details className="mt-2 border-t border-foreground/15"><summary className="py-3 font-medium">Historial de la sesión ({ledger.audit.length})</summary>
        <div className="max-h-40 overflow-auto [overflow-wrap:anywhere]" tabIndex={0}>{last ? <Trail ledger={ledger}/> : "No hay movimientos."}</div>
      </details>
      <div className="mt-1 flex flex-wrap gap-1">
        <Button variant="outline" size="sm" aria-label="Descargar historial JSON" onClick={()=>download(ledger)}><Download/>JSON</Button>
        <Button variant="outline" size="sm" onClick={()=>window.print()}><Printer/>Imprimir</Button>
        <Button variant="ghost" size="sm" onClick={reset}><RotateCcw/>Reiniciar</Button>
      </div>
      </div>
    </aside>
    <section className="hidden print:block">
      <h1>Vigía · Pasaporte de compra · SIM-CHOCO</h1>
      <p>{outcome} · Simulación. No certifica un proveedor ni ordena un giro.</p>
      <p>Total comprometido: ${number(committed(ledger))} COP</p>
      {rows.map(r=><p key={r.id}>{r.id}: tope ${number(r.limit)} · reservado ${number(r.allocated)} · exceso ${number(r.excess)}</p>)}
      {ledger.allocations.map((a,i)=><p key={i}>Reserva {i+1} · {a.bucket} · {a.activity?.quantity} {a.activity?.unit} · ${number(a.amount)}</p>)}
      {ledger.invoices.map((i,n)=><p key={n}>Factura {n+1} · {i.allocation} · ${number(i.amount)} · Recibido: {i.received ? "sí":"no"} · Autorizada: {i.authorized?"sí":"no"}</p>)}
      <h2>Registro de decisiones</h2><Trail ledger={{...ledger,audit:publicHistory(ledger).audit.map(e=>({...e,target:""}))}}/>
    </section>
  </>;
}
