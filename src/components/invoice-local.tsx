"use client";

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { extractDocument, type Extraction } from "@/lib/invoice";
import { postInvoice, type Ledger } from "@/lib/ledger";

export function InvoiceLocal({ state, onChange }: { state: Ledger; onChange: (state: Ledger) => void }) {
  const [result, setResult] = useState<Extraction | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  async function read(file?: File) {
    const request = ++seq.current;
    setResult(null);
    setBusy(Boolean(file));
    if (!file) return;
    const data = await extractDocument(file);
    if (request === seq.current) { setResult(data); setBusy(false); }
  }
  const bill = result?.invoice;
  return <details className="my-4 rounded-md border border-line p-4 text-sm">
    <summary className="cursor-pointer font-medium">Verificar una factura de prueba</summary>
    <p className="my-3 text-soft">Solo archivos sintéticos. Lectura local hasta 1 MB, sin enviar datos. DIAN y RUES simulados.</p>
    <div className="flex flex-wrap items-center gap-3">
      <a className="underline" href="/factura-simulada.xml" download>Descargar XML de ejemplo</a>
      <label className="grid min-w-0 gap-2 font-medium">Elegir archivo
        <Input className="h-10 max-w-full cursor-pointer text-xs" type="file" accept=".xml,.pdf,.jpg,.jpeg,.png" onChange={e => { void read(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
    </div>
    <div aria-live="polite" className="mt-3">
      {busy && <p>Leyendo archivo…</p>}
      {result?.issues.map((issue,i) => <p key={i} className="text-destructive">{issue}</p>)}
      {bill && <div className="space-y-2">
        <p>Factura {bill.number} · {bill.date} · Proveedor de prueba {bill.provider}</p>
        {bill.lines.map((line,i) => <p key={i}>{line.description} · {line.quantity} {line.unit} × {line.price.toLocaleString("es-CO")} COP</p>)}
        <p>Impuestos: {bill.taxes.toLocaleString("es-CO")} COP · Total: {bill.total.toLocaleString("es-CO")} COP</p>
        <p>Rubro sugerido: {bill.bucket}. {bill.receipt ? "Hay una referencia a un recibido, no verificada." : "Falta constancia de recibido."}</p>
        <p className="text-xs">CUFE terminado en {bill.cufe.slice(-6)} · Huella local {result?.hash.slice(0,10)}</p>
        <details className="text-xs"><summary className="cursor-pointer">Ver evidencia de lectura</summary>
          {result?.evidence.map((e,i) => <p key={i} className="break-all">{e.field} · línea {e.line} · {e.path} · {e.confidence === "exact" ? "Lectura directa" : "Requiere confirmación"}</p>)}
        </details>
        <Button type="button" size="lg" className="max-w-full" onClick={() => onChange(postInvoice(state,bill))}>Confirmar y conciliar con reserva de agua</Button>
      </div>}
    </div>
  </details>;
}
