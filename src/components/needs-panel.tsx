"use client";
import {deprivationLabels,needValue,type NeedsData} from "@/lib/needs";
const n=(v:number|null)=>v===null?"Sin dato":v.toLocaleString("es-CO");
const pct=(v:number|null)=>v===null?"Sin dato":v.toLocaleString("es-CO",{maximumFractionDigits:1})+"%";
export function NeedsPanel({data,code}:{data:NeedsData;code:string}){
 const r=data.records.find(x=>x.code===code);if(!r)return null;
 const items=[["Agua","water"],["Alcantarillado","sewerage"],["Electricidad","electricity"],["Internet","internet"]] as const;
 return <section className="rounded-lg border bg-card p-3 space-y-3 text-sm">
 <div><h4 className="font-semibold">Necesidades estructurales</h4><p className="text-xs text-muted-foreground">DANE · medición 2018. No corresponde a daños de 2026.</p></div>
 <div className="grid grid-cols-2 gap-2"><div><p className="text-xs text-muted-foreground">Población censada</p><strong className="tabular-nums">{n(r.population)}</strong></div><div><p className="text-xs text-muted-foreground">Hogares</p><strong className="tabular-nums">{n(r.households)}</strong></div><div><p className="text-xs text-muted-foreground">Menores de 10</p><strong>{n(r.under10)}</strong></div><div><p className="text-xs text-muted-foreground">60 años o más</p><strong>{n(r.over60)}</strong></div></div>
 <p className="text-xs font-medium">Viviendas sin servicio · de {n(r.occupied)} ocupadas</p>
 {items.map(([label,k])=>{const v=needValue(r,k);return <div key={k}><div className="flex justify-between gap-1 text-xs"><span>{label}</span><span>{n(r[k])} · {pct(v)}</span></div>{v!==null&&<div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:v+"%"}}/></div>}</div>})}
 {r.ipm!==null&&<div className="border-t pt-2"><p>IPM <strong>{pct(r.ipm)}</strong> · cabecera {pct(r.urban)} · rural {pct(r.rural)}</p>{r.urban!==null&&r.rural!==null&&<p className="text-xs text-muted-foreground">Brecha rural–cabecera: {(r.rural-r.urban).toLocaleString("es-CO",{maximumFractionDigits:1})} pp</p>}</div>}
 {!!r.deprivations.length&&<details><summary className="cursor-pointer font-medium">15 privaciones del IPM</summary><div className="mt-2 space-y-1">{data.codes.map((k,i)=><div key={k} className="flex justify-between gap-2 text-xs"><span>{deprivationLabels[k]??k}</span><strong>{pct(r.deprivations[i]?.[0]??null)}</strong></div>)}</div></details>}
 <p className="text-xs text-muted-foreground">{data.coverage}</p><p className="text-xs text-muted-foreground">{data.source} · CNPV {data.censusAsOf.slice(0,10)} · IPM {data.ipmAsOf.slice(0,10)}</p><a href="https://portal.gestiondelriesgo.gov.co/pae" target="_blank" rel="noreferrer" className="text-xs font-medium text-primary underline">Consultar plan de recuperación UNGRD</a>
 </section>;
}
