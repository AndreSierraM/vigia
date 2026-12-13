"use client";

import { useRef, useState } from "react";
import { ArrowRight, ChevronRight, Building2, BriefcaseBusiness, FileText, List, Network, RotateCcw } from "lucide-react";
import type { ContractNetwork, NetworkEdge, NetworkNode } from "@/lib/contract-network";
import { pesos, when } from "@/lib/dossier-visuals";
import { Button } from "./ui/button";
import "./contract-graph.css";
import { ContractInspector } from "./contract-inspector";

type Props = { network: ContractNetwork; availableIds?: string[] };
type Branch = { actor: NetworkNode; contract: NetworkNode; edge: NetworkEdge };

const verbs = { contracts: "Contrata", awarded: "Adjudicado a", profile: "Figura en el perfil de" };
const PAGE = 5;

function branchesOf(network: ContractNetwork) {
  const nodes = new Map(network.nodes.map(node => [node.id, node]));
  const branches: Branch[] = [];
  for (const edge of network.edges) {
    const first = nodes.get(edge.from), last = nodes.get(edge.to);
    const [actor, contract] = edge.kind === "contracts" ? [first, last] : [last, first];
    if (!actor || actor.kind === "contract" || contract?.kind !== "contract") continue;
    branches.push({ actor, contract, edge });
  }
  return branches.sort((a, b) => (b.contract.date ?? "").localeCompare(a.contract.date ?? "") ||
    a.contract.id.localeCompare(b.contract.id));
}

function party(node: NetworkNode) { return node.kind === "entity" ? "Entidad" : "Proveedor"; }

function Actor({ node, count, onSelect }: { node: NetworkNode; count: number; onSelect: () => void }) {
  const Icon = node.kind === "entity" ? Building2 : BriefcaseBusiness;
  const unresolved = node.partyStatus === "unresolved";
  return <button type="button" onClick={onSelect} aria-label={"Explorar " + party(node).toLowerCase() + ": " + node.label}
    className="money-actor">
    <span className="money-role"><Icon aria-hidden size={16}/>{party(node)}</span>
    <span className="font-semibold leading-snug">{node.label}</span>
    <span className="money-explore">
      {unresolved ? "Identidad no resuelta" : count === 1 ? "Ver 1 contrato" : "Ver " + count + " contratos"}
      <ChevronRight aria-hidden size={15}/>
    </span>
  </button>;
}

// Only actual one-hop links, never a speculative supplier-to-supplier edge.
function Connections({ node, rows, select }: { node: NetworkNode; rows: Branch[]; select: (row: Branch) => void }) {
  if (!rows.length || node.partyStatus === "unresolved") return null;
  return <div className="money-forks">
    <p>{node.kind === "entity" ? "Misma entidad" : "Mismo proveedor"}</p>
    {rows.slice(0, 2).map(row => <button key={row.contract.id + row.edge.kind} type="button"
      data-profile={row.edge.kind === "profile"} onClick={() => select(row)}>
      <span>
        <span className="block font-medium">{row.contract.label}</span>
        <span className="block text-xs text-soft">{row.edge.kind === "profile" ? "Historial del perfil" :
          (pesos(row.contract.amount) ? "Contratado: " + pesos(row.contract.amount) : when(row.contract.date) ?? "Sin fecha")}</span>
      </span>
      <ChevronRight size={15} aria-hidden/>
    </button>)}
  </div>;
}

function Connection({ branch, selected, onSelect }: {
  branch: Branch; selected: boolean; onSelect: () => void;
}) {
  const { actor, contract, edge } = branch;
  const kind = verbs[edge.kind];
  const path = edge.kind === "contracts" ? actor.label + " contrata " + contract.label :
    contract.label + " " + kind.toLowerCase() + " " + actor.label;
  return <button type="button" aria-pressed={selected} aria-label={"Ver vínculo: " + path} onClick={onSelect}
    className="money-link" data-profile={edge.kind === "profile"}>
    <span>{kind}</span>
    <span aria-hidden className="money-wire">
      <span className={"grow border-t " + (edge.kind === "profile" ? "border-dashed border-soft" : "border-primary")}/>
      <ArrowRight className="size-4"/>
    </span>
  </button>;
}

function Neighbors({ actor, rows, currentId, select }: {
  actor: NetworkNode; rows: Branch[]; currentId: string; select: (branch: Branch) => void;
}) {
  const [kind, setKind] = useState("");
  const [year, setYear] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const date = (row: Branch) => when(row.contract.date) ? row.contract.date!.slice(0,4) : "Sin fecha";
  const years = [...new Set(rows.map(date))];
  const kinds = [...new Set(rows.map(r => r.edge.kind))];
  const filtered = rows.filter(r => (!year || date(r) === year) && (!kind || r.edge.kind === kind));
  const shown = filtered.slice(0,limit);
  return <>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <p className="mr-auto text-soft" role="status">{shown.length} de {filtered.length} en la muestra</p>
      {kinds.length > 1 && <select className="min-h-10 rounded-md border bg-card px-2" aria-label="Relación"
        value={kind} onChange={e=>{setKind(e.target.value);setLimit(PAGE);}}>
        <option value="">Toda relación</option>
        {kinds.map(k=><option key={k} value={k}>{k==="profile" ? "Historial del perfil" : "Adjudicaciones"}</option>)}
      </select>}
      {years.length > 1 && <select className="min-h-10 rounded-md border bg-card px-2" aria-label="Año de firma"
        value={year} onChange={e=>{setYear(e.target.value);setLimit(PAGE);}}>
        <option value="">Toda fecha</option>
        {years.map(y=><option key={y} value={y}>{y}</option>)}
      </select>}
    </div>
    <ol className="ml-2 mt-2 border-l border-ring">
      {shown.map(row => <li key={row.contract.id + row.edge.kind} className="relative pl-5">
        <span aria-hidden className={"absolute top-1/2 left-0 w-4 border-t border-ring " + (row.edge.kind === "profile" ? "border-dashed" : "")}/>
        <button type="button" className="flex min-h-12 w-full flex-wrap items-center gap-x-2 border-b py-2 text-left text-[13px] hover:bg-muted"
          aria-label={"Ver contrato " + row.contract.label} onClick={()=>select(row)}>
          <FileText className="size-4 text-primary" aria-hidden/><span className="font-medium text-primary">{row.contract.label}</span>
          {row.contract.id===currentId && <span className="text-xs text-soft">Actual</span>}
          <span className="ml-auto text-xs text-soft">{row.edge.kind==="profile" ? "Perfil · " : ""}{when(row.contract.date) ?? "Sin fecha"}</span>
        </button>
      </li>)}
    </ol>
    {filtered.length === 0 && <p className="py-3">Sin coincidencias para estos filtros.</p>}
    {rows.length===1 && <p className="py-2 text-soft">Sin otros contratos de {actor.kind === "entity" ? "esta entidad" : "este proveedor"} en esta muestra.</p>}
    {shown.length < filtered.length && <Button type="button" className="mt-3" variant="outline" onClick={()=>setLimit(limit+PAGE)}>Mostrar más</Button>}
  </>;
}

export function ContractGraph({ network, availableIds }: Props) {
  const [id, setId] = useState(network.root);
  const [actor, setActor] = useState<NetworkNode|null>(null);
  const [inspect, setInspect] = useState<Branch|null>(null);
  const [list, setList] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const all = branchesOf(network);
  const current = network.nodes.find(n => n.id === id && n.kind==="contract");
  if (!current) return <p role="alert">Esta red no identifica el contrato de origen.</p>;
  const rows = all.filter(r=>r.contract.id===id);
  const forActor = (node: NetworkNode) => all.filter(r=>r.actor.id===node.id);
  const expandable = rows.some(row=>forActor(row.actor).length>1);
  const same = rows.find(r=>all.some(s=>s.contract.id===network.root && s.actor.id===r.actor.id));
  const entity = rows.find(r=>r.actor.kind==="entity");
  const provider = rows.find(r=>r.actor.kind==="provider");
  const related = (row: Branch) => forActor(row.actor).filter(other => other.contract.id !== id);
  const select = (row: Branch) => jump(row.contract.id, row);

  const jump = (target: string, selection: Branch|null=null) => {
    setId(target); setActor(null); setInspect(selection);
    heading.current?.focus();
  };
  function relate(row: Branch|undefined, label: string, reverse = false) {
    if (!row) return <span className="money-missing">{label} sin identificar en esta consulta.</span>;
    const node = <Actor node={row.actor} count={forActor(row.actor).length} onSelect={()=>{
      setActor(row.actor);setInspect(null);heading.current?.focus();
    }}/>;
    const link = <Connection branch={row} selected={inspect?.edge===row.edge}
      onSelect={()=>{
        setInspect(row);
        if (detail.current && detail.current.getBoundingClientRect().top > window.innerHeight - 180) {
          detail.current.focus();
        }
      }}/>;
    return reverse ? <>{link}{node}</> : <>{node}{link}</>;
  }
  return <section aria-label="Red de contratación" className="money-graph min-w-0 border-t py-3 text-[13px]">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 tabIndex={-1} ref={heading} className="min-w-0 scroll-mt-20 text-base font-semibold wrap-anywhere">
        {actor ? "Contratos de " + actor.label : "Ruta del contrato"}
      </h3>
      <div className="flex flex-wrap items-center gap-1">
        {!actor && <Button type="button" variant="ghost" size="sm" className="min-h-10" aria-pressed={list}
          onClick={()=>setList(!list)}>{list ? <Network aria-hidden/> : <List aria-hidden/>}{list ? "Ver red" : "Ver lista"}</Button>}
        <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={()=>jump(network.root)}><RotateCcw aria-hidden/>Volver al origen</Button>
      </div>
    </div>
    <div className="money-layout">
      <div className="money-stage">
        {actor ? <Neighbors actor={actor} rows={forActor(actor)} currentId={id} select={select}/> :
          <>
            <div className="money-route" data-list={list}>
              {relate(entity,"Entidad")}
              <button type="button" aria-label={"Ver contrato " + current.label} aria-pressed={!inspect}
                onClick={()=>setInspect(null)} className="money-contract">
                <span className="money-role"><FileText aria-hidden size={16}/>Contrato</span>
                <span className="font-semibold leading-snug">{current.label}</span>
                <span className="text-xs">{when(current.date) ?? "Firma sin fecha"}</span>
              </button>
              {relate(provider,"Proveedor",true)}
            </div>
            {!list && expandable && <div className="money-branches">
              {entity && <Connections node={entity.actor} rows={related(entity)} select={select}/>}
              {provider && <Connections node={provider.actor} rows={related(provider)} select={select}/>}
            </div>}
            {id !== network.root && same && <p className="mt-2 font-medium">
              {same.actor.kind==="entity" ? "Comparten entidad contratante. Esto no acredita un vínculo entre los proveedores." :
                "La referencia y el contrato de origen figuran bajo el mismo proveedor."}
            </p>}
            <p className="mt-2 text-xs leading-5 text-soft">Pulsa una flecha para ver la fuente. Las líneas discontinuas indican referencias del perfil.</p>
            {!expandable && <p className="mt-2 text-soft">Sin otros contratos vinculados en esta muestra.</p>}
          </>}
      </div>
      <div tabIndex={-1} ref={detail} className="money-detail">
        <ContractInspector key={id} contract={current} actor={actor} branch={inspect} network={network}
        canOpen={id!==network.root && !!availableIds?.includes(id)}/>
      </div>
    </div>
    <p className="mt-3 border-t pt-3 text-xs leading-5 text-soft">
      {network.source} · Corte: {when(network.asOf) ?? "sin fecha"}.{" "}
      {network.truncated || network.neighborCount == null ? "Muestra parcial · Total desconocido. " : ""}
      {network.coverage} Sin evidencia de subcontratación.
    </p>
  </section>;
}
