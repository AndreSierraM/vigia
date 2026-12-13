import type { ReactNode } from "react";
import { ContractGraphDisclosure } from "./contract-graph-disclosure";
import type { ContractNetwork } from "@/lib/contract-network";
import { ResultsLink } from "./filters";
import type { dossier } from "@/app/data";
import type { dossierContext } from "@/lib/dossier-context";
import type { SupplierEvidence } from "@/lib/supplier";
import { compareUnitPrices, type UnitPrice } from "@/lib/pricing";
import { observation, pesos, rankedSignals, sameCohort, share, signalHelp, when, type Cohort, type RiskReport, type Signal } from "@/lib/dossier-visuals";
import { ArrowLeft, ArrowUpRight, ChevronDown, Download } from "lucide-react";
import { buttonVariants } from "./ui/button";

type Investigation = Awaited<ReturnType<typeof dossierContext>>["investigation"];
type Props = {
  detail: ReturnType<typeof dossier>; supplier: SupplierEvidence | null;
  investigation?: Investigation; network?:ContractNetwork|null; graphStatus?:"error"|"empty"; availableIds?:string[]; consultedAt: string; origin: string;
  backHref: string; exportHref: string; children?: ReactNode;
  cohort?: Cohort;
  item?: { recordId: string; target: UnitPrice; references: readonly UnitPrice[] };
};

function Money({ amount, label, main = false }: { amount: string | number | null | undefined; label: string; main?: boolean }) {
  const display = pesos(amount);
  const length = display?.length ?? 0;
  const size = length > 18 ? "text-base sm:text-lg" : length > 14 ? "text-lg xl:text-xl" :
    main ? "text-[1.75rem] xl:text-[2.125rem]" : "text-xl xl:text-2xl";
  return <div className={main ? "col-span-full min-w-0 sm:col-span-1" : "min-w-0 sm:border-l sm:pl-4 xl:pl-6"}>
    <dt className="text-[13px] text-muted-foreground">{label}</dt>
    <dd className={display ? "mt-1 font-medium leading-tight tracking-[-.035em] tabular-nums " + size : "mt-1 text-base text-muted-foreground"}>
      {display ?? "Sin dato"}
    </dd>
  </div>;
}

function History({ signed, evidence }: { signed: string | null; evidence?: Investigation }) {
  const stages = [
    ["Proceso", when(evidence?.processDate)],
    ["Adjudicación", when(evidence?.awardDate)],
    ["Firma", when(signed)],
    ["Adiciones", when(evidence?.amendmentDate)],
  ];
  return <details className="group border-b">
    <summary className="flex min-h-11 items-center justify-between gap-2 font-medium">
      Historia del contrato
      <ChevronDown aria-hidden className="size-4 group-open:rotate-180"/>
    </summary>
    <ol className="grid gap-y-3 pb-3 sm:grid-cols-4">
      {stages.map(([stage, date]) => <li key={stage} className="relative grid grid-cols-[1rem_1fr_1fr] items-center gap-1 sm:block sm:border-t sm:pt-3">
        <span aria-hidden className={"size-2 rounded-full border sm:absolute sm:-top-1 sm:left-0 " + (date ? "bg-foreground" : "border-muted-foreground bg-card")}/>
        <span className="font-medium">{stage}</span>
        <span className="text-muted-foreground tabular-nums sm:block">{date ?? "Sin fecha"}</span>
      </li>)}
    </ol>
    <p className="pb-3 text-xs text-muted-foreground">Valor adicionado: {pesos(evidence?.additions) ?? "sin dato"}. Una fecha ausente no descarta que el hecho haya ocurrido.</p>
  </details>;
}

function Priority({ risk }: { risk: RiskReport }) {
  return <section aria-label="Prioridad de revisión" className="min-w-0 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-semibold">Cobertura de evidencia</h2>
      <span className="text-lg font-semibold leading-none tabular-nums">{share(risk.coverage)}</span>
    </div>
    <svg aria-hidden="true" className="my-1.5 h-3 w-full" viewBox="0 0 100 16" preserveAspectRatio="none">
      <rect y="4" width="100" height="8" className="fill-border" />
      <rect y="4" width={risk.coverage * 100} height="8" className="fill-foreground" />
      <path d={"M" + risk.policy.minCoverage * 100 + " 0v16"} stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="2"/>
    </svg>
    <p className="text-[13px] text-muted-foreground">
      <strong className="font-medium text-foreground">{risk.score == null ? "Sin puntaje" : "Prioridad " + risk.score + " / 100"}</strong>
      {" · "}{risk.score == null ? "Se requiere al menos " + share(risk.policy.minCoverage) + "." : "No es una probabilidad de fraude."}
    </p>
  </section>;
}

function SignalRow({ signal, assessed }: { signal: Signal; assessed: boolean }) {
  const [owner, evidence, missing] = signalHelp[signal.id];
  const contribution = assessed ? signal.contribution : null;
  const points = contribution == null ? null : contribution.toLocaleString("es-CO", { maximumFractionDigits: 1 });
  const title = signal.id === "overpaid" ? "Conciliación de pagos" : signal.id === "recordedSanctions" ? "Antecedentes" : signal.label;
  const action = signal.value == null ? missing : signal.id === "recordedSanctions" && signal.value === 0 ?
    "Verificar antecedentes en la fuente oficial antes de contratar." : signal.action + ". " + signal.limitation;
  return <li className="grid items-start gap-x-5 gap-y-1 border-t py-3 sm:grid-cols-[minmax(11rem,33%)_1fr]">
    <div>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-xs leading-5 text-muted-foreground">{owner} · Peso {signal.weight}</p>
    </div>
    <div>
      <p className={signal.severity === 1 ? "font-semibold text-signal" : "font-medium"}>
        {signal.value == null ? (signal.id === "overpaid" ? "Por conciliar" : evidence + " sin verificar") :
          observation(signal)}{signal.severity === 1 && " · Revisar"}
      </p>
      <p className="text-[13px] leading-5 text-muted-foreground">{action}</p>
      {signal.value != null && <p className="mt-1 text-xs text-muted-foreground">Fuente: {evidence}</p>}
      {points != null && <div className="mt-1 flex items-center gap-3 text-xs tabular-nums">
        <span>{points} pts</span>
        <span aria-hidden="true" className="h-1.5 w-32 bg-muted">
          <span className="block h-full bg-signal" style={{ width: contribution + "%" }}/>
        </span>
      </div>}
    </div>
  </li>;
}

function Signals({ risk, cohort: input }: { risk: RiskReport; cohort?: Cohort }) {
  const cohort = sameCohort(risk, input);
  const sorted = rankedSignals(risk);
  const rows = sorted.map(signal => <SignalRow key={signal.id} signal={signal} assessed={risk.score != null}/>);
  return <section>
    <h2 className="mb-3 text-base font-semibold">Qué revisar primero</h2>
    <ol>{rows.slice(0, 3)}</ol>
    <details className="group border-t">
      <summary className="flex min-h-11 items-center justify-between gap-3 font-medium">
        Otras señales y cálculo
        <ChevronDown aria-hidden className="size-4 group-open:rotate-180"/>
      </summary>
      <ol start={4}>{rows.slice(3)}</ol>
      {!sorted.some(s => s.id === "bids") && <p className="mb-2">Oferta única no aplica a contratación directa.</p>}
      <p className="text-xs text-muted-foreground">{risk.evaluated} de {risk.applicable} puntos posibles con evidencia. Cada aporte equivale a 100 × peso activado / peso evaluado.
        {" "}Corte de evaluación: {when(risk.asOf)} · Modelo {risk.version}.</p>
      {cohort && cohort.population > 0 ?
        <p className="mt-2 tabular-nums">De {cohort.population} expedientes elegibles, {cohort.evaluated} con puntaje y {cohort.insufficient} sin cobertura.
          {" "}0–29: {cohort.below30} · 30–59: {cohort.from30to59} · 60–100: {cohort.atLeast60}.</p>
        : <p className="mt-2 text-muted-foreground">Sin distribución de puntajes: falta una cohorte completa del mismo corte.</p>}
      <a href="https://github.com/AndreSierraM/vigia/blob/main/docs/RISK_METHODOLOGY.md" className="inline-block py-2 font-medium underline">Ver reglas, pesos y límites</a>
    </details>
  </section>;
}

// Only a documented item can populate this plot. Contract totals never enter the comparison.
function PriceRange({ item, detail }: Pick<Props, "item" | "detail">) {
  const noData = <p className="mt-1 text-muted-foreground">{detail.price}</p>;
  if (!item || item.recordId !== detail.record.id || item.target.source === "synthetic" ||
      item.target.date > detail.risk.asOf) return noData;
  const result = compareUnitPrices(item.target, item.references, { thresholdBps: detail.risk.policy.priceThresholdBps });
  if (result.status === "insufficient") return noData;
  const maximum = result.references.reduce((n, p) => Math.max(n, p.unitCents), item.target.unitCents);
  const x = (value: number) => 5 + value * 290 / maximum;
  const display = (cents: number) => "$" + (cents / 100).toLocaleString("es-CO", { maximumFractionDigits: 4 });
  return <figure className="mt-2">
    <figcaption>{item.target.specification} · {item.target.quantity} × {item.target.unit} · {when(item.target.date)}</figcaption>
    <svg role="img" aria-label="Banda del 50 % central y precios de referencia; línea vertical del ítem" viewBox="0 0 300 38" className="my-1 w-full">
      <rect x={x(result.lowerQuartile)} y="7" width={x(result.upperQuartile) - x(result.lowerQuartile)} height="24" className="fill-muted"/>
      <path d="M5 19H295" className="stroke-border"/>
      {result.references.map(p => <circle key={p.id} cx={x(p.unitCents)} cy="19" r="3" className="fill-foreground"/>)}
      <path d={"M" + x(item.target.unitCents) + " 1v36"} strokeWidth="2" className="stroke-signal"/>
    </svg>
    <p className="tabular-nums">Ítem {display(item.target.unitCents)} · Mediana {display(result.medianCents)}</p>
    <p className="text-muted-foreground">50 % central: {display(result.lowerQuartile)} a {display(result.upperQuartile)} por {item.target.unit}. {result.reason}</p>
    <details><summary className="py-2">{result.n} referencias verificables</summary>
      <ul>{result.references.map(r => <li key={r.id} className="mb-2">
        {display(r.unitCents)} · {r.source} · {when(r.date)} · {r.locator?.document} {r.locator?.cell ?? "p. " + r.locator?.page}
      </li>)}</ul>
    </details>
  </figure>;
}

export function DossierPanel({ detail, origin, supplier, investigation, consultedAt, backHref, exportHref, children, cohort, item, network, graphStatus, availableIds }: Props) {
  const { record, risk, emergency } = detail;
  const hasContractSnapshot = pesos(investigation?.contracted) !== null;
  const amount = hasContractSnapshot ? investigation?.contracted : record.value;
  const cutoff = when(investigation?.asOf);
  const width = Math.max(...[investigation?.invoiced, investigation?.paid].map(v => pesos(v)?.length ?? 0));
  const columns = width > 14 ? "grid-cols-1 sm:[&>div]:border-l-0 sm:[&>div]:pl-0" :
    width > 10 ? "grid-cols-1 sm:grid-cols-[1.25fr_1fr_1fr]" : "grid-cols-2 sm:grid-cols-[1.25fr_1fr_1fr]";
  const object = record.object?.trim() || "Objeto no disponible en esta consulta.";
  const short = object.length > 260 ? object.slice(0, 220).replace(/\s+\S*$/, "") + "…" : null;
  return <article id="expediente" aria-labelledby="case-title"
    className="mb-6 scroll-mt-4 rounded-md border border-border bg-card px-4 pb-4 text-sm leading-relaxed [overflow-wrap:anywhere] sm:px-6 sm:pb-5">
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-2 no-print">
      <ResultsLink href={backHref} className="inline-flex min-h-10 items-center gap-1.5 text-[13px] font-medium"><ArrowLeft aria-hidden className="size-4"/>Volver a resultados</ResultsLink>
      {record.url && <a className={buttonVariants({ size:"lg" })} href={record.url} target="_blank" rel="noreferrer">
        Abrir SECOP <ArrowUpRight aria-hidden/>
      </a>}
    </header>

    <div className="py-4 sm:py-5">
      <p className="text-xs text-muted-foreground">Expediente · <span className="tabular-nums">{record.id}</span></p>
      <h1 id="case-title" className="mt-1 font-serif text-[1.65rem] font-semibold leading-tight tracking-tight sm:text-[2.1rem]">{record.entity || "Entidad sin identificar en esta consulta"}</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">{record.kind || "Sin modalidad"} · Firma: {when(record.sign_date) ?? "sin fecha"}</p>
      {short ? <details className="group mt-2 max-w-[105ch]">
        <summary className="list-none">
          <span className="group-open:hidden print:hidden">{short} </span>
          <span className="text-[13px] font-medium underline underline-offset-2 no-print">
            <span className="group-open:hidden">Ver objeto completo</span>
            <span className="hidden group-open:inline">Ver menos</span>
          </span>
          <span className="hidden print:block">{object}</span>
        </summary>
        <p className="no-print">{object}</p>
      </details> : <p className="mt-2 max-w-[105ch]">{object}</p>}
    </div>

    <div className="grid items-center gap-4 border-y border-foreground/40 py-4 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] lg:gap-6">
      <dl aria-label="Valores en pesos colombianos" className={"grid gap-x-3 gap-y-2 " + columns}>
        <Money label="Contratado" amount={amount} main/>
        <Money label="Facturación reportada" amount={investigation?.invoiced}/>
        <Money label="Pagos reportados" amount={investigation?.paid}/>
      </dl>
      <Priority risk={risk}/>
    </div>
    <p className="mt-2 text-xs leading-5 text-muted-foreground">
      Valores en COP. {cutoff ? "Facturación y pagos al " + cutoff + ". " : ""}
      {investigation?.invoiced == null || investigation?.paid == null ?
        "«Sin dato» no equivale a cero." : "Son totales de la fuente, no pagos conciliados. Un cero reportado no descarta movimientos."}
    </p>

    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] lg:gap-6">
      <Signals risk={risk} cohort={cohort}/>
      <aside className="min-w-0 space-y-4 border-t pt-4 text-[13px] lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
        <section>
          <h2 className="text-base font-semibold">Relación con el sismo</h2>
          <p className="mt-2"><strong className="font-medium">{emergency.label}.</strong> {emergency.reason}</p>
          {!!emergency.evidence.length && <p className="mt-1 text-muted-foreground">Coincidencias: {emergency.evidence.join(", ")}</p>}
        </section>
        <section className="border-t pt-3">
          <h2 className="text-sm font-semibold">Historial del proveedor</h2>
          {supplier?.contracts != null ? <p className="mt-1 tabular-nums">{supplier.contracts} contratos
            {supplier.firstContract && " · Primera firma: " + when(supplier.firstContract)}</p>
            : <p className="mt-1 text-muted-foreground">Sin perfil verificado en este corte.</p>}
          {supplier?.asOf && <p className="text-xs leading-5 text-muted-foreground">{supplier.source} · {when(supplier.asOf)} · No certifica antecedentes.</p>}
        </section>
        <section className="border-t pt-3">
          <h2 className="text-sm font-semibold">Precio por unidad</h2>
          <PriceRange detail={detail} item={item}/>
        </section>
      </aside>
    </div>
    {(network || (graphStatus && /^secop_/.test(record.id))) && <ContractGraphDisclosure network={network??null} status={graphStatus} availableIds={availableIds}/>}
    <footer className="mt-4 border-t">
      <p className="hidden print:block">{origin} · Consulta: {when(consultedAt)}. {detail.scope}</p>
      <History signed={record.sign_date} evidence={investigation}/>
      <div className="flex flex-wrap items-start justify-between gap-2 pt-2">
        <details className="group min-w-0 flex-1 basis-60 text-[13px]">
          <summary className="flex min-h-10 items-center gap-2 font-medium">
            Fuentes y alcance <ChevronDown aria-hidden className="size-4 group-open:rotate-180"/>
          </summary>
          <div className="max-w-[88ch] space-y-1 pb-2 text-muted-foreground">
            <p>Consulta: {when(consultedAt)} · {origin}. Contratado: {hasContractSnapshot ? investigation?.source : origin}.</p>
            {investigation && <p>Facturación y pagos: {investigation.source} · Corte: {cutoff ?? "sin fecha"}{investigation.status === "partial" && " · Evidencia parcial"}.</p>}
            {supplier && <p>{supplier.coverage}</p>}
            <p>Clasificación del evento: {emergency.version}. {detail.scope}</p>
            {!record.url && <p>Sin enlace oficial verificado.</p>}
          </div>
        </details>
        <div className="flex flex-wrap gap-2 no-print">
          <a className={buttonVariants({ variant:"outline", size:"lg" })} download="vigia-expediente.json" href={exportHref}>
            <Download aria-hidden/>Descargar ficha JSON
          </a>
          {children}
        </div>
      </div>
    </footer>
  </article>;
}
