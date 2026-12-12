"use client";
import {useMemo,useState} from "react";
import {Minus,Plus,Network} from "lucide-react";
import {Button} from "./ui/button";
import {pesos} from "@/lib/dossier-visuals";
import type {ContractNetwork} from "@/lib/contract-network";
const types={entity:"Entidad contratante",provider:"Proveedor",contract:"Contrato"};
const relation={contracts:"Entidad contrata",awarded:"Contrato adjudicado a",profile:"Otro contrato del perfil"};
export function ContractGraph({network}:{network:ContractNetwork}) {
  const [selected,setSelected]=useState(network.root);
  const [zoom,setZoom]=useState(1);
  const layout=useMemo(()=>{
    const columns=["entity","contract","provider"] as const;
    const groups=columns.map(kind=>network.nodes.filter(n=>n.kind===kind));
    const height=Math.max(290,...groups.map(g=>g.length*48+56));
    const position=new Map<string,{x:number;y:number}>();
    groups.forEach((g,i)=>g.forEach((n,j)=>position.set(n.id,{x:[125,420,715][i],y:(j+1)*height/(g.length+1)})));
    return {height,position};
  },[network]);
  const current=network.nodes.find(n=>n.id===selected)??network.nodes.find(n=>n.id===network.root)!;
  const linked=network.edges.filter(e=>e.from===current.id||e.to===current.id);
  return <section className="mt-6 border-t pt-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Network className="size-5" aria-hidden/>Red de contratación</h2><p className="text-xs text-muted-foreground">{network.nodes.length} nodos · {network.edges.length} relaciones documentadas · {network.asOf.slice(0,10)}</p></div>
      <div className="flex items-center gap-1"><Button variant="outline" size="icon" aria-label="Alejar grafo" disabled={zoom<=0.8} onClick={()=>setZoom(z=>Math.max(.8,z-.2))}><Minus/></Button><Button variant="outline" size="icon" aria-label="Acercar grafo" disabled={zoom>=1.8} onClick={()=>setZoom(z=>Math.min(1.8,z+.2))}><Plus/></Button><Button variant="ghost" size="sm" onClick={()=>{setZoom(1);setSelected(network.root);}}>Restablecer</Button></div>
    </div>
    <div className="my-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span>Cuadrado: entidad</span><span>Rectángulo: contrato</span><span>Círculo: proveedor</span><span>Línea discontinua: historial del perfil</span></div>
    <div className="overflow-auto rounded-xl border bg-muted/30">
      <svg className="block" style={{width:Math.max(660,840*zoom),maxWidth:"none",height:layout.height*zoom}} viewBox={`0 0 840 ${layout.height}`} role="group" aria-label="Grafo de contratos y entidades; selecciona un nodo">
        {network.edges.map((e,i)=>{const a=layout.position.get(e.from)!,b=layout.position.get(e.to)!;return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.from===selected||e.to===selected?"#174b40":"#aebdb7"} strokeWidth={e.from===selected||e.to===selected?2:1} strokeDasharray={e.kind==="profile"?"5 4":undefined}/>})}
        {network.nodes.map(n=>{const p=layout.position.get(n.id)!;const active=current.id===n.id;const primary=n.id===network.root;return <g key={n.id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-label={types[n.kind]+" · "+n.label} aria-pressed={active} className="cursor-pointer" onClick={()=>setSelected(n.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(n.id);}}}>
          {n.kind==="provider"?<circle r="18" fill={active?"#174b40":"#dbece5"} stroke="#174b40"/>:n.kind==="entity"?<rect x="-18" y="-18" width="36" height="36" rx="4" fill={active?"#174b40":"#e4eae7"} stroke="#174b40"/>:<rect x="-103" y="-16" width="206" height="32" rx="7" fill={active?"#174b40":primary?"#c8e3d8":"#fff"} stroke={primary?"#174b40":"#aebdb7"} strokeWidth={primary?2:1}/>}
          {n.kind==="contract"?<text textAnchor="middle" dy="4" fontSize="11" fill={active?"white":"#192c27"}>{n.label}</text>:<><text textAnchor="middle" dy="4" fontSize="10" fill={active?"white":"#174b40"}>{n.kind==="entity"?"E":"P"}</text><text textAnchor="middle" y="32" fontSize="10" fill="#192c27">{n.label.length>25?n.label.slice(0,24)+"…":n.label}</text></>}
          <title>{n.label}</title></g>})}
      </svg>
    </div>
    <div className="mt-3 rounded-lg border p-3 text-sm" aria-live="polite">
      <p className="text-xs text-muted-foreground">{types[current.kind]}</p><p className="font-semibold break-words">{current.label}</p>
      {current.kind==="contract"&&<p>{pesos(current.amount)??"Importe no disponible en esta captura"}{current.date?" · "+current.date:""}</p>}
      <ul className="mt-2 divide-y">{linked.map((e,i)=>{const other=network.nodes.find(n=>n.id===(e.from===current.id?e.to:e.from))!;return <li key={i} className="py-1.5"><button className="text-left font-medium text-primary underline" onClick={()=>setSelected(other.id)}>{relation[e.kind]} · {other.label}</button><p className="text-xs text-muted-foreground">{e.evidence}</p></li>})}</ul>
    </div>
    <details className="mt-3 text-sm"><summary>Consultar relaciones como lista</summary><ul className="mt-2 space-y-1">{network.edges.map((e,i)=><li key={i}>{network.nodes.find(n=>n.id===e.from)?.label} — {relation[e.kind]} — {network.nodes.find(n=>n.id===e.to)?.label}</li>)}</ul></details>
    <p className="mt-3 text-xs text-muted-foreground">{network.source}. {network.coverage} Subcontratos: sin evidencia disponible en esta consulta.</p>
  </section>;
}
