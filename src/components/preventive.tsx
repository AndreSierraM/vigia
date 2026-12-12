"use client";
import { useState } from "react";
import { cop, number } from "@/lib/format";
import { evaluate } from "@/lib/preventive";
import type { Stats } from "@/lib/queries";

const initial = { committed: 150000000, allocated: 48000000, capBps: 4000, requested: 15000000, providerVerified: true, invoice: 15000000, invoicedBefore: 0, duplicate: false, received: false };
const control = "w-full rounded-lg border border-[#d8e0d7] bg-white px-3 py-2.5 text-sm tabular-nums text-[#192c27]";
const action = "rounded-lg border border-[#d8e0d7] bg-white px-3 py-2 text-xs font-medium text-[#174b40] hover:bg-[#edf3e9]";

export function Preventive({largest}: Pick<Stats,"largest">) {
  const [open,setOpen]=useState(false);
  const [input,setInput]=useState(initial);
  const [selected,setSelected]=useState("");
  const reference=largest.find(x=>x.id===selected);
  const result=evaluate(input);
  const pct=result.limit>0?Math.min(100,input.allocated/result.limit*100):input.allocated>0?100:0;
  const checks=[
    {label:"Proveedor",ok:input.providerVerified,detail:input.providerVerified?"Validación simulada registrada":"Pendiente de validación"},
    {label:"Cupo presupuestal",ok:result.canAllocate && input.providerVerified || input.requested>0 && input.requested<=result.available && result.excess===0,detail:result.excess>0?"Rubro congelado":input.requested>result.available?"Solicitud por encima del saldo":"Solicitud dentro del saldo"},
    {label:"Factura",ok:!input.duplicate && input.invoice>0 && input.invoice<=input.requested-input.invoicedBefore,detail:input.duplicate?"Duplicado simulado":input.invoice>0&&input.invoice<=input.requested-input.invoicedBefore?"Importe conciliado en el ejemplo":"Importe fuera de asignación"},
    {label:"Recibido",ok:input.received,detail:input.received?"Constancia simulada":"Pendiente de constancia"},
  ];
  function amount(field:"committed"|"requested"|"invoice",raw:string) {
    const n=Number(raw);
    if(Number.isSafeInteger(n)&&n>=0)setInput(p=>({...p,[field]:n}));
  }
  return <section className="overflow-hidden rounded-[22px] border border-[#d8e0d7] bg-white">
    <div className="grid gap-7 bg-[#174b40] px-6 py-8 text-[#f6f7ef] sm:px-9 sm:py-10 lg:grid-cols-[1fr_auto] lg:items-center">
      <div><p className="text-xs font-medium uppercase tracking-[.15em] text-[#c2d7c9]">Control preventivo / demostración</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.055em] sm:text-4xl">¿Esta compra puede avanzar?</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-[#dbe8dc]">Comprueba cupo, proveedor, factura y recibido. Las reglas calculan el resultado al cambiar los datos.</p></div>
      <button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="verification-details" className="rounded-lg bg-[#e8f1c9] px-5 py-3.5 text-sm font-semibold text-[#174b40] hover:bg-white">{open?"Cerrar demostración":"Probar una verificación"} <span aria-hidden="true">{open?"−":"↗"}</span></button>
    </div>
    {open && <div id="verification-details" className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_.86fr]">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#94601c]">Caso sintético · no autoriza ni realiza giros</p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight">Agua y saneamiento</h3>
        <p className="mt-1 text-sm text-soft">Un aporte adicional aumenta el cupo; una reducción puede congelarlo.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Recursos comprometidos (COP)<input type="number" min="0" step="1" value={input.committed} onChange={e=>amount("committed",e.target.value)} className={control+" mt-1.5"}/></label>
          <label className="text-sm font-medium">Importe solicitado (COP)<input type="number" min="0" step="1" value={input.requested} onChange={e=>amount("requested",e.target.value)} className={control+" mt-1.5"}/></label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={action} onClick={()=>setInput(p=>({...p,committed:175000000}))}>Aporte adicional</button><button type="button" className={action} onClick={()=>setInput(p=>({...p,committed:100000000}))}>Reducir recursos</button><button type="button" className={action} onClick={()=>setInput(initial)}>Restablecer</button></div>
        <div className="mt-5 rounded-xl border border-line p-4"><div className="flex justify-between gap-3"><p className="text-sm font-medium">Tope del rubro · 40%</p><p className="font-semibold tabular-nums">{cop(result.limit)}</p></div><div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#e6ece4]"><div className={"h-full "+(result.excess?"bg-[#a23b33]":"bg-[#477d67]")} style={{width:pct+"%"}}/></div><div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div><p className="text-xs text-soft">Asignado previamente</p><p className="font-semibold">{cop(input.allocated)}</p></div><div><p className="text-xs text-soft">Saldo antes de compra</p><p className="font-semibold">{cop(result.available)}</p></div></div>{result.excess>0 && <p className="mt-3 text-sm font-medium text-[#a23b33]">Exceso de {cop(result.excess)}. Nuevas asignaciones bloqueadas.</p>}</div>
        <div className="mt-5"><label className="text-sm font-medium">Factura (COP)<input type="number" min="0" step="1" value={input.invoice} onChange={e=>amount("invoice",e.target.value)} className={control+" mt-1.5"}/></label><div className="mt-4 space-y-3">{([{key:"providerVerified",label:"Proveedor validado (simulado)"},{key:"duplicate",label:"Factura duplicada (simulada)"},{key:"received",label:"Recibido comprobado (simulado)"}] as const).map(item=><label key={item.key} className="flex items-center gap-3 text-sm"><input type="checkbox" checked={input[item.key]} onChange={e=>setInput(p=>({...p,[item.key]:e.target.checked}))} className="size-4 accent-[#174b40]"/>{item.label}</label>)}</div></div>
        {largest.length>0 && <div className="mt-5 border-t border-line pt-4"><label className="text-sm font-medium">Referencia pública de contexto (opcional)<select className={control+" mt-1.5"} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar contrato SECOP</option>{largest.map(c=><option key={c.id} value={c.id}>{c.entity} · {cop(c.value)}</option>)}</select></label>{reference && <div className="mt-2 text-xs text-soft"><p>{reference.object}</p>{/^https?:\/\//i.test(reference.url)&&<a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-block underline">Ver fuente original</a>}<p className="mt-1">No se evalúa al proveedor real ni se incorpora su valor al presupuesto sintético.</p></div>}</div>}
      </div>
      <aside aria-live="polite" className="min-w-0 self-start rounded-2xl border border-line bg-[#f5f6f1] p-5 sm:p-6">
        <p className="text-xs uppercase tracking-wider text-soft">Pasaporte del gasto · ejemplo</p>
        <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">COP {number(input.requested)}</p>
        <div className={"mt-4 rounded-lg border p-3 text-sm font-semibold "+(result.canAuthorize?"border-[#b1c9b3] bg-[#e8f1e6] text-[#245b40]":"border-[#e6c9c3] bg-[#fbefeb] text-[#923b33]")}>{result.canAuthorize?"Autorización permitida en la simulación":"Autorización bloqueada en la simulación"}</div>
        <div className="mt-3 divide-y divide-line">{checks.map(check=><div key={check.label} className="flex items-start gap-3 py-3"><span aria-hidden="true" className={"mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-semibold "+(check.ok?"bg-[#dcebdd] text-[#245b40]":"bg-[#f1ddd7] text-[#923b33]")}>{check.ok?"✓":"!"}</span><div><p className="text-sm font-semibold">{check.label}</p><p className="mt-0.5 text-xs text-soft">{check.detail}</p></div></div>)}</div>
        <div className="border-t border-line pt-4"><p className="text-sm font-medium">{result.canAllocate?"Cupo: asignación permitida":"Asignación bloqueada"}</p>{[...result.allocationIssues,...result.invoiceIssues].map(issue=><p key={issue} className="mt-1 text-xs text-[#923b33]">{issue}</p>)}</div>
        <p className="mt-4 text-xs leading-relaxed text-soft">Precio unitario: sin comprobación. DIAN/RUES, documentos y duplicidad son entradas de demostración; no hay persistencia ni validaciones oficiales.</p>
      </aside>
    </div>}
  </section>;
}
