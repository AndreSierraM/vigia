"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapLibreView } from "./maplibre-view";
import { cop, number, place } from "@/lib/format";
import { key } from "@/lib/territory";
import type { MapDemo, MapEvidence } from "@/lib/map-coordination";
import type { Summary } from "@/lib/queries";
import { mapColor, mapValues, mapLayer, metrics, view, type Geometry, type MapRow, type Metric, type Shape } from "@/lib/map-values";

type Props = { demo?: MapDemo; signals?: MapEvidence; rows: MapRow[]; summary: Summary; source?: string; onSelect?: (name: string) => void; scope?: string | null };
const label = (shape: Shape) => place(shape.name);
const fmt = (n: number | null | undefined, m: Metric) => n == null ? "Sin datos"
  : m === "contracts" ? number(n) : m === "4w" ? number(n) + " L" : m === "ipm" || m === "signals" ? n.toFixed(1).replace(".", ",") + "%" : cop(n);
const base = "rounded-lg border border-[#c8d5cd] bg-white px-3 py-2 text-sm text-[#192c27] focus-visible:outline-2";
const files = new Map<string, Geometry>();

export function TerritoryMap({ demo, signals, rows, summary, source, scope = "27", onSelect }: Props) {
  const [layer, setLayer] = useState("co");
  const [metric, setMetric] = useState<Metric>("amount");
  const [active, setActive] = useState("");
  const [hover, setHover] = useState("");
  const [q, setQ] = useState("");
  const [zoom, setZoom] = useState(false);
  const [loaded, setLoaded] = useState<{ layer: string; geo?: Geometry }>();
  const [retry, setRetry] = useState(0);
  const [filter, setFilter] = useState("");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [needed, setNeeded] = useState(false);

  useEffect(() => {
    if (!container || needed) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNeeded(true);
    }, { rootMargin: "340px" });
    observer.observe(container);
    return () => observer.disconnect();
  }, [container, needed]);

  useEffect(() => {
    function sync() {
      const p = new URLSearchParams(location.search);
      const dept = p.get("mapa");
      const city = p.get("divipola") || "";
      const m = p.get("capa");
      setLayer(m === "4w" && !dept && demo?.executionCode ? demo.executionCode.slice(0, 2) : dept && /^\d{2}$/.test(dept) ? dept : dept === "co" ? "co" : p.has("municipio") ? scope ?? "co" : "co");
      setActive(/^\d{5}$/.test(city) ? city : "");
      setFilter(key(p.get("municipio")));
      setMetric(m && (m !== "4w" || demo?.executionCode) && Object.hasOwn(metrics, m) ? m as Metric : "amount");
      setQ(""); setZoom(false); setHover("");
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [scope, demo?.executionCode]);

  useEffect(() => {
    if (!needed) return;
    const abort = new AbortController();
    async function load() {
      const cached = files.get(layer);
      if (cached) return cached;
      const result = await fetch("/territorios/" + layer + ".json", { signal: abort.signal });
      if (!result.ok) throw new Error("Sin geometría");
      const geo = await result.json() as Geometry;
      if (!geo.features?.length || geo.box.length !== 4) throw new Error("Límites incompletos");
      files.set(layer, geo);
      return geo;
    }
    load().then(geo => { if (!abort.signal.aborted) setLoaded({ layer, geo }); })
      .catch(() => { if (!abort.signal.aborted) setLoaded({ layer }); });
    return () => abort.abort();
  }, [layer, needed, retry]);

  const geo = loaded?.layer === layer ? loaded.geo : undefined;
  const national = layer === "co";
  const procurement = useMemo(() => mapValues(geo?.features ?? [], rows, summary, layer, scope), [geo, rows, summary, layer, scope]);
  const simulated = metric === "4w";
  const evidenceLayer = metric === "signals";
  const data = useMemo(() => mapLayer(metric, geo?.features ?? [], procurement, signals, demo),
    [geo, metric, procurement, signals, demo]);
  const max = Math.max(0, ...Array.from(data.values(), d => d[metric] ?? 0));
  const names = (geo?.features ?? []).filter(s => key(s.name).includes(key(q)) || s.code.startsWith(q.trim()))
    .sort((a, b) => (data.get(b.code)?.[metric] ?? -1) - (data.get(a.code)?.[metric] ?? -1) || a.name.localeCompare(b.name, "es"));
  const selected = geo?.features.find(s => s.code === active)
    ?? geo?.features.find(s => !national && !simulated && filter && key(s.name) === filter) ?? names[0];
  const detail = geo?.features.find(s => s.code === hover) ?? selected;
  const value = detail && data.get(detail.code);
  const current = files.get("co")?.features.find(s => s.code === layer);
  const title = current ? label(current) : layer === "27" ? "Chocó" : "Departamento " + layer;

  function navigate(dept: string, city = "", mode = metric) {
    const url = new URL(location.href);
    url.searchParams.set("mapa", dept);
    if (city) url.searchParams.set("divipola", city); else url.searchParams.delete("divipola");
    url.searchParams.set("capa", mode);
    history.pushState(null, "", url);
    setQ(""); setActive(city); setHover(""); setZoom(false); setLayer(dept); setMetric(mode);
  }
  function switchMetric(mode: Metric) {
    if (mode === "4w" && demo?.executionCode) return navigate(demo.executionCode.slice(0, 2), demo.executionCode, mode);
    if (mode === "signals") return signals?.municipality
      ? navigate(signals.department, signals.municipality, mode) : navigate("co", "", mode);
    navigate(layer, simulated ? "" : active, mode);
  }
  function choose(s: Shape) {
    if (national) navigate(s.code); else navigate(layer, s.code);
  }
  function evidence(s: Shape) {
    if (onSelect) return onSelect(key(s.name));
    const u = new URL(location.href);
    u.searchParams.set("municipio", key(s.name));
    u.searchParams.set("divipola", s.code);
    u.searchParams.set("mapa", layer);
    u.hash = "hallazgos";
    location.assign(u);
  }

  return <section ref={setContainer} aria-label="Mapa de contratación por sede" className="space-y-3 text-[#192c27]">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" className={base} onClick={() => navigate("co")} type="button">Colombia</Button>
      {!national && <Button variant="outline" className={base} type="button" onClick={() => navigate(layer)}>{title}</Button>}
      {national && <Button variant="outline" className={base} type="button" onClick={() => navigate("27")}>Ver Chocó</Button>}
      {!national && selected && <Button variant="outline" type="button" className={base} onClick={() => setZoom(!zoom)}>{zoom ? "Ver departamento" : "Acercar"}</Button>}
      {demo && <Button variant="outline" type="button" className={base} onClick={() => switchMetric(simulated ? "amount" : "4w")}>
        {simulated ? "Salir de simulación" : "Simular 4W"}
      </Button>}
      <select aria-label="Capa del mapa" className={base + " min-w-0 max-w-full sm:ml-auto"} value={metric} onChange={e => switchMetric(e.target.value as Metric)}>
        {Object.entries(metrics).filter(([m]) => m !== "4w" || demo?.executionCode).map(([m, text]) => <option key={m} value={m}>{text}</option>)}
      </select>
    </div>
    {simulated && <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
      <strong>SIMULACIÓN 4W · Agua · Octubre de 2026.</strong> Cantidades ficticias, independientes de SECOP y de los filtros de compra.
      {demo?.executionCode && <Button variant="link" type="button" onClick={() => switchMetric("4w")}>Ver Quibdó</Button>}
    </div>}
    {evidenceLayer && <p className="text-sm text-soft">Porcentaje del peso de señales que se pudo evaluar en los expedientes destacados, no un puntaje de riesgo.
      {!national && !signals?.municipality && " Sin desglose municipal verificable en esta consulta."}
      {!signals && " Sin evidencia disponible en la muestra filtrada."}
      {!signals && source !== "clickhouse-demo" && <>{" "}<Link prefetch={false} className="underline" href="/?emergencia=1&capa=signals&mapa=co#explorar">Consultar solo menciones de emergencia en Chocó</Link>.</>}</p>}
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(230px,1fr)]">
      <div className="rounded-2xl border border-[#d4dfd7] bg-[#f1f5ef] p-3">
        {geo ? <div className="relative h-80 w-full sm:h-[390px]">
          <svg className={interactive ? "hidden" : "h-full w-full"} aria-hidden={interactive} role="group" aria-label={national ? "Colombia, seleccione un departamento" : title + ": seleccione un municipio"}
          viewBox={view(zoom && selected ? selected.box : geo.box)} onMouseLeave={() => setHover("")}>
          {geo.features.map(s => {
            const amount = data.get(s.code)?.[metric];
            const target = s.code === detail?.code;
            const desc = label(s) + " · " + fmt(amount, metric);
            return <path key={s.code} d={s.d} role="button" tabIndex={0} aria-label={desc}
              onClick={() => choose(s)} onFocus={() => setHover(s.code)} onBlur={() => setHover("")}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(s); } }}
              onMouseEnter={() => setHover(s.code)} fillRule="evenodd" vectorEffect="non-scaling-stroke"
              className="cursor-pointer focus-visible:stroke-[#d07811]" fill={mapColor(amount,max)}
              stroke={target ? "#b9570e" : "#ffffff"} strokeWidth={target ? 2.6 : 0.85}>
              <title>{desc}</title>
            </path>;
          })}
        </svg>
          <div className={interactive ? "absolute inset-0" : "invisible pointer-events-none absolute inset-0"}>
            <MapLibreView key={layer} geo={geo} data={data} metric={metric} max={max}
              label={national ? "Colombia" : title} highlighted={detail?.code} focus={zoom ? selected : undefined}
              onHover={setHover} onSelect={choose} onReady={setInteractive} />
          </div>
        </div> : <div className="grid h-80 place-items-center text-sm" role="status">
          {loaded?.layer === layer ? <Button variant="outline" type="button" className={base} onClick={() => setRetry(r => r + 1)}>No cargó el mapa. Reintentar</Button> : "Cargando cartografía…"}
        </div>}
        <div className="flex flex-wrap gap-3 text-xs">
          <span><i className="mr-1 inline-block size-3 rounded-sm bg-[#d8deda]" />Sin datos</span>
          <span><i className="mr-1 inline-block size-3 rounded-sm border border-[#a2b4aa] bg-[#f7f8f5]" />0</span>
          {max > 0 && <span>Menor <span className="mx-1 inline-flex" aria-hidden>{["#b4dbbc","#69b599","#2c876e","#134f43"].map(color =>
            <i key={color} className="h-3 w-5" style={{backgroundColor:color}} />)}</span> {fmt(max,metric)}</span>}
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="rounded-xl bg-[#174b40] p-4 text-white" aria-live="polite">
          <div className="text-xs opacity-85">{detail ? "DANE " + detail.code : "DIVIPOLA 2025"}</div>
          <p className="mt-1 text-lg font-medium">{detail ? label(detail) : "Colombia"}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{fmt(value?.[metric],metric)}</p>
          {simulated && <strong className="text-xs">SIMULACIÓN · Brecha de agua</strong>}
          {!value ? <p className="mt-1 text-xs opacity-90">Sin cobertura en este corte. El gris no representa cero.</p>
            : simulated && demo ? <p className="mt-1 text-sm">La ONG entregó {demo.delivered} de {demo.required} L. La alcaldía propone {demo.proposal} L.
              {" "}Quedan {demo.gap} L por cubrir. La propuesta no cuenta como entrega.</p>
            : evidenceLayer && signals ? <p className="mt-1 text-sm">
              Peso evaluado: {signals.evaluated} de {signals.applicable}. Hay evidencia en {signals.withEvidence} de {signals.sample} expedientes destacados.
            </p>
            : value.contracts != null && value.amount != null && <p className="mt-1 text-xs opacity-90">
              {number(value.contracts)} contratos · {cop(value.amount)}</p>}
          {value?.population ? <p className="mt-1 text-xs">Población: {number(value.population)} · IPM: {fmt(value.ipm,"ipm")}</p> : null}
        </div>
        {simulated && demo && selected?.code === demo.executionCode && <details className="rounded-lg border border-line p-3 text-sm">
          <summary className="cursor-pointer font-medium">Revisar la propuesta simulada</summary>
          <p className="mt-2">{demo.reason}</p>
          <p>Proponer {demo.gap} L en vez de {demo.proposal} L. {demo.revised}</p>
        </details>}
        {evidenceLayer && <a className="block text-sm underline" href="#hallazgos">Revisar expedientes destacados</a>}
        {!national && selected && data.get(selected.code)?.contracts ? <Button variant="outline" type="button" className={base + " w-full font-medium"} onClick={() => evidence(selected)}>
          Ver evidencia · {label(selected)}
        </Button> : null}
        <Input className={base + " w-full"} value={q} type="search" aria-label="Buscar territorio" placeholder={national ? "Buscar departamento o código" : "Buscar municipio o código"} onChange={e => {setQ(e.target.value);setZoom(false);}}/>
        <div className="max-h-44 overflow-auto rounded-lg border border-[#d4dfd7]">
          {names.map(s => <Button variant="ghost" key={s.code} type="button" onClick={() => choose(s)} aria-pressed={s.code === selected?.code}
            className="flex h-auto w-full justify-between gap-2 rounded-none whitespace-normal border-b border-[#e1e7e2] px-3 py-2 text-left text-sm hover:bg-[#e2eee6] aria-pressed:bg-[#dcece3]">
            <span>{label(s)}</span><span className="shrink-0 tabular-nums">{fmt(data.get(s.code)?.[metric],metric)}</span>
          </Button>)}
          {geo && !names.length && <p className="p-3 text-sm">Sin coincidencias.</p>}
        </div>
      </div>
    </div>
    <p className="text-xs leading-5 text-[#496158]">
      {!simulated && <>{source === "clickhouse-demo" ? "Simulación. " : ""}Sede de la entidad, no lugar de ejecución. {scope === "27" ? "Datos disponibles: Chocó. " : ""}
      {summary.first_date && summary.last_date ? "Firmas: " + summary.first_date + " a " + summary.last_date + ". " : ""}
      El IPM es municipal, no un promedio departamental. </>}Límites simplificados: <a className="underline" href="https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/MapServer">MGN 2025</a>, Departamento Administrativo Nacional de Estadística - DANE: <a className="underline" href="https://www.dane.gov.co/">www.dane.gov.co</a> · <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
    </p>
    <noscript>Consulta las cifras por municipio en la tabla territorial del observatorio.</noscript>
  </section>;
}
