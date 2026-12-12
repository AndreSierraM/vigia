import { Suspense } from "react";
import Link from "next/link";
import { mapEvidence } from "@/lib/map-coordination";
import { TerritoryMap } from "@/components/territory-map";
import { dossierContext, selectedContract } from "@/lib/dossier-context";
import { DossierPanel } from "@/components/dossier-panel";
import { contractNetwork } from "@/lib/contract-network-server";
import { financialControls, financialSourceUrls } from "@/lib/public-financial-capture";
import { pesos } from "@/lib/dossier-visuals";
import { explorerHref, publicId, workspaceHref, workspaceView, type WorkspaceView } from "@/lib/explorer";
import { publicCoverage } from "@/lib/territorial-coverage";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { eventCatalog } from "@/lib/emergency";
import { PrintButton } from "./verify";
import { Preventive } from "@/components/preventive";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, CircleHelp, TriangleAlert, Database, Map as MapIcon } from "lucide-react";
import { loadStats, preparedFilters, dossier, filterError, paramsFromPage, publicContract, sourceMetadata } from "./data";
import { Bars } from "@/components/bars";
import { Filters, RecordLink, ResultsLink } from "@/components/filters";
import { Municipalities } from "@/components/municipalities";
import { Weeks } from "@/components/weeks";
import { cop, number, percent, sentence, place } from "@/lib/format";
import { toSearch, type Filters as FilterValue } from "@/lib/filters";
import { validateAggregateFilters } from "@/lib/aggregate-cache";
import { facets as loadFacets, type Facets } from "@/lib/queries";
import { publicDashboard, usesSharedCroma } from "@/lib/public-croma";
import { dataSource } from "@/lib/observatory";
import { WorkspaceNav } from "@/components/workspace-nav";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { LegacyWorkspaceLink } from "@/components/legacy-workspace-link";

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
type ReadView = { filters: FilterValue; source: string; origin: string; invalid: string | null;
  base: string; retry: string; request: Snapshot; view: Exclude<WorkspaceView,"metodo"> };

async function Source({ request, origin, label, method }: { request: Snapshot; origin: string; label: string; method: string }) {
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
      <Link href={method} prefetch={false} className="underline">Ver metodología y fuentes</Link>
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

async function analyze(request: Snapshot, filters: FilterValue, source: string, query: string) {
  const data = (await request)?.data;
  return Promise.all([
    source !== "clickhouse-demo" && !query && data && !data.cache.originFailed && !data.cache.originSlow
      ? publicCoverage().catch(()=>[]) : [],
    data ? mapEvidence(data,filters.municipality,source).catch(()=>null) : null,
  ]);
}

async function Results({ request, filters, source, origin, invalid, base, retry, view }: ReadView) {
  const loaded = await request;
  const data = loaded?.data;
  const s = data?.summary;
  if (!loaded || !data || !s) return <section id="hallazgos" role="alert" className="my-5 border-y py-5 text-sm">
    <h2 className="font-semibold">{invalid ?? "No pudimos consultar la fuente."}</h2>
    {invalid ? <Link href={base} prefetch={false} className="underline">Quitar filtros</Link> : <a href={retry} className="underline">Volver a consultar</a>}
  </section>;
  if (s.contracts === 0) return <p id="hallazgos" className="my-4 border-y py-5 text-sm" role="status">
    <CircleHelp aria-hidden className="mr-1 inline size-4"/>No hay contratos para estos filtros. Quita un filtro o busca otro tema.
  </p>;
  if (view === "mapa") {
    const [coverage, signals] = await analyze(request, filters, source, toSearch(filters));
    return <>
      <SourceAlert data={data} origin={origin}/>
      <div className="mt-2"><TerritoryMap coverage={coverage} signals={signals} source={source} rows={data.municipalities} summary={s}/></div>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-t py-3 text-[13px] leading-relaxed text-soft">
        <p><strong className="font-medium text-ink">{filters.municipality ? place(filters.municipality)+", Chocó" : "Chocó"}</strong>
          {" · "}{number(s.entities)} entidades. {s.emergency_contracts > 0
            ? number(s.emergency_contracts)+" contratos mencionan una emergencia. El texto por sí solo no confirma relación con el sismo."
            : "Sin menciones de emergencia en esta consulta."}</p>
        <ResultsLink href={base} className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4">
          Revisar evidencia disponible <ArrowUpRight aria-hidden className="size-4"/>
        </ResultsLink>
      </div>
    </>;
  }
  return <section id="hallazgos" className="mt-4 scroll-mt-16">
    <SourceAlert data={data} origin={origin}/>
          <section className="border-t border-ink pt-3">
            <h2 className="text-base font-semibold tracking-tight">{filters.municipality ? "Contratos en "+place(filters.municipality) : "Contratos de la consulta"}</h2>
            <p className="mt-1 text-sm leading-relaxed text-soft">
              {number(s.contracts)} contratos de {number(s.entities)} entidades por {cop(s.amount)} COP.{" "}
              {s.amount > 0 && percent(s.direct_amount,s.amount)+" del monto en contratación directa. "}
            </p>
            <p className="mt-1 mb-4 text-[13px] text-soft">
              {data.largest.length ? (data.largest.length < s.contracts ? "Muestra parcial" : "Expedientes disponibles")+": "+data.largest.length+" de "+number(s.contracts)+". " : "Sin expedientes disponibles. "}
              La fuente devuelve hasta 12 por valor, sin paginación. Contratado no equivale a pagado.
            </p>
            <div className="hidden grid-cols-[7rem_minmax(0,2fr)_minmax(0,1fr)_10rem_9rem] gap-5 border-y py-2 text-xs font-medium text-soft lg:grid" aria-hidden>
              <span>Firma</span><span>Objeto e identificador</span><span>Entidad y modalidad</span><span className="text-right">Contratado · COP</span><span/>
            </div>
            <div className="divide-y border-b">{data.largest.map(raw => {
              const row = publicContract(raw);
              return <article className="scroll-reveal grid gap-x-5 gap-y-1 py-3 text-[13px] leading-relaxed wrap-anywhere max-lg:grid-cols-[1fr_auto] lg:grid-cols-[7rem_minmax(0,2fr)_minmax(0,1fr)_10rem_9rem] lg:items-baseline" key={row.id}>
                <p className="text-soft tabular-nums">{row.sign_date || "Sin fecha"}</p>
                <div className="max-lg:col-span-2">
                  <h3 className="text-sm font-medium">{sentence(row.object,190) || "Objeto no disponible"}</h3>
                  <p className="mt-1 font-mono text-xs text-soft">{row.id}</p>
                  {row.is_emergency && <p className="mt-1 text-signal"><TriangleAlert aria-hidden className="mr-1 inline size-4"/>Mención de emergencia</p>}
                </div>
                <div className="text-soft max-lg:col-span-2">
                  {row.entity && <p>{sentence(row.entity,90)}</p>}<p>{row.kind}</p>
                </div>
                <p className="text-right text-sm font-semibold tabular-nums max-lg:col-start-2 max-lg:row-start-1">${number(row.value)}</p>
                <div className="max-lg:col-span-2 lg:text-right"><RecordLink filters={filters} id={row.id}/></div>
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
  </section>;
}

async function loadCase(request: Snapshot, id: string, filters: FilterValue, demo: boolean) {
  const data = (await request)?.data;
  const selected = id && data ? await selectedContract(id,data,filters).catch(()=>undefined) : undefined;
  if (!selected || !data) return null;
  const meta = sourceMetadata(data);
  const context = dossierContext(selected.id,demo);
  const links = new Map(data.largest.map(publicContract).filter(r=>r.id&&r.url).map(r=>[r.id,r.url]));
  let graphError = false;
  const [{supplier,investigation},network] = await Promise.all([
    context,
    demo ? null : contractNetwork(selected.id,context.then(c=>c.investigation),links).catch(()=>{graphError=true;return null;}),
  ]);
  return {selected,meta,supplier,investigation,network,graphError,availableIds:data.largest.map(r=>r.id).filter(publicId),
    detail:dossier(selected,investigation?.asOf ?? supplier?.asOf ?? meta.consultedAt,supplier?.sanctions,investigation)};
}

async function CaseView({ selected, id, origin, back, download }: {
  selected: ReturnType<typeof loadCase>; id: string; origin: string; back: string; download: string;
}) {
  const found = await selected;
  if (!found) return <section id="expediente" role="status" className="my-5 border-l-2 border-signal px-3 text-sm">
    <h1 className="mb-2 font-semibold">Expediente no disponible</h1>
    <p>{id ? "No se encontró el expediente en la muestra de estos filtros." : "El ID no tiene un formato válido."}</p>
    <ResultsLink href={back} className="underline">Ver resultados</ResultsLink>
  </section>;
  return <DossierPanel detail={found.detail} origin={origin} supplier={found.supplier} investigation={found.investigation}
    network={found.network} graphStatus={found.graphError?"error":"empty"} availableIds={found.availableIds} consultedAt={found.meta.consultedAt} backHref={back+"#hallazgos"} exportHref={download}><PrintButton/></DossierPanel>;
}

async function PurchaseAccess({ selected }: {selected: ReturnType<typeof loadCase>}) {
  return <Preventive context={(await selected)?.selected.id}/>;
}

function Method({ origin, dataUrl, map }: {origin:string;dataUrl:string;map:string}) {
  return <article id="metodologia" aria-labelledby="method-title" className="max-w-4xl space-y-8 pb-8 text-sm leading-relaxed text-soft">
    <header className="border-b border-ink pb-5">
      <p className="eyebrow">Notas de lectura · Piloto Chocó</p>
      <h1 id="method-title" className="mt-2 font-serif text-4xl font-bold leading-none tracking-tight text-ink">Cómo leer Vigía</h1>
      <p className="mt-3 max-w-prose text-base">Reúne contratación pública y contexto territorial para saber qué revisar. No emite dictámenes sobre contratos.</p>
    </header>
    <section className="scroll-reveal grid gap-1 border-b pb-5 sm:grid-cols-[3rem_1fr]">
      <p aria-hidden className="font-mono text-soft">01</p><div>
        <h2 className="text-lg font-semibold text-ink">Lo que muestra el mapa</h2>
        <p className="mt-2">{origin}. Los contratos se ubican por sede de la entidad, no por lugar de ejecución. El piloto cubre Chocó: no representa todos los recursos del sismo. El IPM de DANE es contexto censal, no un conteo de personas afectadas. Gris significa que no hay datos disponibles, no cero.</p>
      </div>
    </section>
    <section className="scroll-reveal grid gap-1 border-b pb-5 sm:grid-cols-[3rem_1fr]">
      <p aria-hidden className="font-mono text-soft">02</p><div>
        <h2 className="text-lg font-semibold text-ink">Cómo leer un expediente</h2>
        <p className="mt-2">El valor contratado, lo facturado y lo pagado son cifras distintas. Un contrato solo puede relacionarse con la emergencia si tiene soporte: una mención en el texto no basta. El puntaje depende de la cobertura de evidencia, no mide fraude.</p>
      </div>
    </section>
    <section className="scroll-reveal grid gap-1 border-b pb-5 sm:grid-cols-[3rem_1fr]">
      <p aria-hidden className="font-mono text-soft">03</p><div>
        <h2 className="text-lg font-semibold text-ink">Fuentes y correcciones</h2>
        <p className="mt-2">Cada vista de datos informa su fuente y corte. La fecha de firma no es la fecha de actualización. El verificador de compra es una simulación aparte: no modifica SECOP ni realiza pagos.</p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-medium text-primary [&_a]:underline">
          <li><a href={eventCatalog.quake2026.source}>Contexto del sismo</a></li>
          <li><a href="https://www.datos.gov.co/">Datos abiertos</a></li>
          <li><a href="https://www.dane.gov.co/">Cartografía DANE</a></li>
          <li><a href={dataUrl}>Datos de la consulta en JSON</a></li>
          <li><a href="https://github.com/AndreSierraM/vigia/issues">Solicitar una corrección</a></li>
        </ul>
      </div>
    </section>
    <details id="validacion-financiera" className="scroll-mt-16 border-b pb-4">
      <summary className="min-h-10 cursor-pointer font-medium text-ink">Cómo se evita contar dos veces la misma factura</summary>
      <div className="space-y-3">
        <p>Control de calidad externo al piloto de Chocó. Se contrastó un registro de Facturas con su referencia en el Plan de pagos. La presencia en ambas vistas no representa dos pagos.</p>
        {financialControls.filter(c=>c.status==="reported").slice(0,1).map(c=>{
          const entry=c.observations[0];
          if (!entry) return null;
          return <dl key={c.contractId} className="grid gap-2 rounded border bg-card p-3 sm:grid-cols-3">
            <div><dt>Contrato de control</dt><dd className="break-all font-medium text-ink">{c.contractId}</dd></div>
            <div><dt>Importe coincidente</dt><dd className="font-medium tabular-nums text-ink">{pesos(entry.invoiceTotal)??"Sin dato"} COP</dd></div>
            <div><dt>Estado en SECOP II</dt><dd className="font-medium text-ink">{entry.planStatus??"Sin dato"}</dd></div>
          </dl>;
        })}
        <p>No acredita un giro bancario ni el total del contrato. <a href={financialSourceUrls.invoices} className="underline">Facturas</a> · <a href={financialSourceUrls.plan} className="underline">Plan de pagos</a>.</p>
      </div>
    </details>
    <Link prefetch={false} href={map} className="inline-flex items-center gap-2 font-medium text-primary underline"><MapIcon aria-hidden className="size-4"/> Volver al mapa</Link>
  </article>;
}

export default async function Page({searchParams}:Readonly<{searchParams:SearchParams}>) {
  const params = paramsFromPage(await searchParams);
  const view = workspaceView(params);
  const dataParams = new URLSearchParams(params);
  if (view !== "expedientes") dataParams.delete("id");
  const invalid = filterError(dataParams);
  const filters = preparedFilters(invalid ? new URLSearchParams() : dataParams);
  const source = dataSource();
  const query = toSearch(filters);
  const demo = source === "clickhouse-demo";
  const label = demo ? "Simulación" : source === "croma-public" ? "Croma" : "ClickHouse";
  const origin = demo ? "ClickHouse · datos simulados" : source === "croma-public" ? "Croma · datos públicos compartidos" : "ClickHouse · base propia";
  const base = explorerHref(filters,params);
  const hrefs = {
    mapa: workspaceHref(base,"mapa"),
    expedientes: workspaceHref(base,"expedientes"),
    metodo: workspaceHref(base,"metodo"),
  };
  const hasId = view === "expedientes" && params.has("id");
  const maybeId = params.get("id") ?? "";
  const id = hasId && !invalid && publicId(maybeId) ? maybeId : "";
  const request = view === "metodo" || invalid ? Promise.resolve(null) : load(filters,view==="mapa" && params.size===0);
  const selected = id ? loadCase(request,id,filters,demo) : Promise.resolve(null);
  const facets = request.then(result=>result?.facets ?? {municipalities:[],kinds:[]});
  const exportParams = new URLSearchParams(query);
  if (id) exportParams.set("id",id);

  return <main className="mx-auto max-w-[1720px] px-3.5 pb-8 sm:px-6 lg:px-8">
    {view === "mapa" && !invalid && !params.has("mapa") &&
      <link rel="preload" href="/territorios/co.json" as="fetch" crossOrigin="anonymous"/>}
    <a className="sr-only focus:not-sr-only" href="#workspace">Ir al contenido</a>
    <header className="flex items-center justify-between gap-3 border-b border-ink py-2.5 sm:py-3">
      <Brand/>
      {id ? <Suspense fallback={<span role="status" className="text-xs text-soft">Consultando expediente…</span>}>
        <PurchaseAccess selected={selected}/></Suspense> : <Preventive/>}
    </header>
    {view === "mapa" && !params.has("panel") && <LegacyWorkspaceLink hrefs={hrefs}/>}
    <div className="grid items-start lg:grid-cols-[10.5rem_minmax(0,1fr)] lg:gap-6">
      <WorkspaceNav active={view} hrefs={hrefs}/>
      <section id="workspace" data-workspace-view={view} className="workspace-view min-w-0 scroll-mt-16 pt-4 lg:pt-5">
        {view === "metodo" ? <Method origin={origin} dataUrl={"/api/v1/stats?"+query} map={hrefs.mapa}/> : <>
          <div id={view==="mapa"?"explorar":undefined} className="mb-3 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow">Sismo de Chocó · 10 ago 2026</p>
              {hasId ? <h2 className="mt-1 font-serif text-2xl font-bold tracking-tight">Expedientes</h2>
                : <h1 className="mt-1 font-serif text-2xl font-bold leading-none tracking-tight sm:text-3xl">{view==="mapa"?"Atlas del gasto":"Expedientes"}</h1>}
            </div>
            <Suspense fallback={<span role="status" className="pb-1 text-xs text-soft">{label} · Consultando</span>}>
              <Source request={request} label={label} origin={origin} method={hrefs.metodo}/>
            </Suspense>
          </div>
          <Filters publicSearch={source==="croma-public"} demo={demo} id={id} value={filters} facets={facets}>
            <Suspense key={view+"|"+query+"|"+maybeId} fallback={<WorkspaceLoading view={view} source={label}/>}>
              {hasId ? <CaseView selected={selected} id={id} origin={origin} back={base} download={"/api/v1/passport?"+exportParams}/> :
              <Results request={request} filters={filters} source={source} origin={origin} invalid={invalid}
                view={view} base={invalid?workspaceHref(explorerHref(preparedFilters(new URLSearchParams()),params),view):base}
                retry={view==="mapa"?hrefs.mapa:hrefs.expedientes}/>}
            </Suspense>
          </Filters>
        </>}
      </section>
    </div>
  </main>;
}
