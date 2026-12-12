import { Suspense } from "react";
import Link from "next/link";
import { mapEvidence } from "@/lib/map-coordination";
import { TerritoryMap } from "@/components/territory-map";
import { dossierContext, selectedContract } from "@/lib/dossier-context";
import { DossierPanel } from "@/components/dossier-panel";
import { contractNetwork } from "@/lib/contract-network-server";
import { explorerHref, publicId } from "@/lib/explorer";
import { publicCoverage } from "@/lib/territorial-coverage";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { eventCatalog } from "@/lib/emergency";
import { PrintButton } from "./verify";
import { Preventive } from "@/components/preventive";
import { Button } from "@/components/ui/button";
import { ArrowUp, CircleHelp, TriangleAlert, Database, Map as MapIcon, List, BookOpen } from "lucide-react";
import { loadStats, preparedFilters, dossier, filterError, paramsFromPage, publicContract, sourceMetadata } from "./data";
import { Bars } from "@/components/bars";
import { ExplorerPanel, Filters, RecordLink, ResultsLink } from "@/components/filters";
import { Municipalities } from "@/components/municipalities";
import { Weeks } from "@/components/weeks";
import { cop, number, percent, sentence, place } from "@/lib/format";
import { toSearch, type Filters as FilterValue } from "@/lib/filters";
import { validateAggregateFilters } from "@/lib/aggregate-cache";
import { facets as loadFacets, type Facets } from "@/lib/queries";
import { publicDashboard, usesSharedCroma } from "@/lib/public-croma";
import { dataSource } from "@/lib/observatory";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
async function load(filters: FilterValue, softFallback: boolean) {
  try {
    const {data,facets} = usesSharedCroma() ? await publicDashboard(filters,f=>loadStats(f,{softFallback}))
      : await Promise.all([loadStats(filters),loadFacets(filters).catch(() => ({municipalities:[],kinds:[]}))])
        .then(([data,facets])=>({data,facets}));
    const safe:Facets = { municipalities:[],kinds:[] };
    for (const field of ["municipality","kind"] as const) {
      const slot = field === "municipality" ? "municipalities" : "kinds";
      for (const item of facets[slot]) {
        if (!item.value || validateAggregateFilters({...filters,[field]:item.value},dataSource()) || !Number.isFinite(item.contracts)) continue;
        safe[slot].push({value:item.value,label:item.value,contracts:item.contracts});
      }
    }
    return {data,facets:safe};
  } catch { return null; }
}

function Brand() {
  return <Link href="/" prefetch={false} aria-label="Vigía, inicio" className="flex items-center gap-2 hover:no-underline!">
    <svg aria-hidden viewBox="0 0 36 32" className="w-8 text-primary" fill="none" stroke="currentColor" strokeWidth="2.8">
      <path d="M2 4h6l10 23L28 4h6M3 13l9 15M33 13l-9 15"/>
      <circle cx="18" cy="9" r="4" fill="currentColor" stroke="none"/>
    </svg>
    <span className="font-serif text-3xl leading-none font-bold tracking-[-.065em]">Vigía</span>
  </Link>;
}

type Snapshot = ReturnType<typeof load>;
type View = { filters: FilterValue; source: string; origin: string; id: string; invalid: string | null;
  base: string; retry: string; request: Snapshot; analysis: ReturnType<typeof analyze>; showRecords: boolean };

async function Source({ request, origin, label }: { request: Snapshot; origin: string; label: string }) {
  const data = (await request)?.data;
  const capture = data?.cache.capturedAt;
  const date = capture && new Date(capture).toLocaleDateString("es-CO", {
    timeZone:"America/Bogota",day:"numeric",month:"short",year:"numeric",
  });
  return <Popover>
    <PopoverTrigger render={<Button type="button" variant="ghost" className="px-1 text-xs font-normal text-soft xl:px-0"/>}>
      <Database aria-hidden/>{label}
      <span className="hidden tabular-nums sm:inline">{date ? "· Captura "+date : "· Sin captura"}</span>
      <span className="underline underline-offset-2">Fuente</span>
    </PopoverTrigger>
    <PopoverContent align="end" className="p-4 leading-relaxed">
      <PopoverTitle>{origin}</PopoverTitle>
      <p>Contratos por sede desde el sismo del 10 de agosto de 2026. Una mención no demuestra que el contrato responda a la emergencia.</p>
      {capture && <p>Captura: {capture.slice(0,19).replace("T"," ")} UTC. La fuente no informa su última actualización.</p>}
      <a href="#metodologia" className="underline">Ver metodología y fuentes</a>
    </PopoverContent>
  </Popover>;
}

function SourceAlert({data,origin}: {data: NonNullable<Awaited<Snapshot>>["data"]; origin: string}) {
  if (!data.cache.originFailed && !data.cache.originSlow) return null;
  return <p role={data.cache.originSlow ? "status" : "alert"} className={"my-2 border-l-2 px-3 text-[13px] " +
    (data.cache.originSlow ? "border-ring text-soft" : "border-signal text-signal")}>
      {!data.cache.originSlow && <TriangleAlert aria-hidden className="mr-1 inline size-4"/>}
      <strong>{data.cache.originSlow ? "La fuente está tardando" : "Fuente no disponible"} · {data.cache.state === "backup" ? "Captura pública de respaldo" : "Última consulta guardada"}.</strong>{" "}
      {origin}, {data.cache.capturedAt.slice(0,19).replace("T"," ")} UTC. No son datos en vivo.
      {data.cache.state === "backup" && " Solo totales y referencias: sin filtros, menciones de emergencia o Quibdó por separado."}
    </p>;
}

function LoadingMap({label}: {label:string}) {
  return <div role="status" className="mt-2 rounded-md border bg-card text-sm text-soft">
    <div className="flex h-[53px] items-center gap-2 border-b px-3"><MapIcon className="size-4" aria-hidden/>Contratación por sede</div>
    <div className="grid h-[clamp(280px,42svh,420px)] place-items-center bg-muted px-4 text-center lg:h-[clamp(415px,54dvh,680px)]">
      Consultando contratos y municipios en {label}…
    </div>
    <p className="border-t px-3 py-2 text-xs">Puedes buscar un tema mientras llega la información.</p>
  </div>;
}

// Start both supporting reads as soon as the aggregate resolves, including
// while an explicitly requested dossier is loading its evidence.
async function analyze(request: Snapshot, filters: FilterValue, source: string, query: string) {
  const data = (await request)?.data;
  return Promise.all([
    source !== "clickhouse-demo" && !query && data && !data.cache.originFailed && !data.cache.originSlow
      ? publicCoverage().catch(()=>[]) : [],
    data ? mapEvidence(data,filters.municipality,source).catch(()=>null) : null,
  ]);
}

async function Results({ request, analysis, filters, source, origin, invalid, base, retry, id, showRecords }: View) {
  const [loaded,[coverage,signals]] = await Promise.all([request,analysis]);
  const data = loaded?.data;
  const s = data?.summary;
  return <>
    {!id && data && <SourceAlert data={data} origin={origin}/>}
      {!loaded || !data || !s ? <section id="hallazgos" role="alert" className="my-5 border-y py-5 text-sm">
        <h2 className="font-semibold">{invalid ?? "No pudimos consultar la fuente."}</h2>
        <p className="my-2 text-soft">El verificador sigue disponible en modo de prueba.</p>
        {invalid ? <Link href={base} className="underline">Quitar filtros</Link> : <a href={retry} className="underline">Volver a consultar</a>}
      </section> : s.contracts === 0 ? <p id="hallazgos" className="my-4 border-y py-5 text-sm" role="status"><CircleHelp aria-hidden className="mr-1 inline size-4"/>No hay contratos para estos filtros. Quita un filtro o busca otro término.</p> : <>
          <div className="mt-2">
            <TerritoryMap coverage={coverage} signals={signals} source={source} rows={data.municipalities} summary={s}/>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-t py-3 text-[13px] leading-relaxed text-soft">
            <p><strong className="font-medium text-ink">{filters.municipality ? place(filters.municipality) + ", Chocó" : "Chocó"}</strong>
              {" · "}{number(s.entities)} entidades.{" "}
              {s.emergency_contracts > 0 ? number(s.emergency_contracts)+" contratos mencionan una emergencia. El texto por sí solo no confirma relación con el sismo."
                : "Sin menciones de emergencia en esta consulta."}
            </p>
            {signals && signals.withEvidence > 0 && <a href="#hallazgos" className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4">
              Revisar evidencia disponible
            </a>}
          </div>
          <ExplorerPanel anchor="hallazgos" active={showRecords}>
          {data.cache.originSlow ? <ResultsLink href={base} className="text-primary underline">Consultar expedientes en la fuente</ResultsLink> : <>
          <section className="border-t border-ink pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight">Expedientes{filters.municipality && " de "+place(filters.municipality)}</h2>
              <a href="#explorar" className="inline-flex items-center gap-1 text-sm font-medium text-primary"><ArrowUp aria-hidden className="size-4"/>Mapa</a>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-soft">
              {number(s.contracts)} contratos de {number(s.entities)} entidades por {cop(s.amount)} COP.{" "}
              {s.amount > 0 && percent(s.direct_amount,s.amount)+" del monto en contratación directa. "}
            </p>
            <p className="mt-1 mb-4 text-[13px] text-soft">
              {data.largest.length ? (data.largest.length < s.contracts ? "Muestra parcial" : "Expedientes disponibles")+": "+data.largest.length+" de "+number(s.contracts)+". " : "Sin expedientes disponibles. "}
              La fuente devuelve hasta 12 por valor, sin paginación. Contratado no equivale a pagado.
            </p>
            <div className="hidden grid-cols-[7rem_minmax(0,2fr)_minmax(0,1fr)_10rem_9rem] gap-5 border-y py-2 text-xs font-medium text-soft md:grid" aria-hidden>
              <span>Firma</span><span>Objeto e identificador</span><span>Entidad y modalidad</span><span className="text-right">Contratado · COP</span><span/>
            </div>
            <div className="divide-y border-b">{data.largest.map(raw => {
              const row = publicContract(raw);
              return <article className="grid gap-x-5 gap-y-1 py-3 text-[13px] leading-relaxed wrap-anywhere max-md:grid-cols-[1fr_auto] md:grid-cols-[7rem_minmax(0,2fr)_minmax(0,1fr)_10rem_9rem] md:items-baseline" key={row.id}>
                <p className="text-soft tabular-nums">{row.sign_date || "Sin fecha"}</p>
                <div className="max-md:col-span-2">
                  <h3 className="text-sm font-medium">{sentence(row.object,190) || "Objeto no disponible"}</h3>
                  <p className="mt-1 font-mono text-xs text-soft">{row.id}</p>
                  {row.is_emergency && <p className="mt-1 text-signal"><TriangleAlert aria-hidden className="mr-1 inline size-4"/>Mención de emergencia</p>}
                </div>
                <div className="text-soft max-md:col-span-2">
                  {row.entity && <p>{sentence(row.entity,90)}</p>}<p>{row.kind}</p>
                </div>
                <p className="text-right text-sm font-semibold tabular-nums max-md:col-start-2 max-md:row-start-1">${number(row.value)}</p>
                <div className="max-md:col-span-2 md:text-right"><RecordLink filters={filters} id={row.id}/></div>
              </article>;
            })}</div>
          </section>
          <details className="border-b py-4">
            <summary className="font-medium">Series semanales, modalidades y municipios</summary>
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <section><h3 className="mb-4 font-medium">Contratación por semana</h3><Weeks weeks={data.weeks}/></section>
              <section><h3 className="mb-4 font-medium">Modalidades</h3><Bars items={data.modalities.map(row=>({key:row.kind,label:row.kind,detail:number(row.contracts)+" contratos",value:row.amount,display:cop(row.amount)}))}/></section>
            </div>
            <div className="mt-5"><Municipalities rows={data.municipalities}/></div>
          </details>
          </>}
          </ExplorerPanel>
        </>}
  </>;
}

export default async function Page({searchParams}:Readonly<{searchParams:SearchParams}>) {
  const params = paramsFromPage(await searchParams);
  const invalid = filterError(params);
  const filters = preparedFilters(invalid ? new URLSearchParams() : params);
  const source = dataSource();
  const query = toSearch(filters);
  // Share one read per navigation. Only an explicit dossier needs the record
  // before rendering so the verifier never receives an unverified reference.
  const request = invalid ? Promise.resolve(null) : load(filters,params.size === 0);
  const analysis = analyze(request,filters,source,query);
  const id = !invalid && publicId(params.get("id") ?? "") ? params.get("id")! : "";
  const loaded = id ? await request : null;
  const data = loaded?.data;
  const meta = data && sourceMetadata(data);
  const demo = source === "clickhouse-demo";
  const label = demo ? "Simulación" : source === "croma-public" ? "Croma" : "ClickHouse";
  const origin = demo ? "ClickHouse · datos simulados" : source === "croma-public" ? "Croma · datos públicos compartidos" : "ClickHouse · base propia";
  const facets = request.then(result=>result?.facets ?? {municipalities:[],kinds:[]});
  const selected = id && data ? await selectedContract(id,data,filters).catch(()=>undefined) : undefined;
  const { supplier, investigation } = selected ? await dossierContext(selected.id,demo) : {supplier:null,investigation:null};
  const detail = selected && meta && dossier(selected, investigation?.asOf ?? supplier?.asOf ?? meta.consultedAt, supplier?.sanctions,investigation);
  const base = explorerHref(filters,params);
  const nav = explorerHref(filters,params,id);
  const exportParams = new URLSearchParams(query);
  if (id) exportParams.set("id",id);
  const Heading = detail ? "h2" : "h1";

  return <main className="mx-auto max-w-[1720px] px-3.5 pb-8 sm:px-6 lg:px-9">
    {!invalid && !query && !id && !params.has("mapa") && !params.has("capa") &&
      <link rel="preload" href="/territorios/co.json" as="fetch" crossOrigin="anonymous"/>}
    <ResultsLink className="sr-only focus:not-sr-only" href={nav}>Ir a la evidencia</ResultsLink>
    <header className="flex flex-wrap items-center justify-between gap-x-5 border-b border-ink py-2 sm:py-3">
      <Brand/>
      <nav className="flex items-center gap-4 text-[13px] font-medium max-md:order-3 max-md:mt-1 max-md:w-full max-md:justify-between md:mr-auto md:ml-3 md:gap-6"
        aria-label="Navegación principal">
        <a className="inline-flex items-center gap-1.5 py-2" href="#explorar"><MapIcon className="size-4" aria-hidden/>Mapa</a>
        <ResultsLink className="inline-flex items-center gap-1.5 py-2" href={nav}><List className="size-4" aria-hidden/>Expedientes</ResultsLink>
        <a className="inline-flex items-center gap-1.5 py-2" href="#metodologia"><BookOpen className="size-4" aria-hidden/>Método</a>
      </nav>
      <Preventive context={selected?.id}/>
    </header>
    {data && <SourceAlert data={data} origin={origin}/>}
    {detail && meta && <DossierPanel detail={detail} origin={origin} supplier={supplier} investigation={investigation} network={network}
      consultedAt={meta.consultedAt} backHref={base+"#hallazgos"} exportHref={"/api/v1/passport?"+exportParams.toString()}>
      <PrintButton/>
    </DossierPanel>}
    {params.has("id") && !detail && (!id || loaded) && <p id="expediente" role="status" className="my-4 border-l-2 border-signal px-3 text-sm">
      {!id ? "El ID no tiene un formato válido." : "El expediente no está en la selección disponible con esos filtros."}{" "}
      <ResultsLink href={base} className="underline">Ver resultados</ResultsLink>
    </p>}
    <section id="explorar" className="scroll-mt-4 xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:items-center xl:gap-x-8 xl:pt-3">
      <div className="flex items-center justify-between gap-1 py-1.5 sm:py-2 xl:block xl:py-0">
        <Heading className="flex flex-wrap items-baseline gap-x-3 text-base font-semibold tracking-tight sm:text-xl">
          <span className="hidden sm:inline">Contratación pública</span>
          <span className="sm:text-[13px] sm:font-normal sm:tracking-normal sm:text-soft">Sismo de Chocó · 10 ago 2026</span>
        </Heading>
        <Suspense fallback={<p className="flex h-8 items-center gap-1 text-xs text-soft"><Database className="size-4" aria-hidden/>{label} · Consultando</p>}>
          <Source request={request} label={label} origin={origin}/>
        </Suspense>
      </div>
      <Filters publicSearch={source==="croma-public"} demo={demo} id={id} value={filters} facets={facets}>
        <Suspense fallback={<LoadingMap label={label}/>}>
          <Results request={request} analysis={analysis} filters={filters} source={source} origin={origin} invalid={invalid}
            showRecords={!!query || !!id || ["vista","panel"].some(key=>params.getAll(key).length===1 && params.get(key)==="expedientes")}
            id={id} base={base} retry={nav}/>
        </Suspense>
      </Filters>
    </section>
    <ExplorerPanel anchor="metodologia">
    <section className="mt-4 space-y-2 border-t py-5 text-sm leading-relaxed text-soft [&_a]:underline">
      <h2 className="text-lg font-semibold text-ink">Metodología</h2>
      <p>{origin}. El piloto consulta contratación por sede en Chocó, no la ejecución nacional ni todos los recursos del desastre. La población y el IPM son referencias censales, no un conteo de afectados. El gris no significa cero.</p>
      <p>Una coincidencia textual orienta la revisión. Se contrasta fecha, objeto y evidencia del evento. La prioridad pondera solo señales disponibles; un dato ausente no equivale a riesgo bajo. Contrasta el expediente con su soporte antes de actuar.</p>
      <div className="flex flex-wrap gap-4">
        <a href={eventCatalog.quake2026.source}>Contexto del sismo</a>
        <a href="https://www.datos.gov.co/">Datos abiertos</a>
        <a href="https://www.dane.gov.co/">DANE</a>
        {!invalid && <a href={"/api/v1/stats?"+query}>Datos JSON</a>}
        <a href="https://github.com/AndreSierraM/vigia/issues">Solicitar corrección sin datos privados</a>
        <a href="https://github.com/croma-labs/croma-clickhouse">Plantilla Croma</a>
      </div>
      <a href="#explorar" className="inline-block py-2">Volver al mapa</a>
    </section>
    </ExplorerPanel>
  </main>;
}
