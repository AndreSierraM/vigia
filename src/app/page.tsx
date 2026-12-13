import { Suspense } from "react";
import styles from "./editorial.module.css";
import { publicCapture } from "@/lib/public-investigation-capture";
import Link from "next/link";
import { mapEvidence } from "@/lib/map-coordination";
import { TerritoryMap } from "@/components/territory-map";
import { dossierContext, selectedContract } from "@/lib/dossier-context";
import { DossierPanel } from "@/components/dossier-panel";
import { contractNetwork } from "@/lib/contract-network-server";
import { financialControls, financialSourceUrls } from "@/lib/public-financial-capture";
import { pesos, when } from "@/lib/dossier-visuals";
import { explorerHref, publicId, workspaceHref, workspaceView, type WorkspaceView } from "@/lib/explorer";
import { publicCoverage } from "@/lib/territorial-coverage";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { eventCatalog } from "@/lib/emergency";
import { PrintButton } from "./verify";
import { Preventive } from "@/components/preventive";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, CircleHelp, TriangleAlert, Database, Map as MapIcon, Network, ArrowRight } from "lucide-react";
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
    <span className={styles.wordmark}>Vigía</span>
  </Link>;
}

type Snapshot = ReturnType<typeof load>;
type ReadView = { filters: FilterValue; source: string; invalid: string | null;
  base: string; retry: string; request: Snapshot; view: Exclude<WorkspaceView,"metodo"> };

async function Source({ request, origin, label, method }: { request: Snapshot; origin: string; label: string; method: string }) {
  const data = (await request)?.data;
  const capture = data?.cache.capturedAt;
  const date = capture && new Date(capture).toLocaleDateString("es-CO", {
    timeZone:"America/Bogota",day:"numeric",month:"short",year:"numeric",
  });
  return <Popover>
    <PopoverTrigger render={<Button type="button" variant="ghost" className="min-h-10 gap-1.5 px-1 text-xs font-medium text-soft"/>}>
      <Database aria-hidden className="size-3.5"/>
      <span className="sr-only">Fuente: </span>{label}
      <span className="hidden tabular-nums sm:inline">{date ? "· Captura "+date : "· Sin captura"}</span>
      <CircleHelp aria-hidden className="size-3.5"/>
    </PopoverTrigger>
    <PopoverContent align="end" className="p-4 leading-relaxed">
      <PopoverTitle>{origin}</PopoverTitle>
      <p>Contratos por sede desde el sismo del 10 de agosto de 2026. Una mención no demuestra que el contrato responda a la emergencia.</p>
      {data?.cache.state === "backup" && <p>El respaldo incluye totales y referencias de tres consultas: general, menciones de emergencia y Quibdó. No muestra nombres ni objetos de los contratos.</p>}
      {capture && <p>Captura: {capture.slice(0,19).replace("T"," ")} UTC. La fuente no informa su última actualización.</p>}
      <Link href={method} prefetch={false} className="underline">Ver metodología y fuentes</Link>
    </PopoverContent>
  </Popover>;
}

function SourceAlert({data}: {data: NonNullable<Awaited<Snapshot>>["data"]}) {
  if (!data.cache.originFailed && !data.cache.originSlow) return null;
  return <p role={data.cache.originSlow ? "status" : "alert"} className={"my-2 border-l-2 px-3 text-[13px] " +
    (data.cache.originSlow ? "border-ring text-soft" : "border-signal text-signal")}>
      {!data.cache.originSlow && <TriangleAlert aria-hidden className="mr-1 inline size-4"/>}
      <strong>{data.cache.originSlow ? "La fuente tarda en responder." : "Fuente no disponible."}</strong>{" "}
      {data.cache.state === "backup" ? "Respaldo parcial" : "Última consulta guardada"} del{" "}
      <time dateTime={data.cache.capturedAt}>{new Date(data.cache.capturedAt).toLocaleDateString("es-CO", {
        day:"numeric",month:"short",year:"numeric",timeZone:"America/Bogota",
      })}</time>. Sin actualización en vivo.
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

async function Results({ request, filters, source, invalid, base, retry, view }: ReadView) {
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
      <SourceAlert data={data}/>
      <div className="mt-2"><TerritoryMap coverage={coverage} signals={signals} source={source} rows={data.municipalities} summary={s}/></div>
      <div className={styles.mapCaption}>
        <p><strong>{filters.municipality ? place(filters.municipality)+", Chocó" : "Chocó"}</strong>
          {" · "}{number(s.entities)} {s.entities===1 ? "entidad" : "entidades"}. {s.emergency_contracts > 0
            ? number(s.emergency_contracts)+(s.emergency_contracts===1 ? " contrato menciona " : " contratos mencionan ")+"una emergencia. Esto no confirma un vínculo con el sismo."
            : "Sin menciones de emergencia en esta consulta."}</p>
        <ResultsLink href={base} className={styles.action}>
          Ver expedientes <ArrowRight aria-hidden className="size-4"/>
        </ResultsLink>
      </div>
    </>;
  }

  // Sort only the returned sample. Never imply the API includes every record.
  const records = data.largest.map(publicContract)
    .sort((a,b) => (b.sign_date ?? "").localeCompare(a.sign_date ?? ""));
  const scope = filters.municipality ? place(filters.municipality) : "Chocó";
  return <section id="hallazgos" className="mt-4 scroll-mt-16">
    <SourceAlert data={data}/>
    <div className={styles.totals}>
      <div>
        <h2 className="text-sm font-medium">Contratación en {scope}</h2>
        <p>{number(s.contracts)} {s.contracts===1 ? "contrato" : "contratos"} de {number(s.entities)} {s.entities===1 ? "entidad" : "entidades"}</p>
      </div>
      <div className="sm:text-right">
        <p className={styles.money}>{pesos(s.amount.toFixed(2)) ?? "Sin dato"} <span>COP</span></p>
        <p>Valor contratado. No equivale a pagos{s.amount > 0 && " · "+percent(s.direct_amount,s.amount)+" por contratación directa"}</p>
      </div>
    </div>
    <div className={styles.register}>
      <h3>Por fecha de firma</h3>
      <p>{!records.length ? "No hay expedientes disponibles." : records.length<s.contracts
        ? "Muestra parcial: la fuente entrega hasta 12 contratos por valor."
        : "Se muestran todos los contratos de la consulta."}</p>
    </div>
    <div className="divide-y border-b">{records.map(row => {
      // Direct access is reserved for records actually covered by this public cut.
      const hasGraph = source === "croma-public" && !process.env.VIGIA_DATA_CUT &&
        publicCapture.records.some(record => record.id === row.id);
      const graph = new URL(base, "https://local.invalid");
      graph.searchParams.set("id",row.id);
      graph.searchParams.set("red","1");
      return <article key={row.id} className={"scroll-reveal "+styles.entry}>
        <div className={styles.date}>{row.sign_date
          ? <time dateTime={row.sign_date}>{when(row.sign_date) ?? "Sin fecha"}</time> : "Sin fecha"}</div>
        <div className={styles.subject}>
          <h4>{sentence(row.object,185) || row.id}</h4>
          <p>{row.entity && sentence(row.entity,92)+" · "}{row.kind}</p>
          {row.is_emergency && <span className="mt-1 inline-flex items-center gap-1 text-xs text-signal"><TriangleAlert aria-hidden className="size-3.5"/>Mención de emergencia</span>}
        </div>
        <div className={styles.value}>{pesos(row.value.toFixed(2)) ?? "Sin dato"}</div>
        <div className={styles.links}>
          <RecordLink filters={filters} id={row.id}/>
          {hasGraph && <Link prefetch={false} href={workspaceHref(graph.pathname+graph.search,"expedientes","seguir-dinero")}
            aria-label={"Ver red de "+row.id}><Network aria-hidden className="size-4"/>Ver red</Link>}
          {row.url && <a href={row.url} target="_blank" rel="noopener noreferrer"
            aria-label={"Abrir fuente oficial de "+row.id+" en otra pestaña"}>
            {row.url.includes("datos.gov.co/") ? "Datos abiertos" : "SECOP"} <ArrowUpRight aria-hidden className="size-3.5"/>
          </a>}
          {row.object && <span className={styles.identifier}>{row.id}</span>}
        </div>
      </article>;
    })}</div>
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

  return <main className={styles.paper}>
    {view === "mapa" && !invalid && !params.has("mapa") &&
      <link rel="preload" href="/territorios/27.json" as="fetch" crossOrigin="anonymous"/>}
    <a className="sr-only focus:not-sr-only" href="#workspace">Ir al contenido</a>
    <header className={styles.masthead}>
      <div className="flex items-center gap-5">
        <Brand/>
        <span className="hidden border-l border-input pl-5 text-[13px] font-medium text-soft sm:inline">Contratación pública en Chocó</span>
      </div>
      {id ? <Suspense fallback={<span role="status" className="text-xs text-soft">Consultando expediente…</span>}>
        <PurchaseAccess selected={selected}/></Suspense> : <Preventive/>}
    </header>
    {view === "mapa" && !params.has("panel") && <LegacyWorkspaceLink hrefs={hrefs}/>}
    <div className="grid items-start lg:grid-cols-[10.5rem_minmax(0,1fr)] lg:gap-6">
      <WorkspaceNav active={view} hrefs={hrefs} publicSearch={source==="croma-public"} id={id}/>
      <section id="workspace" data-workspace-view={view} className="workspace-view min-w-0 scroll-mt-16 pt-4 lg:pt-5">
        {view === "metodo" ? <Method origin={origin} dataUrl={"/api/v1/stats?"+query} map={hrefs.mapa}/> : <>
          <div id={view==="mapa"?"explorar":undefined} className={styles.heading}>
            <div className="min-w-0">
              <p className={styles.context}>Chocó <span aria-hidden>/</span> Desde el sismo del 10 ago 2026</p>
              {hasId ? <Link href={hrefs.expedientes} className="text-xl font-semibold tracking-tight" prefetch={false}>Expedientes</Link>
                : <h1>{view==="mapa"?"Atlas del gasto":"Expedientes"}</h1>}
            </div>
            <Suspense fallback={<span role="status" className="pb-1 text-xs text-soft">{label} · Consultando</span>}>
              <Source request={request} label={label} origin={origin} method={hrefs.metodo}/>
            </Suspense>
          </div>
          <Filters publicSearch={source==="croma-public"} demo={demo} id={id} value={filters} facets={facets}>
            <Suspense key={view+"|"+query+"|"+maybeId} fallback={<WorkspaceLoading view={view} source={label}/>}>
              {hasId ? <CaseView selected={selected} id={id} origin={origin} back={base} download={"/api/v1/passport?"+exportParams}/> :
              <Results request={request} filters={filters} source={source} invalid={invalid}
                view={view} base={invalid?workspaceHref(explorerHref(preparedFilters(new URLSearchParams()),params),view):base}
                retry={view==="mapa"?hrefs.mapa:hrefs.expedientes}/>}
            </Suspense>
          </Filters>
        </>}
      </section>
    </div>
  </main>;
}
