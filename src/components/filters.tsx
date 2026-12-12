"use client";
import { toSearch, isFiltered, type Filters as Value } from "@/lib/filters";
import { place } from "@/lib/format";
import type { Facets } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function Filters({value,facets,children}: Readonly<{value:Value;facets:Facets;children:React.ReactNode}>) {
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  const control="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm";
  return <>
    <form key={toSearch(value)} className="mb-6 grid gap-3 rounded-xl border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto_auto]" action="/" method="get" onSubmit={event=>{
      event.preventDefault();
      const form=new FormData(event.currentTarget);
      const q=toSearch({q:String(form.get("q")??""),municipality:String(form.get("municipio")??""),kind:String(form.get("modalidad")??""),emergency:form.get("emergencia")==="1"});
      startTransition(()=>router.replace(q?"/?"+q:"/",{scroll:false}));
    }}>
      <input name="q" type="search" maxLength={120} aria-label="Buscar contratos" placeholder="Buscar contratos, entidades o proveedores" defaultValue={value.q} className={control}/>
      <select name="municipio" aria-label="Municipio" defaultValue={value.municipality} className={control}><option value="">Todos los municipios</option>{value.municipality&&!facets.municipalities.some(x=>x.value===value.municipality)&&<option value={value.municipality}>{place(value.municipality)}</option>}{facets.municipalities.map(x=><option key={x.value} value={x.value}>{place(x.label)} ({x.contracts})</option>)}</select>
      <select name="modalidad" aria-label="Modalidad" defaultValue={value.kind} className={control}><option value="">Todas las modalidades</option>{value.kind&&!facets.kinds.some(x=>x.value===value.kind)&&<option value={value.kind}>{value.kind}</option>}{facets.kinds.map(x=><option key={x.value} value={x.value}>{x.label} ({x.contracts})</option>)}</select>
      <label className="flex items-center gap-2 whitespace-nowrap px-1 text-sm text-soft"><input type="checkbox" name="emergencia" value="1" defaultChecked={value.emergency} className="size-4 accent-[#174b40]"/> Solo emergencia</label>
      <div className="flex gap-2"><button type="submit" disabled={pending} className="h-10 rounded-lg bg-[#174b40] px-4 text-sm font-semibold text-white disabled:opacity-60">{pending?"Buscando…":"Buscar"}</button>{isFiltered(value)&&<button type="button" onClick={()=>startTransition(()=>router.replace("/",{scroll:false}))} className="text-xs underline">Limpiar</button>}</div>
    </form><div aria-busy={pending} className={pending?"opacity-60 transition-opacity":"transition-opacity"}>{children}</div>
  </>;
}
