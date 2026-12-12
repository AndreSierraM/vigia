"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy } from "lucide-react";
import type { ContractFinance } from "@/lib/contract-finance";
import type { ContractNetwork, NetworkEdge, NetworkNode } from "@/lib/contract-network";
import type { FinancialCapture } from "@/lib/public-financial-capture";
import { financialSourceUrls } from "@/lib/financial-source-urls";
import { pesos, when } from "@/lib/dossier-visuals";
import { publicId } from "@/lib/explorer";
import { parseFilters } from "@/lib/filters";
import { RecordLink } from "./filters";
import { Button } from "./ui/button";

type Props = {
  contract: NetworkNode; actor: NetworkNode|null;
  branch: { actor: NetworkNode; edge: NetworkEdge }|null;
  network: ContractNetwork; canOpen: boolean;
};
const actions = {
  invoice:"Factura", payment:"Pago", advance:"Anticipo", credit:"Nota crédito", debit:"Nota débito",
  reversal:"Reversión", withholding:"Retención", approval:"Aprobación",
};
function stamp(value:string) {
  const day = when(value);
  return day && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value)
    ? day + " · " + value.slice(11,19) + " UTC" : day ?? "Sin fecha";
}

function Amount({ label, value }: { label:string; value?:string|null }) {
  const negative = value?.startsWith("-");
  const formatted = pesos(negative ? value?.slice(1) : value);
  return <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b py-1.5">
    <dt className="text-soft">{label}</dt>
    <dd className="font-semibold tabular-nums">{formatted ? (negative ? "−" : "") + formatted : "Sin dato"}</dd>
  </div>;
}

function Movements({ finance }: { finance: ContractFinance }) {
  const rows = [...(finance.movements ?? [])].sort((a,b)=>a.date.localeCompare(b.date));
  if (!rows.length) return null;
  return <details className="mt-2">
    <summary className="py-2 font-medium underline">Movimientos documentados ({rows.length})</summary>
    <ol className="divide-y">{rows.map(row=><li key={row.id} className="py-2">
      <p>{when(row.date) ?? "Sin fecha"} · {actions[row.kind]} {row.id}</p>
      <strong>{pesos(row.amount) ?? "Sin dato"}</strong>
      {row.reverses && <p>Revierte {row.reverses}</p>}
      {row.allocations?.map(a=><p key={a.invoiceId}>Factura {a.invoiceId} · {pesos(a.amount)}</p>)}
      {row.status==="unallocated" && <p>Sin asignar a factura</p>}
      {row.status==="partial" && <p>Aplicación parcial</p>}
      <p className="text-xs text-soft">{row.source}</p>
    </li>)}</ol>
    <dl>
      <Amount label="Pagos no aplicados" value={finance.unallocated}/>
      <Amount label="Anticipos" value={finance.advances}/>
      {finance.status==="reconciled" && <Amount label="Saldo conciliado" value={finance.invoiceBalance}/>}
    </dl>
  </details>;
}

function SourceCheck({ check }: { check: FinancialCapture }) {
  return <details className="mt-2 border-t">
    <summary className="py-2 font-medium underline">Contrastar con Datos Abiertos</summary>
    <p className="text-xs text-soft">{check.source} · {stamp(check.asOf)}. Consulta independiente; no se suma al corte de la red.</p>
    <p className="my-2">
      <a className="underline" href={financialSourceUrls.invoices} target="_blank" rel="noreferrer">Facturas</a>: {check.invoiceRows} filas ·{" "}
      <a className="underline" href={financialSourceUrls.plan} target="_blank" rel="noreferrer">Plan de pagos</a>: {check.planRows} filas
    </p>
    {check.status==="no-breakdown" ? <p>Sin filas para este ID. No demuestra ausencia de pagos.</p> :
      check.status==="review" ? <p>Fuentes por conciliar.</p> :
      check.observations.map(row=><p key={row.ref}>
        Factura: {when(row.invoiceDate) ?? "sin fecha"} · {pesos(row.invoiceTotal) ?? "sin importe"}.
        Fecha de pago reportada: {when(row.reportedPaymentDate) ?? "sin dato"}.
      </p>)}
    <p className="mt-2 text-xs text-soft">Los datos publicados no son comprobantes bancarios.</p>
  </details>;
}

function verifiedUrl(href?:string) {
  if (!href || !URL.canParse(href)) return null;
  const url = new URL(href);
  if (url.origin!=="https://community.secop.gov.co" || url.username || url.password ||
    url.pathname!=="/Public/Tendering/OpportunityDetail/Index" || !/^CO1\.NTC\.\d+$/.test(url.searchParams.get("noticeUID") ?? "")) return null;
  return url.origin + url.pathname + "?noticeUID=" + url.searchParams.get("noticeUID") + "&isFromPublicArea=True";
}

function ContractActions({ id, canOpen }: {id:string;canOpen:boolean}) {
  const params = useSearchParams();
  const [notice,setNotice]=useState("");
  if (!publicId(id)) return null;
  async function copy() {
    try { await navigator.clipboard.writeText(id);setNotice("ID copiado"); }
    catch { setNotice("Selecciona el ID para copiarlo: " + id); }
  }
  return <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
    {canOpen && <RecordLink id={id} filters={parseFilters(new URLSearchParams(params ?? undefined))}/>}
    <Button type="button" variant="ghost" size="sm" onClick={copy}><Copy aria-hidden/>Copiar ID</Button>
    <span role="status" className="text-xs select-all">{notice}</span>
  </div>;
}

export function ContractInspector({ contract, actor, branch, network, canOpen }: Props) {
  const finance = contract.finance?.cut.contractId === contract.id && contract.id.startsWith(contract.finance.cut.platform+":")
    ? contract.finance : null;
  const check = contract.financeCheck?.scope==="pilot" && contract.financeCheck.contractId===contract.id ? contract.financeCheck : null;
  const support = verifiedUrl(branch?.edge.supportUrl);
  const amounts = finance?.reported;
  return <aside aria-label="Detalle de la selección" className="min-w-0 border-t pt-3 leading-5 wrap-anywhere xl:border-t-0 xl:border-l xl:pt-0 xl:pl-4">
    {actor ? <>
      <h4 className="font-semibold">{actor.kind==="entity" ? "Entidad contratante" : "Proveedor"}</h4>
      <p>{actor.label}</p>
      <p className="mt-2 text-soft">{actor.partyStatus==="unresolved" ?
        "No se verificó la identidad. No se asocian contratos por similitud del nombre." :
        "Selecciona un contrato para ver sus importes. Compartir una entidad no acredita un vínculo comercial entre proveedores."}</p>
    </> : <>
      <div aria-live="polite" aria-atomic="true">
        <h4 className="font-semibold">{contract.label}</h4>
        <p className="text-xs text-soft">Firma: {when(contract.date) ?? "sin dato"} · COP</p>
        <dl className="my-2">
          <Amount label="Contratado" value={amounts ? amounts.contracted : contract.amount}/>
          <Amount label="Facturado" value={amounts?.invoiced}/>
          <Amount label="Pagado" value={amounts?.paid}/>
        </dl>
        {branch && <div className="my-2 border-l-2 border-ring pl-2">
          <p>{branch.edge.kind==="contracts" ? branch.actor.label + " contrató mediante " + contract.label :
            contract.label + (branch.edge.kind==="profile" ? " figura en el perfil de " : " fue adjudicado a ") + branch.actor.label}.</p>
          <p className="text-xs text-soft">{branch.edge.evidence} · {stamp(network.asOf)}</p>
          {support && <a className="underline" target="_blank" rel="noreferrer" href={support}>Consultar soporte SECOP</a>}
        </div>}
      </div>
      <p>{finance?.movements?.length ? (finance.status==="reconciled" ? "Movimientos conciliados" : "Por conciliar") :
        amounts && (amounts.invoiced!=null || amounts.paid!=null) ? "Totales reportados, sin desglose." : "Sin detalle financiero. Un dato ausente no equivale a cero."}</p>
      {finance && <>
        <p className="mt-1 text-xs text-soft">{finance.cut.source} · {stamp(finance.cut.asOf)}</p>
        {finance.status!=="reported" && finance.warning && <p className="mt-2">{finance.warning}</p>}
        <Movements finance={finance}/>
      </>}
      {check && <SourceCheck check={check}/>}
      <ContractActions id={contract.id} canOpen={canOpen}/>
    </>}
  </aside>;
}
