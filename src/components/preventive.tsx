"use client";

import { useState } from "react";
import { cop, number } from "@/lib/format";
import { evaluate } from "@/lib/preventive";
import type { Stats } from "@/lib/queries";

const scenarios = [
  { label: "Compra válida", committed: 150000000, allocated: 48000000, requested: 12000000, providerVerified: true, duplicate: false, received: true },
  { label: "Sin cupo", committed: 150000000, allocated: 48000000, requested: 15000000, providerVerified: true, duplicate: false, received: true },
  { label: "Nuevo aporte", committed: 175000000, allocated: 48000000, requested: 15000000, providerVerified: true, duplicate: false, received: true },
  { label: "Menos recursos", committed: 100000000, allocated: 48000000, requested: 1000000, providerVerified: true, duplicate: false, received: true },
  { label: "Proveedor pendiente", committed: 150000000, allocated: 48000000, requested: 12000000, providerVerified: false, duplicate: false, received: true },
  { label: "Factura duplicada", committed: 150000000, allocated: 48000000, requested: 12000000, providerVerified: true, duplicate: true, received: true },
  { label: "Sin recibido", committed: 150000000, allocated: 48000000, requested: 12000000, providerVerified: true, duplicate: false, received: false },
] as const;

function share(part: number, total: number) {
  return total > 0 ? Math.round(part / total * 100) + "%" : "Sin datos";
}

export function Preventive({ summary, providers, largest }: Pick<Stats, "summary" | "providers" | "largest">) {
  const [open, setOpen] = useState(false);
  const [scenario, setScenario] = useState(0);
  const [selected, setSelected] = useState("");
  const reference = largest.find((item) => item.id === selected) ?? largest[0];
  const current = scenarios[scenario];
  const result = evaluate({ ...current, capBps: 4000, invoice: current.requested, invoicedBefore: 0 });
  const top = providers[0];
  return (
    <section id="control-previo" className="mb-12 border-y border-line py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-faint">Inteligencia preventiva</p>
          <h2 className="mt-2 text-2xl font-medium tracking-tight">Qué merece revisión</h2>
          <p className="mt-2 max-w-2xl text-sm text-soft">Señales calculadas automáticamente sobre los resultados filtrados. No identifican fraude por sí solas.</p>
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-md bg-[#faff69] px-4 py-2 text-sm font-medium text-[#0a0a0a]">{open ? "Cerrar simulación" : "Simular control previo"}</button>
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        <div><p className="text-xs text-soft">Valor de contratación directa</p><p className="mt-1 text-xl font-medium">{share(summary.direct_amount, summary.amount)}</p><p className="mt-1 text-xs text-faint">{cop(summary.direct_amount)} · revisar justificación cuando proceda</p></div>
        <div><p className="text-xs text-soft">Mayor contratista identificado</p><p className="mt-1 text-xl font-medium">{top ? share(top.amount, summary.amount) : "Sin datos"}</p><p className="mt-1 text-xs text-faint">{top ? number(top.contracts) + " contratos con documento registrado" : "Sin proveedor identificado"}</p></div>
        <div><p className="text-xs text-soft">Contratos que mencionan emergencia</p><p className="mt-1 text-xl font-medium">{number(summary.emergency_contracts)}</p><p className="mt-1 text-xs text-faint">Coincidencias de texto, no vínculo confirmado</p></div>
      </div>
      {open && <div className="mt-6 rounded-md border border-line p-4 sm:p-6">
        <p className="font-mono text-xs text-signal">Laboratorio · presupuesto, proveedor y factura sintéticos</p>
        <p className="mt-2 text-sm text-soft">Usa un contrato publicado como referencia de contexto. Los resultados siguientes no evalúan ni señalan al proveedor real y no afectan pagos.</p>
        {reference && <div className="mt-4">
          <label className="block text-xs text-soft" htmlFor="reference-contract">Referencia SECOP (opcional, sin copiar sus importes al presupuesto)</label>
          <select id="reference-contract" value={reference.id} onChange={(e) => setSelected(e.target.value)} className="mt-1 w-full rounded border border-line bg-background p-2 text-sm">
            {largest.map((item) => <option key={item.id} value={item.id}>{item.entity} · {cop(item.value)} · {item.id}</option>)}
          </select>
          <p className="mt-2 text-sm">{reference.object}</p>
          {/^https?:\/\//i.test(reference.url) && <a href={reference.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs underline text-soft">Consultar contrato original</a>}
        </div>}
        <div className="mt-5 flex flex-wrap gap-2" aria-label="Escenarios de prueba">
          {scenarios.map((item, i) => <button key={item.label} type="button" aria-pressed={i === scenario} onClick={() => setScenario(i)} className={"rounded border px-3 py-1.5 text-xs " + (i === scenario ? "border-signal text-signal" : "border-line text-soft")}>{item.label}</button>)}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[["Comprometido", current.committed], ["Tope agua · 40%", result.limit], ["Saldo antes de compra", result.available], ["Solicitud", current.requested]].map(([label, value]) => <div key={label}><p className="text-xs text-soft">{label}</p><p className="mt-1 text-lg font-medium">{cop(Number(value))}</p></div>)}
        </div>
        <div aria-live="polite" className="mt-5 border-t border-line pt-4">
          <p className={"text-sm font-medium " + (result.canAllocate ? "text-emerald-300" : "text-red-300")}>{result.canAllocate ? "Asignación permitida en la simulación" : "Asignación bloqueada"}</p>
          {result.allocationIssues.map((issue) => <p key={issue} className="mt-1 text-xs text-soft">{issue}</p>)}
          {result.excess > 0 && <p className="mt-1 text-xs text-soft">Exceso existente: {cop(result.excess)}. Se preservan las obligaciones previas.</p>}
          <p className={"mt-3 text-sm font-medium " + (result.canAuthorize ? "text-emerald-300" : "text-red-300")}>{result.canAuthorize ? "Autorización simulada permitida" : "Autorización simulada bloqueada"}</p>
          {result.invoiceIssues.map((issue) => <p key={issue} className="mt-1 text-xs text-soft">{issue}</p>)}
        </div>
        <p className="mt-4 text-xs text-faint">No es una validación DIAN/RUES ni una referencia de precio unitario. No hay persistencia ni giros reales.</p>
      </div>}
    </section>
  );
}
