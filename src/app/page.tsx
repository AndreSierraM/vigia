import { Bars } from "@/components/bars";
import { Filters } from "@/components/filters";
import { Municipalities } from "@/components/municipalities";
import { Preventive } from "@/components/preventive";
import { Weeks } from "@/components/weeks";
import { cop, date, number, percent, sentence } from "@/lib/format";
import { toSearch, type Filters as FilterValue } from "@/lib/filters";
import { facets as loadFacets, stats, type Facets, type Stats } from "@/lib/queries";
import { publicDashboard, usesSharedCroma } from "@/lib/public-croma";
import { dataSource, dashboardFilters } from "@/lib/observatory";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
async function load(filters: FilterValue): Promise<{ data: Stats; facets: Facets } | null> {
  try {
    if (usesSharedCroma()) return await publicDashboard(filters);
    const [data, facets] = await Promise.all([stats(filters), loadFacets(filters)]);
    return { data, facets };
  } catch (error) {
    console.error(error);
    return null;
  }
}

function Brand() {
  return <a href="/" aria-label="Vigía, inicio" className="flex items-center gap-2.5">
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-9 text-[#174b40]" fill="none"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M6 13.5 12.5 21 25 9" stroke="#f3f6de" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M20 9h5v5" stroke="#f3f6de" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
    <span className="text-[26px] font-semibold tracking-[-.08em]">vigía<span className="text-[#447766]">.</span></span>
  </a>;
}

function Metric({label,value,detail}: {label:string;value:string;detail:string}) {
  return <div className="min-w-0 border-t border-line py-4"><p className="text-sm text-soft">{label}</p><p className="mt-2 break-words text-[clamp(1.4rem,2.5vw,2.35rem)] font-semibold leading-tight tracking-[-.06em] tabular-nums">{value}</p><p className="mt-2 text-xs leading-relaxed text-faint">{detail}</p></div>;
}

function Panel({id,title,description,children}: {id?:string;title:string;description?:string;children:React.ReactNode}) {
  return <section id={id} className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 sm:p-7"><h2 className="text-xl font-semibold tracking-tight">{title}</h2>{description && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-soft">{description}</p>}<div className="mt-5">{children}</div></section>;
}

export default async function Page({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
  const filters = dashboardFilters(await searchParams);
  const source = dataSource();
  const shared = source === "croma-public";
  const demo = source === "clickhouse-demo";
  const query = toSearch(filters);
  const loaded = await load(filters);
  const data = loaded?.data;
  const summary = data?.summary;
  const hasData = !!summary && summary.contracts > 0;
  const sourceLabel = demo ? "Datos sintéticos" : shared ? "Croma · fuente compartida" : "ClickHouse · fuente propia";

  return <main className="mx-auto max-w-[1380px] px-4 pb-12 sm:px-8 lg:px-12">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-5">
      <Brand />
      <nav aria-label="Navegación principal" className="flex items-center gap-4 text-sm sm:gap-7">
        <a href="#observatorio" className="font-medium text-soft hover:text-foreground">Explorar datos</a>
        <a href="#verificar" className="rounded-lg bg-[#174b40] px-4 py-2.5 font-medium text-white hover:bg-[#246554]">Verificar una compra <span aria-hidden="true">↗</span></a>
      </nav>
    </header>
    <section className="grid items-end gap-7 py-12 sm:py-16 lg:grid-cols-[1.2fr_.8fr]">
      <div>
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[.14em] text-soft"><span className="size-2 rounded-full bg-[#568b72]"/> {demo ? "Entorno de demostración" : "Colombia / Chocó · respuesta al sismo"}</p>
        <h1 className="mt-5 max-w-3xl text-[clamp(2.8rem,6vw,5.65rem)] font-semibold leading-[.98] tracking-[-.075em]">Cada peso,<br/>antes de girarlo.</h1>
      </div>
      <div className="max-w-lg lg:pb-1">
        <p className="text-lg leading-relaxed text-soft">Entiende qué se contrata, identifica qué merece revisión y comprueba las condiciones de una compra antes de comprometer recursos.</p>
        <p className="mt-4 text-sm text-faint">Datos abiertos, evidencia rastreable y control preventivo. Un bien público digital de código abierto.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-soft"><span className="rounded-full border border-line px-3 py-1.5">{sourceLabel}</span><a href="https://hack.usecroma.com/retos/gasto-de-la-emergencia" className="underline underline-offset-4">GovTech Hackathon 2026</a></div>
      </div>
    </section>

    <div id="verificar" className="scroll-mt-8"><Preventive largest={demo ? [] : data?.largest ?? []}/></div>

    <section id="observatorio" className="mt-14 scroll-mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-medium uppercase tracking-[.14em] text-soft">Observatorio abierto</p><h2 className="mt-2 text-3xl font-semibold tracking-[-.05em]">Sigue el dinero.</h2></div>
        <div className="text-xs text-faint">{demo ? "Datos de prueba, no oficiales" : shared ? "Fuente compartida de Croma · caché de hasta 1 hora" : "Consulta a ClickHouse propio"}</div>
      </div>
      {!loaded || !data || !summary ? <div className="mt-6 rounded-2xl border border-line bg-white p-8"><h3 className="font-semibold">No pudimos consultar la fuente.</h3><p className="mt-2 text-sm text-soft">El verificador sigue disponible en modo demostración. No mostramos cifras sin una respuesta válida.</p><a href={query ? "/?"+query : "/"} className="mt-4 inline-block text-sm font-medium underline">Volver a consultar</a></div> :
        <div className="mt-6">
          <Filters value={filters} facets={loaded.facets}>
            <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:gap-x-8 lg:grid-cols-4">
              <Metric label="Valor contratado" value={cop(summary.amount)} detail={number(summary.contracts)+" contratos; no equivale a pagos"}/>
              <Metric label="Menciona la emergencia" value={cop(summary.emergency_amount)} detail={number(summary.emergency_contracts)+" coincidencias textuales"}/>
              <Metric label="Contratación directa" value={summary.amount > 0 ? percent(summary.direct_amount, summary.amount) : "—"} detail={cop(summary.direct_amount)+" del valor consultado"}/>
              <Metric label="Entidades registradas" value={number(summary.entities)} detail={number(summary.providers)+" contratistas identificados"}/>
            </div>
            {!hasData ? <div className="mt-6 rounded-2xl border border-line bg-white p-8 text-soft">No hay contratos en este conjunto de resultados.</div> : <>
              <div className="mt-5 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
                <Panel title="Contratación en el tiempo" description="Importes firmados por semana, no desembolsos."><Weeks weeks={data.weeks}/></Panel>
                <Panel title="Qué merece revisión" description="Indicadores descriptivos, no acusaciones ni pruebas de fraude.">
                  <div className="divide-y divide-line">
                    <div className="py-3"><div className="flex justify-between gap-3"><p className="font-medium text-sm">Modalidad directa</p><span className="font-semibold tabular-nums">{summary.amount > 0 ? percent(summary.direct_amount,summary.amount) : "—"}</span></div><p className="mt-1 text-xs text-soft">Revisar la justificación cuando corresponda.</p></div>
                    <div className="py-3"><div className="flex justify-between gap-3"><p className="font-medium text-sm">Concentración del mayor proveedor identificado</p><span className="font-semibold tabular-nums">{data.providers[0] && summary.amount > 0 ? percent(data.providers[0].amount, summary.amount) : "—"}</span></div><p className="mt-1 text-xs text-soft">Proporción del valor del conjunto consultado.</p></div>
                    <div className="py-3"><div className="flex justify-between gap-3"><p className="font-medium text-sm">Vínculo por comprobar</p><span className="font-semibold tabular-nums">{number(summary.emergency_contracts)}</span></div><p className="mt-1 text-xs text-soft">Menciones de emergencia; requieren evidencia contextual.</p></div>
                  </div>
                </Panel>
              </div>
              <div className="mt-4"><Panel id="territorio" title="Territorio y necesidades" description={demo ? "Datos municipales de prueba." : "Municipio de la entidad contratante, no necesariamente de ejecución. Población e IPM del censo 2018 del DANE."}><Municipalities rows={data.municipalities}/></Panel></div>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Panel title="Modalidades de contratación"><Bars items={data.modalities.map(row=>({key:row.kind,label:row.kind,detail:number(row.contracts)+" contratos",value:row.amount,display:cop(row.amount)}))}/></Panel>
                <Panel title="Contratistas con mayor valor"><Bars items={data.providers.map((row,i)=>({key:String(i),label:sentence(row.provider_name,75),detail:number(row.contracts)+" contratos",value:row.amount,display:cop(row.amount)}))}/></Panel>
              </div>
              <div className="mt-4"><Panel id="contratos" title="Contratos para explorar" description="Los de mayor valor dentro de la selección. Consulta su expediente original cuando esté disponible.">
                <div className="divide-y divide-line">{data.largest.map(contract=><article key={contract.id} className="grid gap-2 py-4 sm:grid-cols-[5.5rem_minmax(0,1fr)_8rem] sm:gap-4">
                  <p className="text-xs text-faint">{date(contract.sign_date) || "Sin fecha"}</p>
                  <div><p className="font-medium leading-relaxed">{sentence(contract.object,220)}</p><p className="mt-1 text-xs text-soft">{sentence(contract.entity,80)} · {sentence(contract.provider,80)}</p><div className="mt-2 flex flex-wrap gap-3 text-xs text-soft"><span>{contract.kind}</span>{contract.is_emergency && <span className="font-medium text-[#926125]">Mención de emergencia</span>}{!demo && /^https?:\/\//i.test(contract.url) && <a href={contract.url} target="_blank" rel="noreferrer" className="font-medium underline">Ver SECOP ↗</a>}</div></div>
                  <p className="font-semibold tabular-nums sm:text-right">{cop(contract.value)}</p>
                </article>)}</div>
              </Panel></div>
            </>}
            <p className="mt-4 text-xs text-faint">Consulta: {number(data.timing.rows_read)} filas leídas · {data.timing.queries} consultas analíticas reportadas · {data.timing.milliseconds} ms. Métricas de la fuente, no latencia del navegador.</p>
          </Filters>
        </div>}
    </section>
    <footer className="mt-12 flex flex-wrap justify-between gap-4 border-t border-line py-6 text-xs text-soft">
      <span>{demo ? "Datos sintéticos" : "SECOP I / II y DANE vía Croma · ClickHouse"}</span><div className="flex flex-wrap gap-4"><a href={query ? "/api/stats?"+query : "/api/stats"} className="underline">Datos JSON</a><a href="https://github.com/AndreSierraM/vigia" className="underline">Código abierto</a><a href="https://github.com/croma-labs/croma-clickhouse" className="underline">Plantilla original</a></div>
    </footer>
  </main>;
}
