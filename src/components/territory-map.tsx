"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronRight, LocateFixed, ListFilter, Scan, Layers3, Search, Map as AtlasIcon, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { explorerHref, mapParams, publicId } from "@/lib/explorer";
import { parseFilters } from "@/lib/filters";
import { MapLibreView } from "./maplibre-view";
import { contextFrame } from "@/lib/map-geojson";
import "./territory.css";
import { cop, number, place } from "@/lib/format";
import { key } from "@/lib/territory";
import {isNeedMetric,needValue,type NeedsData} from "@/lib/needs";

import type { MapEvidence } from "@/lib/map-coordination";
import type { CoverageRow } from "@/lib/territorial-coverage";
import type { Summary } from "@/lib/queries";
import { bins, compareTerritories, mapColor, mapValues, mapLayer, metrics, view, type Geometry, type MapRow, type Metric, type Shape } from "@/lib/map-values";

const NeedsPanel = dynamic(() => import("./needs-panel").then(m => m.NeedsPanel), {
  loading: () => <p role="status" className="text-xs text-soft">Cargando indicadores…</p>,
});

type Props = { signals?: MapEvidence; coverage?: readonly CoverageRow[]; rows: MapRow[]; summary: Summary; source?: string; onSelect?: (name: string) => void; scope?: string | null };
const label = (shape: Shape) => place(shape.name);
const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2, minimumIntegerDigits:1 });
const fmt = (n: number | null | undefined, m: Metric, exact = false) => n == null || !Number.isFinite(n) ? "Sin datos"
  : m === "contracts" ? number(n) : isNeedMetric(m) || m === "signals" ? decimal.format(n) + "%"
  : exact ? "$" + decimal.format(n) : cop(n);
// Keep country + two recent departments. Decoded polygons and names are
// weakly keyed by these immutable geometry objects, never by user filters.
const files = new Map<string, Geometry>();
const needsFiles = new Map<string,{data:NeedsData;until:number}>();
const alphabetic = new Intl.Collator("es-CO", { sensitivity:"base" });
const control = "h-9 min-w-0 max-w-full rounded-md border border-input bg-card px-2 text-sm text-ink";
type Point = { code: string; x: number; y: number };
const sources = { "croma-public":"Croma · SECOP", "clickhouse-direct":"SECOP · ClickHouse", "clickhouse-demo":"Simulación" };

export function TerritoryMap({ signals, rows, summary, source, scope = "27", onSelect, coverage }: Props) {
  const router = useRouter();
  const input = useSearchParams();
  const params = mapParams(new URLSearchParams(input));
  const [hover, setHover] = useState<Point>();
  const [q, setQ] = useState("");
  const [sheet, setSheet] = useState(false);
  const [restore, setRestore] = useState(0);
  const [loaded, setLoaded] = useState<{ layer: string; geo?: Geometry; context?: Geometry }>();
  const [retry, setRetry] = useState(0);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [needed, setNeeded] = useState(false);
  const city = params.get("divipola") ?? "";
  const filter = key(input.get("municipio"));
  const dept = params.get("mapa") ?? "";
  const choice = params.get("capa") ?? "";
  const metric = Object.hasOwn(metrics, choice) ? String(choice) as Metric : "amount";
  const evidenceLayer = metric === "signals";
  const contextual = isNeedMetric(metric);
  // Contract data covers one department. Start where users can actually
  // compare municipalities; the national view remains an explicit URL.
  const layer = /^(co|\d{2})$/.test(dept) ? String(dept) :
    evidenceLayer && !signals?.municipality ? "co" : scope ?? "co";
  const zoom = params.get("encuadre") === "1";
  const active = /^\d{5}$/.test(city) && city.startsWith(layer) ? city : "";
  const camera = params.get("vista") ?? "";
  const [lng, lat, scale] = camera.split(",").map(Number);
  const viewport = /^-?\d+(\.\d{1,5})?,-?\d+(\.\d{1,5})?,\d+(\.\d{1,5})?$/.test(camera) &&
    lng >= -85 && lng <= -63 && lat >= -8 && lat <= 18 && scale >= 1 && scale <= 14 ? camera : undefined;


  useEffect(() => {
    if (!container || needed) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNeeded(true);
    }, { rootMargin: "340px" });
    observer.observe(container);
    return () => observer.disconnect();
  }, [container, needed]);

  useEffect(() => {
    if (!needed) return;
    const abort = new AbortController();
    async function load(code: string) {
      const cached = files.get(code);
      if (cached) {
        files.delete(code);
        files.set(code,cached);
        return cached;
      }
      const result = await fetch("/territorios/" + code + ".json", { signal: abort.signal, priority: code===layer ? "high" : "low" });
      if (!result.ok) throw new Error("Sin geometría");
      const geo = await result.json() as Geometry;
      if (!geo.features?.length || geo.box.length !== 4) throw new Error("Límites incompletos");
      if (abort.signal.aborted) return geo;
      files.set(code, geo);
      if (files.size > 3) {
        for (const code of files.keys()) {
          if (code !== "co") { files.delete(code); break; }
        }
      }
      return geo;
    }
    Promise.all([load(layer), layer !== "co" ? load("co").catch(()=>undefined) : undefined])
      .then(([geo,context]) => { if (!abort.signal.aborted) setLoaded({ layer, geo, context }); })
      .catch(() => { if (!abort.signal.aborted) setLoaded({ layer }); });
    return () => abort.abort();
  }, [layer, needed, retry]);

  const [showCensus, setShowCensus] = useState(false);
  const loadCensus = needed && (contextual || showCensus);
  const [needs,setNeeds]=useState<{layer:string;data?:NeedsData;error?:boolean}|null>(null);
  const [needsRetry,setNeedsRetry]=useState(0);
  useEffect(()=>{
    if (!loadCensus) return;
    const abort=new AbortController();
    async function loadNeeds() {
      const cached=needsFiles.get(layer);
      if (cached&&cached.until>Date.now()) return cached.data;
      const response=await fetch("/api/v1/necesidades?territorio="+layer,{signal:abort.signal});
      if (!response.ok) throw Error("DANE");
      const data=await response.json() as NeedsData;
      if (!abort.signal.aborted) {
        needsFiles.set(layer,{data,until:Date.now()+300000});
        const first=needsFiles.keys().next().value;
        if (needsFiles.size>4 && first) needsFiles.delete(first);
      }
      return data;
    }
    loadNeeds().then(data=>{if(!abort.signal.aborted)setNeeds({layer,data});})
      .catch(()=>{if(!abort.signal.aborted)setNeeds({layer,error:true});});
    return()=>abort.abort();
  },[layer,loadCensus,needsRetry]);
  const baseline=needs?.layer===layer?needs.data:undefined;
  const geo = loaded?.layer === layer ? loaded.geo : undefined;
  const national = layer === "co";
  const context = loaded?.layer===layer ? loaded.context : undefined;
  const [scaleMap,dx,dy] = geo && context ? contextFrame(geo,context) : [1,0,0];
  const shapes = useMemo(() => new Map(geo?.features.map(s => [s.code,s])), [geo]);
  const procurement = useMemo(() => mapValues(geo?.features ?? [], rows, summary, layer, scope), [geo, rows, summary, layer, scope]);
  const data = useMemo(() => {if(isNeedMetric(metric)){return new Map((baseline?.records??[]).map(r=>[r.code,{[metric]:needValue(r,metric)}]));}return mapLayer(metric, geo?.features ?? [], procurement, signals);},[geo,metric,procurement,signals,baseline]);
  const { max, count } = useMemo(() => {
    let max = 0, count = 0;
    for (const row of data.values()) {
      const value = row[metric];
      if (value != null && Number.isFinite(value)) { max = Math.max(max, value); count++; }
    }
    return { max, count };
  }, [data,metric]);
  // An alphabetical directory is stable when the user changes metric. Never
  // turn a change in amounts or coverage into a new implicit selection.
  const places = useMemo(() => [...shapes.values()].sort((a,b) => alphabetic.compare(a.name,b.name)),[shapes]);
  const names = useMemo(() => {
    const term = key(q);
    if (!term) return places;
    return places.filter(s => key(s.name).includes(term) || s.code.startsWith(term));
  }, [places,q]);
  const selected = shapes.get(active) ?? (national ? shapes.get(scope ?? "") :
    filter ? places.find(s => key(s.name) === filter) : undefined) ??
    (procurement.has(layer + "001") ? shapes.get(layer + "001") : undefined) ??
    places.find(s => procurement.has(s.code)) ?? places[0];
  const value = selected && data.get(selected.code);
  const compared = shapes.get(params.get("comparar") ?? "");
  const comparedValues = selected && compared && compareTerritories(data, metric, selected.code, compared.code);
  const detail = hover && shapes.get(hover.code);
  const current = context?.features.find(s => s.code === layer);
  const title = current ? label(current) : layer === "27" ? "Chocó" : "Departamento " + layer;
  const sourceName = contextual ? "DANE · CNPV/IPM" : sources[source as keyof typeof sources] ?? "SECOP";
  const period = contextual ? "2018 · línea base" :
    summary.first_date && summary.last_date ? summary.first_date + " a " + summary.last_date : "Sin fecha de firma";
  const catalog = coverage?.find(r => r.code === (national ? selected?.code : layer));

  function update(fields: Record<string,string>, replace = false) {
    const search = new URLSearchParams(location.search);
    const url = new URL(explorerHref(parseFilters(search), search, publicId(search.get("id") ?? "") ? search.get("id")! : ""),location.origin);
    if (search.get("panel") === "mapa") url.searchParams.set("panel","mapa");
    url.hash = location.hash;
    for (const [k, v] of Object.entries(fields)) {
      if (v) url.searchParams.set(k,v); else url.searchParams.delete(k);
    }
    if (url.href !== location.href) {
      if (replace) history.replaceState(null, "", url);
      else history.pushState(null, "", url);
    }
  }
  function navigate(next: string, code = "", mode = metric) {
    const change = next !== layer;
    update({ mapa:next, divipola:code, capa:mode, comparar:"", ...(change ? { vista:"", encuadre:"" } : {}) });
    setQ(""); setHover(undefined);
  }
  function switchMetric(mode: Metric) {
    if (mode === "ipm" && national) return navigate(selected?.code ?? "27", "", mode);
    if (mode === "signals" && !signals?.municipality) return navigate("co", "", mode);
    update({ mapa:layer, capa:mode, divipola:national ? "" : selected?.code ?? "" });
  }
  function choose(s: Shape) {
    if (national) navigate(s.code); else navigate(layer, s.code);
  }
  function chooseFromList(s: Shape) {
    setSheet(false);
    choose(s);
  }
  function chooseByCode(code: string) {
    const shape = shapes.get(code);
    if (shape) choose(shape);
  }
  function evidence(s: Shape) {
    setSheet(false);
    if (onSelect) return onSelect(key(s.name));
    const u = new URL(explorerHref(parseFilters(new URLSearchParams(location.search)), new URLSearchParams(location.search)),location.origin);
    u.searchParams.set("municipio", key(s.name));
    u.searchParams.set("divipola", s.code);
    u.searchParams.set("mapa", layer);
    u.searchParams.set("panel","expedientes");
    for (const k of ["comparar","id","cursor"]) u.searchParams.delete(k);
    router.push(u.pathname+u.search+"#hallazgos");
  }
  function tooltip(code: string, x=0, y=0) {
    setHover(code ? { code, x, y } : undefined);
  }

  const selectedCode = String(selected?.code ?? "");
  const compareOptions = useMemo(() => selectedCode && !national && !evidenceLayer
    ? places.filter(s => compareTerritories(data, metric, selectedCode, s.code)) : [], [selectedCode,national,evidenceLayer,places,data,metric]);
  const records = new URLSearchParams(input);
  const resultSearch = new URLSearchParams(explorerHref(parseFilters(records),records).split("?")[1] ?? "");
  resultSearch.set("panel","expedientes");
  const needsFailed = needs?.layer === layer && needs.error;
  const loadingMetric = contextual && !baseline && !needsFailed;
  const overview = context && <Button type="button" variant="ghost" className="atlas-overview"
    aria-label="Ver Colombia y cambiar de departamento" onClick={() => navigate("co")}>
    <svg aria-hidden viewBox={view(context.box)}>
      {context.features.map(s => <path key={s.code} d={s.d} fill={s.code === layer ? "var(--primary)" : "var(--border)"}
        stroke={s.code === layer ? "var(--primary)" : "var(--card)"} strokeWidth={s.code === layer ? 1 : 0.4}
        vectorEffect="non-scaling-stroke"/>)}
    </svg>
    <span>Colombia</span>
  </Button>;
  const panel = selected && <>
    <div className="flex items-center justify-between gap-2 text-xs text-soft">
      <span className="inline-flex items-center gap-2"><i aria-hidden className="size-2.5 rounded-[2px] border border-ink" style={{background:mapColor(value?.[metric],max)}}/>{national?"Departamento":"Municipio"}</span>
      <span className="font-mono tracking-wide">DANE {selected.code}</span>
    </div>
    <div className="flex items-baseline justify-between gap-2">
      <h3 key={selected.code} className="atlas-name font-serif text-3xl leading-tight font-bold tracking-tight text-ink">{label(selected)}</h3>
    </div>
    <div className="space-y-1" aria-live="polite">
      <p className="text-sm text-soft">{metrics[metric]}</p>
      <p className="break-words text-[clamp(1.15rem,1.7vw,1.6rem)] leading-tight font-semibold tracking-tight text-primary tabular-nums">{loadingMetric ? "Cargando…" : fmt(value?.[metric], metric, true)}</p>
      {loadingMetric ? null : value?.[metric] == null ? <p className="text-sm text-soft">
        {evidenceLayer ? "Sin evidencia suficiente en los expedientes destacados." :
          contextual ? "Sin medición municipal en esta vista." : catalog?.state === "error" ? "Error de consulta. No hay cifra verificable." : "Sin datos para el territorio y los filtros actuales."}
      </p> : evidenceLayer && signals ? <p className="text-sm">
        Peso evaluado: {signals.evaluated} de {signals.applicable}. Evidencia en {signals.withEvidence} de {signals.sample} expedientes destacados. No es un puntaje de riesgo.
      </p> : contextual ? <p className="text-sm text-soft">Línea base censal; no mide daños del sismo.</p>
        : <p className="text-sm text-soft">{metric === "contracts" ? fmt(value.amount,"amount",true) : fmt(value.contracts,"contracts")+(value.contracts===1?" contrato":" contratos")} · Sede de la entidad</p>}
    </div>
    {comparedValues && compared && <div className="atlas-name border-l-2 border-[#335cb2] pl-3 text-sm tabular-nums">
      <p className="flex items-center justify-between gap-2"><strong className="text-[#335cb2]">{label(compared)}</strong>
        <span>{fmt(comparedValues.second,metric,true)}</span></p>
      <p className="mt-1 text-xs text-soft">{label(selected)} menos {label(compared)}: <strong>{contextual ? decimal.format(comparedValues.difference)+" pp" : fmt(comparedValues.difference,metric,true)}</strong></p>
    </div>}
    <div className="flex flex-wrap items-center gap-2 empty:hidden">
      {national && <Button type="button" className="h-auto min-h-10 w-full justify-between px-4 text-wrap" onClick={() => {setSheet(false); choose(selected);}}>
        Ver {label(selected)} <ArrowRight aria-hidden/>
      </Button>}
      {evidenceLayer && !signals && source !== "clickhouse-demo" && <Link prefetch={false} className="text-sm font-semibold text-primary underline" onClick={() => setSheet(false)} href="/?emergencia=1&capa=signals&mapa=co#mapa">Consultar solo menciones de emergencia en Chocó</Link>}
      {evidenceLayer && signals && value && <Link prefetch={false} className="text-sm font-semibold text-primary underline" onClick={() => setSheet(false)} href={"/?"+resultSearch+"#hallazgos"}>Revisar expedientes destacados</Link>}
      {!national && layer !== scope && !contextual && !evidenceLayer && <Button type="button" variant="outline"
        className="h-10 w-full justify-between" onClick={() => switchMetric("water")}>Ver acceso al agua · 2018 <ArrowRight aria-hidden/></Button>}
      {!national && !!procurement.get(selected.code)?.contracts && <Button type="button" size="sm" className="h-auto min-h-10 w-full justify-between px-4 text-wrap" onClick={() => evidence(selected)}>
        Ver evidencia · {label(selected)} <ArrowRight aria-hidden/>
      </Button>}
    </div>
    {compareOptions.length > 0 && <div className="relative"><ArrowLeftRight aria-hidden className="pointer-events-none absolute top-2.5 left-3 size-4 text-soft"/><select aria-label="Comparar con otro municipio" className={control+" w-full pl-9"} value={comparedValues ? compared?.code : ""}
      onChange={e => update({divipola:selected.code, comparar:e.target.value, mapa:layer})}>
      <option value="">Comparar con otro municipio</option>
      {compareOptions.map(s => <option key={s.code} value={s.code}>{label(s)}</option>)}
    </select></div>}
    <div className="border-t border-line pt-2">
      <Button type="button" variant="ghost" aria-expanded={showCensus}
        className="h-9 w-full justify-between px-0 text-sm hover:bg-transparent hover:underline"
        onClick={() => setShowCensus(open => !open)}>
        Contexto censal · DANE 2018 <ChevronRight aria-hidden className={showCensus ? "rotate-90" : ""}/>
      </Button>
      {showCensus && (baseline ? baseline.records.some(row => row.code === selected.code)
        ? <NeedsPanel data={baseline} code={selected.code}/>
        : <p className="text-xs text-soft">Sin registro censal para este código.</p>
        : !needsFailed && <p role="status" className="text-xs text-soft">Cargando contexto censal…</p>)}
      {(showCensus || contextual) && needsFailed && <p role="status" className="text-xs text-soft">
        No fue posible cargar el contexto DANE. <Button size="sm" variant="outline" onClick={()=>setNeedsRetry(n=>n+1)}>Reintentar</Button>
      </p>}
    </div>
  </>;
  const list = <>
    <div className="flex justify-between gap-1 border-t border-line pt-3 text-xs text-soft">
      <span className="font-medium text-ink">{national?"Departamentos y Bogotá":"Municipios"}</span><span>{shapes.size} territorios</span>
    </div>
    <div className="relative"><Search aria-hidden className="pointer-events-none absolute top-2.5 left-3 size-4 text-soft"/><Input type="search" value={q} aria-label="Buscar territorio" placeholder={national ? "Departamento o código" : "Municipio o código"} onChange={e => setQ(e.target.value)}
        onKeyDown={e => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing || !key(q)) return;
          const match = names.length === 1 ? names[0] : names.find(s => s.code === key(q) || key(s.name) === key(q));
          if (match) chooseFromList(match);
        }} className="h-9 pl-9"/></div>
    <div className="mt-1 max-h-40 overflow-y-auto overscroll-contain">
      {names.map(s => <Button key={s.code} type="button" variant="ghost" aria-pressed={s.code === selected?.code}
        onClick={() => chooseFromList(s)} className="flex h-auto min-h-9 w-full justify-between gap-2 rounded-sm px-2 py-1.5 text-left font-normal whitespace-normal aria-pressed:bg-muted">
        <span className="inline-flex items-center gap-2"><i aria-hidden className="size-2.5 shrink-0 rounded-[2px] border border-ink/15" style={{background:mapColor(data.get(s.code)?.[metric],max)}}/>{label(s)}</span>
        <span className="shrink-0 text-xs text-soft tabular-nums">{loadingMetric ? "…" : fmt(data.get(s.code)?.[metric],metric)}</span>
      </Button>)}
      {!!q && !names.length && <p className="py-2 text-xs text-soft">Sin coincidencias.</p>}
    </div>
  </>;

  return <section id="mapa" ref={setContainer} aria-label="Mapa de contratación por sede" className="min-w-0 scroll-mt-2 text-ink">
    <div className="atlas overflow-hidden rounded-xl border border-line bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-2 text-sm sm:gap-4 sm:px-4 sm:py-2.5">
        <nav className="flex min-w-0 max-sm:max-w-40 items-center gap-1" aria-label="Niveles territoriales">
          <Button type="button" variant="ghost" size="sm" className="px-1 text-primary" onClick={() => navigate("co")}><AtlasIcon aria-hidden/> Colombia</Button>
          {!national && <><ChevronRight className="size-4 text-soft" aria-hidden/><span className="truncate">{title}</span></>}
        </nav>
        <div className="relative min-w-0 max-sm:flex-1 max-sm:basis-40"><Layers3 aria-hidden className="pointer-events-none absolute top-[10px] left-3 size-4 text-primary"/><select aria-label="Capa del mapa" className={control+" w-full pl-9"} value={metric} onChange={e => switchMetric(e.target.value as Metric)}>
          <optgroup label="Contratación">{(["amount","contracts","emergency_amount"] as const).map(m=><option key={m} value={m}>{metrics[m]}</option>)}</optgroup>
          <optgroup label="Necesidades estructurales · 2018"><option value="ipm">IPM municipal</option><option value="water">Sin acueducto (%)</option><option value="sewerage">Sin alcantarillado (%)</option><option value="electricity">Sin electricidad (%)</option><option value="internet">Sin internet (%)</option></optgroup>
          <option value="signals">Revisión · Cobertura de señales</option>
        </select></div>
        {!national && layer === scope && !contextual && !evidenceLayer && <span className="hidden text-sm font-medium tabular-nums xl:block">
          {number(summary.contracts)} {summary.contracts === 1 ? "contrato" : "contratos"} · {cop(summary.amount)}
        </span>}
        <span className="ml-auto hidden text-xs text-soft md:block"><strong className="font-medium text-ink">{sourceName}</strong> · {period}</span>
      </div>
      <div className="grid min-w-0 lg:grid-cols-[minmax(0,1fr)_minmax(320px,32%)]">
        <div className="relative atlas-canvas atlas-frame min-w-0 overflow-hidden bg-[#e6f1f2]">
          {geo ? <>
          <div className="relative min-h-0 overflow-hidden">
            {!interactive && <svg className="h-full w-full" role="group" aria-label={national ? "Colombia, seleccione un departamento" : title + ": seleccione un municipio"}
              viewBox={view(zoom && selected ? selected.box : geo.box)} onMouseLeave={() => setHover(undefined)}>
              {context && <g aria-hidden="true" pointerEvents="none" transform={"translate("+dx+" "+dy+") scale("+scaleMap+")"}>
                {context.features.map(s=><path key={s.code} d={s.d} fill="#f6f6ee" stroke="#becbc4" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>)}
              </g>}
              {geo.features.map(s => {
                const amount = data.get(s.code)?.[metric];
                const active = s.code === selected?.code, other = comparedValues && s.code === compared?.code;
                const over = s.code === hover?.code;
                return <path key={s.code} d={s.d} role="button" tabIndex={0} aria-label={label(s)+" · "+fmt(amount, metric,true)} aria-pressed={active}
                  onClick={() => choose(s)} onFocus={() => tooltip(s.code,10,45)} onBlur={() => tooltip("")}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(s); } }}
                  onMouseEnter={e => tooltip(s.code,e.nativeEvent.offsetX,e.nativeEvent.offsetY)} fillRule="evenodd" vectorEffect="non-scaling-stroke"
                  className="cursor-pointer focus-visible:stroke-signal" fill={mapColor(amount,max)}
                  stroke={active ? "#102e2a" : other ? "#335cb2" : over ? "#996519" : "#fff"} strokeWidth={active || other || over ? 2.5 : 0.9}/>;
              })}
            </svg>}
            <div className={interactive ? "absolute inset-0" : "invisible pointer-events-none absolute inset-0"}>
              <MapLibreView key={layer} geo={geo} context={context} data={data} metric={metric} max={max}
                label={national ? "Colombia" : title} selected={selected?.code} compared={comparedValues ? compared?.code : undefined} hovered={hover?.code}
                focus={zoom ? selected : undefined} restore={restore} camera={viewport}
                onCamera={vista => update({vista,encuadre:""},true)} onHover={tooltip} onSelect={chooseByCode} onReady={setInteractive}/>
            </div>
            <div className="atlas-tools absolute top-3 left-3 flex items-center divide-x divide-line rounded-lg border border-line bg-card shadow-xs">
              <Button variant="ghost" size="sm" type="button" className="h-9 text-xs" onClick={() => { setRestore(r => r+1); update({vista:"", encuadre:""}); }}>
                <Scan aria-hidden/> <span className="max-sm:sr-only">Encuadrar</span></Button>
              {!national && selected && <Button variant="ghost" size="sm" type="button" className="h-9 text-xs"
                onClick={() => update({divipola:selected.code,encuadre:zoom ? "" : "1",vista:""})}>
                <LocateFixed aria-hidden/> {zoom ? "Ver departamento" : "Acercar"}</Button>}
            </div>
            {overview}
            {hover && detail && <div role="tooltip" className="pointer-events-none absolute z-10 w-56 max-w-[95%] rounded-md border border-line bg-card px-3 py-2 text-xs shadow-sm"
              style={{left:"clamp(6px,"+(hover.x+14)+"px,100% - 230px)",top:"clamp(6px,"+(hover.y+10)+"px,100% - 126px)"}}>
              <div className="flex justify-between gap-2"><strong>{label(detail)}</strong><span className="font-mono text-soft">{detail.code}</span></div>
              <p className="mt-1 text-soft">{metrics[metric]}</p>
              <p className="text-base font-semibold tracking-tight tabular-nums">{fmt(data.get(detail.code)?.[metric],metric,true)}</p>
              <p className="mt-1 border-t border-line pt-1 text-soft">{sourceName} · {period}</p>
            </div>}
          </div>
          <div role="group" aria-label="Leyenda del mapa" className="atlas-legend text-xs leading-4 text-soft">
        {loadingMetric ? <span role="status">Consultando DANE…</span> : <>
        <span className="font-semibold text-ink">{count} de {shapes.size} con datos</span>
        <span><i className="mr-1 inline-block size-2.5 bg-[#d1dbd8]"/>Sin datos</span>
        {count === 1 && selected && value?.[metric] != null ? <span>
          <i className="mr-1 inline-block size-2.5 border border-ink/20" style={{background:mapColor(value[metric],max)}}/>{label(selected)} · {fmt(value[metric], metric)}
        </span> : <>
        {count > 0 && <span><i className="mr-1 inline-block size-2.5 border border-soft bg-[#f8faf9]"/>0</span>}
        {bins(max,metric).map(b => <span key={b.color} title={"> "+fmt(b.lower,metric,true)+" y ≤ "+fmt(b.upper,metric,true)}>
          <i className="mr-1 inline-block size-2.5" style={{background:b.color}}/>≤ {fmt(b.upper,metric)}</span>)}
        </>}
        </>}
      </div>

          </> : <div className="row-span-2 grid h-full place-items-center text-sm" role="status">
            {loaded?.layer === layer ? <Button variant="outline" type="button" onClick={() => setRetry(r=>r+1)}>No cargó el mapa. Reintentar</Button> : <span className="workspace-placeholder inline-flex items-center gap-2 text-soft"><AtlasIcon aria-hidden className="size-5"/> Cargando cartografía…</span>}
          </div>}
        </div>
        <aside aria-label="Detalle territorial" className="atlas-frame hidden min-w-0 space-y-3 overflow-y-auto border-l border-line p-5 lg:block">
          {geo ? <>{panel}{list}</> : loaded?.layer !== layer && <div aria-hidden className="workspace-placeholder space-y-4">
            <div className="h-3 w-2/5 bg-muted"/><div className="h-8 w-3/4 bg-muted"/>
            <div className="h-6 w-4/5 bg-muted"/><div className="h-10 bg-muted"/>
          </div>}
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 lg:hidden">
        <p className="w-full text-xs text-soft md:hidden">{sourceName} · {period}</p>
        <div className="flex w-full min-w-0 flex-wrap items-baseline justify-between gap-2 text-sm" aria-live="polite">
          <strong>{selected && label(selected)}</strong><span className="font-medium tabular-nums">{!selected || loadingMetric ? "…" : fmt(value?.[metric],metric,true)}</span>
        </div>
        {national && selected && <Button size="sm" className="h-10" type="button" onClick={() => choose(selected)}>Ver {label(selected)}</Button>}
        {!national && selected && !!procurement.get(selected.code)?.contracts && <Button size="sm" className="h-10" type="button" onClick={() => evidence(selected)}>Ver evidencia</Button>}
        <Dialog open={sheet} onOpenChange={setSheet}>
          <DialogTrigger render={<Button size="sm" className="h-10" disabled={!geo} variant="outline" type="button"/>}><ListFilter aria-hidden/>Lista y detalle</DialogTrigger>
          <DialogContent className="top-auto bottom-0 left-0 max-h-[84dvh] w-full max-w-full translate-x-0 translate-y-0 overflow-y-auto rounded-b-none sm:max-w-full">
            <DialogTitle>{national ? "Departamentos" : title}</DialogTitle><DialogDescription>{sourceName} · {period}</DialogDescription>
            {panel}{list}
          </DialogContent>
        </Dialog>
      </div>
    </div>
    <p className="mt-1.5 text-[11px] leading-4 text-soft">
      Compras: sede de la entidad en Chocó, no lugar de ejecución.{" "}
      Límites simplificados <a className="underline" href="https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/MapServer">MGN 2025</a>, Departamento Administrativo Nacional de Estadística - DANE: <a className="underline" href="https://www.dane.gov.co/">www.dane.gov.co</a> · <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
    </p>
    <noscript>Activa JavaScript para consultar el mapa y su listado por territorio.</noscript>
  </section>;
}
