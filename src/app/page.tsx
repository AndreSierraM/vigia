import Link from "next/link";
import { coordinationExercise, mapEvidence } from "@/lib/map-coordination";
import { TerritoryMap } from "@/components/territory-map";
import { supplierEvidence } from "@/lib/supplier";
import { eventCatalog } from "@/lib/emergency";
import { PrintButton } from "./verify";
import { Preventive } from "@/components/preventive";
import { buttonVariants } from "@/components/ui/button";
import { CircleHelp, TriangleAlert } from "lucide-react";
import { loadStats, preparedFilters, dossier, filterError, paramsFromPage, publicContract, sourceMetadata, validReference } from "./data";
import { Bars } from "@/components/bars";
import { Filters } from "@/components/filters";
import { Municipalities } from "@/components/municipalities";
import { Weeks } from "@/components/weeks";
import { cop, number, percent, sentence, place } from "@/lib/format";
import { toSearch, type Filters as FilterValue } from "@/lib/filters";
import { validateAggregateFilters } from "@/lib/aggregate-cache";
import { facets as loadFacets, type Facets } from "@/lib/queries";
import { publicDashboard, usesSharedCroma } from "@/lib/public-croma";
import { dataSource } from "@/lib/observatory";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
async function load(filters: FilterValue) {
  try {
    const {data,facets} = usesSharedCroma() ? await publicDashboard(filters,loadStats)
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
  return <Link href="/" aria-label="Vigía, inicio" className="flex items-center gap-2.5">
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-9 text-primary" fill="none"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M6 13.5 12.5 21 25 9" stroke="var(--primary-foreground)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M20 9h5v5" stroke="var(--primary-foreground)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
    <span className="text-[26px] font-semibold tracking-[-.08em]">vigía<span className="text-ring">.</span></span>
  </Link>;
}


function Coordination() {
  const sample = coordinationExercise();
  return <details id="coordinacion" className="my-4 rounded-lg border border-line p-4">
    <summary className="font-medium">Coordinación 4W · Ejemplo de prueba</summary>
    <p className="my-3 text-muted-foreground">Ejercicio independiente de la reserva y de SECOP. Las cantidades son ficticias, no estimaciones de daños ni entregas reales.</p>
    <p><strong>Quibdó · octubre de 2026 · agua.</strong> Una ONG registra {sample.delivered} litros entregados para una necesidad de {sample.required}. La alcaldía propone aportar otros {sample.proposal} litros.</p>
    <p className="my-3 text-signal"><TriangleAlert aria-hidden className="mr-1 inline size-4"/><strong>Revisar posible cruce.</strong> {sample.reason}</p>
    <p><strong>Alternativa: aportar {sample.gap} litros.</strong> {sample.revised}</p>
    <p className="mt-2 text-xs text-muted-foreground">Cobertura completa solo en el ejercicio: propuesta, recibido y necesidad simulados. Corrobora los soportes con ambos actores. Esta señal no bloquea compras.</p>
  </details>;
}

export default async function Page({searchParams}:Readonly<{searchParams:SearchParams}>) {
  const params = paramsFromPage(await searchParams);
  const invalid = filterError(params);
  const filters = preparedFilters(invalid ? new URLSearchParams() : params);
  const source = dataSource();
  const query = toSearch(filters);
  const loaded = invalid ? null : await load(filters);
  const data = loaded?.data;
  const meta = data && sourceMetadata(data);
  const s = data?.summary;
  const demo = source === "clickhouse-demo";
  const origin = demo ? "ClickHouse · datos simulados" : source === "croma-public" ? "Croma · datos públicos compartidos" : "ClickHouse · base propia";
  const id = !invalid && params.get("id");
  const selected = id && validReference(id) ? data?.largest.find(item => item.id === id) : undefined;
  const supplier = selected && !demo ? await supplierEvidence(selected.id).catch(() => null) : null;
  const detail = selected && meta && dossier(selected, supplier?.asOf ?? meta.consultedAt, supplier?.sanctions);
  const base = query ? "/?"+query : "/";
  const passport = (id:string) => { const p = new URLSearchParams(query); p.set("id",id); return "?"+p.toString(); };

  return <main className="mx-auto max-w-[1380px] px-4 pb-10 sm:px-8 lg:px-12">
    <a className="sr-only focus:not-sr-only" href="#hallazgos">Ir a la evidencia</a>
    <header className="flex flex-wrap items-center justify-between gap-3 py-4">
      <Brand/>
      <nav className="flex flex-wrap items-center gap-4 text-sm max-sm:order-3 max-sm:w-full" aria-label="Navegación principal">
        <Link href={base+"#explorar"}>Explorar</Link><a href="#metodologia">Metodología</a>
      </nav>
      <Preventive context={selected?.id}><Coordination/></Preventive>
    </header>
    {data?.cache.originFailed && <p role="alert" className="mb-4 rounded-lg border border-signal bg-card p-4 text-sm text-signal">
      <TriangleAlert aria-hidden className="mr-1 inline size-4"/>
      <strong>Fuente no disponible · {data.cache.state === "backup" ? "Captura pública de respaldo" : "Última consulta guardada"}.</strong>{" "}
      Captura de {origin} el {data.cache.capturedAt.slice(0,19).replace("T"," ")} UTC. No son datos en vivo.
      {data.cache.state === "backup" && " Solo totales y referencias. Respaldo disponible sin filtros, para menciones de emergencia o para Quibdó, sin combinarlos."}
    </p>}
    {detail && meta && <article id="expediente" className="panel mb-6 space-y-4 text-sm leading-relaxed">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Expediente · {detail.record.id}</p>
        <Link className="underline no-print" href={base+"#hallazgos"}>Volver a resultados</Link>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{detail.record.entity || "Contrato de referencia"} · ${number(detail.record.value)} COP</h1>
      <p>{detail.record.object || "Objeto no disponible"}</p>
      <p>{detail.record.kind} · Firma: {detail.record.sign_date || "Sin fecha"} · {origin} · Consulta: {meta.consultedAt.slice(0,10)}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-lg bg-muted p-4">
          <h2 className="font-semibold">{detail.emergency.label}</h2>
          <p>{detail.emergency.reason}</p>
          {!!detail.emergency.evidence.length && <p>Coincidencias: {detail.emergency.evidence.join(", ")}</p>}
          <p>{detail.price}</p>
        </section>
        <section className="rounded-lg bg-muted p-4"><h2 className="font-semibold">Proveedor · {supplier?.status === "snapshot" && "Captura del "}{supplier?.asOf?.slice(0,10) ?? "Sin corte"}</h2>
          {supplier?.contracts != null && <p>{supplier.contracts} contratos · Primer registro: {supplier.firstContract} · Sanciones registradas: {supplier.sanctions ?? "Sin dato"}</p>}
          <p>{supplier?.coverage ?? "Sin verificación pública disponible."}</p>
        </section>
      </div>
      <h2 className="font-semibold">{detail.risk.score == null ? "Sin puntaje: evidencia insuficiente" : "Prioridad: "+detail.risk.score+"/100"} · Cobertura ponderada {percent(detail.risk.coverage,1)}</h2>
      <p>Se requiere {percent(detail.risk.policy.minCoverage,1)} del peso aplicable. {detail.risk.version} · {detail.emergency.version}</p>
      <ul className="divide-y">{detail.risk.signals.map(item=><li className="grid gap-1 py-2 sm:grid-cols-[1fr_2fr]" key={item.id}>
        <strong>{item.label} · Peso {item.weight}</strong>
        <span>{item.value === null ? "Sin evidencia" : "Valor: "+String(item.value)}. {item.action}. {item.limitation}</span>
      </li>)}</ul>
      <p className="text-soft">{detail.scope}</p>
      <div className="flex flex-wrap items-center gap-3">
        {detail.record.url ? <a className={buttonVariants({size:"lg"})} href={detail.record.url} target="_blank" rel="noreferrer">Abrir SECOP ↗</a> : <span>Sin enlace oficial verificado</span>}
        <a className={buttonVariants({variant:"outline",size:"lg"})} download="vigia-expediente.json" href={"/api/v1/passport"+passport(detail.record.id)}>Descargar ficha JSON</a>
        <PrintButton/>
      </div>
    </article>}
    {id && !detail && loaded && <p role="status" className="panel">No se encontró este expediente entre los resultados destacados. <Link href={base+"#hallazgos"} className="underline">Ver resultados</Link></p>}
    <section id="explorar">
      <div className="flex flex-wrap items-end justify-between gap-2 pb-3">
        <div>
          <p className="eyebrow">Piloto · Chocó / Colombia</p>
          {detail ? <h2 className="mt-1 text-2xl font-semibold tracking-tight">Contratación tras el sismo</h2>
          : <h1 className="mt-1 text-2xl font-semibold tracking-tight">Contratación tras el sismo</h1>}
        </div>
        <details className="max-w-md text-xs text-soft">
          <summary className="py-2">{origin} · Ver corte</summary>
          <p>Único evento disponible: sismo del 10 de agosto de 2026. {meta && "Consulta: "+meta.consultedAt.slice(0,10)+"."} {data && "Captura del agregado: "+data.cache.capturedAt.slice(0,19).replace("T"," ")+" UTC."} La fecha de actualización de la fuente no está informada.</p>
        </details>
      </div>
      {!loaded || !data || !s ? <div className="panel" role="alert">
        <h3 className="font-semibold">{invalid ?? "No pudimos consultar la fuente."}</h3>
        <p className="my-2 text-soft">El verificador sigue disponible en modo de prueba.</p>
        <Link href={invalid ? "/" : base} className="underline">{invalid ? "Quitar filtros" : "Volver a consultar"}</Link>
      </div> : <Filters publicSearch={source === "croma-public"} key={query} value={filters} facets={loaded.facets}>
        {s.contracts === 0 ? <p className="panel" role="status"><CircleHelp aria-hidden className="mr-1 inline size-4"/>No hay contratos para estos filtros. <Link href="/" className="underline">Ver todo el piloto</Link></p> : <>
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span><b>{cop(s.amount)}</b> en {number(s.contracts)} contratos</span>
            <span>{number(s.entities)} entidades</span>
            <span>{s.amount > 0 ? percent(s.direct_amount,s.amount) : "Sin proporción"} en contratación directa</span>
            <a className="text-signal underline" href="#hallazgos">{number(s.emergency_contracts)} menciones por contrastar</a>
          </div>
          <TerritoryMap demo={coordinationExercise()} signals={await mapEvidence(data,filters.municipality,source)} source={source} rows={data.municipalities} summary={s}/>
          <section id="hallazgos" className="panel mt-5 scroll-mt-4">
            <h2 className="text-xl font-semibold tracking-tight">Contratos de mayor valor{filters.municipality && " · "+place(filters.municipality)}</h2>
            <p className="my-2 text-sm text-soft">Importes contratados, no pagados. Las menciones no prueban un vínculo con el sismo.</p>
            {!data.largest.length && <p>No hay expedientes en esta respuesta.</p>}
            <div className="divide-y">{data.largest.map(raw => {
              const row = publicContract(raw);
              return <article className="grid gap-2 py-4 sm:grid-cols-[7rem_minmax(0,1fr)_10rem]" key={row.id}>
                <p className="text-sm text-soft">{row.sign_date || "Sin fecha"}</p>
                <div><h3 className="font-medium">{sentence(row.object,190) || row.id}</h3>
                  <p className="mt-1 text-sm text-soft">{row.entity && sentence(row.entity,90)+" · "}{row.kind}</p>
                  {row.is_emergency && <p className="text-sm text-signal"><TriangleAlert aria-hidden className="mr-1 inline size-4"/>Mención de emergencia</p>}
                </div>
                <div className="sm:text-right"><p className="font-semibold tabular-nums">{cop(row.value)}</p>
                  {validReference(row.id) && <Link prefetch={false} className="inline-block py-2 text-sm font-medium text-primary underline" aria-label={"Ver expediente "+row.id} href={"/"+passport(row.id)+"#expediente"}>Ver expediente →</Link>}
                </div>
              </article>;
            })}</div>
          </section>
          <details className="panel mt-4">
            <summary className="font-medium">Series semanales, modalidades y municipios</summary>
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <section><h3 className="mb-4 font-medium">Contratación por semana</h3><Weeks weeks={data.weeks}/></section>
              <section><h3 className="mb-4 font-medium">Modalidades</h3><Bars items={data.modalities.map(row=>({key:row.kind,label:row.kind,detail:number(row.contracts)+" contratos",value:row.amount,display:cop(row.amount)}))}/></section>
            </div>
            <div className="mt-5"><Municipalities rows={data.municipalities}/></div>
          </details>
        </>}
      </Filters>}
    </section>
    <footer id="metodologia" className="mt-6 space-y-2 border-t py-5 text-sm leading-relaxed text-soft [&_a]:underline">
      <h2 className="text-lg font-semibold text-ink">Metodología</h2>
      <p>{origin}. El piloto consulta contratación por sede en Chocó, no la ejecución nacional ni todos los recursos del desastre. La población y el IPM son referencias censales, no un conteo de afectados. El gris no significa cero.</p>
      <p>Una coincidencia textual orienta la revisión. Se contrasta fecha, objeto y evidencia del evento. La prioridad pondera solo señales disponibles; un dato ausente no equivale a riesgo bajo. Contrasta el expediente con su soporte antes de actuar.</p>
      <div className="flex flex-wrap gap-4">
        <a href={eventCatalog.quake2026.source}>Contexto del sismo</a>
        <a href="https://www.datos.gov.co/">Datos abiertos</a>
        <a href="https://www.dane.gov.co/">DANE</a>
        {loaded && <a href={"/api/v1/stats?"+query}>Datos JSON</a>}
        <a href="https://github.com/AndreSierraM/vigia/issues">Solicitar corrección sin datos privados</a>
        <a href="https://github.com/croma-labs/croma-clickhouse">Plantilla Croma</a>
      </div>
    </footer>
  </main>;
}
