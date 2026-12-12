import type { ReactNode } from "react";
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
  investigation?: Investigation; consultedAt: string; origin: string;
  backHref: string; exportHref: string; children?: ReactNode;
  cohort?: Cohort;
  item?: { recordId: string; target: UnitPrice; references: readonly UnitPrice[] };
};

function Money({ amount, label }: { amount: string | number | null | undefined; label: string }) {
  const display = pesos(amount);
  return <div className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className={display ? "text-xl font-semibold tracking-tight tabular-nums sm:mt-1" : "text-muted-foreground sm:mt-2"}>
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
  return <section aria-label="Prioridad de revisión">
    <h2 className="text-base font-semibold">Prioridad de revisión</h2>
    <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
      {risk.score === null ? "Sin puntaje" : risk.score + " / 100"}
    </p>
    <div className="mt-3 flex items-baseline justify-between gap-2 tabular-nums">
      <span>Cobertura ponderada</span><strong>{share(risk.coverage)}</strong>
    </div>
    <svg aria-hidden="true" className="my-1 h-4 w-full" viewBox="0 0 100 16" preserveAspectRatio="none">
      <rect y="4" width="100" height="8" className="fill-border" />
      <rect y="4" width={risk.coverage * 100} height="8" className="fill-foreground" />
      <path d={"M" + risk.policy.minCoverage * 100 + " 0v16"} stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="2"/>
    </svg>
    <p className="text-xs leading-5 text-muted-foreground">{risk.evaluated} de {risk.applicable} puntos posibles con evidencia.
      {" "}Mínimo: {share(risk.policy.minCoverage)}. {risk.score == null ? "Faltan soportes para puntuar." : "No es una probabilidad de fraude."}</p>
  </section>;
}

function SignalRow({ signal, assessed }: { signal: Signal; assessed: boolean }) {
  const [owner, evidence, missing] = signalHelp[signal.id];
  const contribution = assessed ? signal.contribution : null;
  const points = contribution == null ? null : contribution.toLocaleString("es-CO", { maximumFractionDigits: 1 });
  return <li className="grid gap-x-5 gap-y-1 border-t py-3 sm:grid-cols-[30%_1fr_6rem]">
    <div>
      <h3 className="font-semibold">{signal.id === "overpaid" ? "Conciliación de pagos" : signal.label}</h3>
      <span className="text-xs text-muted-foreground">{owner} · Peso {signal.weight}</span>
    </div>
    <div>
      <p className={signal.severity === 1 ? "font-semibold text-signal" : "font-medium"}>
        {signal.value == null && signal.id === "overpaid" ? "Por conciliar" : observation(signal)}{signal.severity === 1 && " · Revisar"}
      </p>
      <p className="text-muted-foreground">{signal.value == null ? missing : signal.id === "recordedSanctions" && signal.value === 0 ?
        "Verificar antecedentes en la fuente oficial antes de contratar." : signal.action + ". " + signal.limitation}</p>
    </div>
    <div className="text-xs text-muted-foreground tabular-nums sm:text-right">
      {points != null && <span>{points} pts</span>}
      {points != null && <div aria-hidden="true" className="my-1.5 h-1.5 bg-muted">
        <div className="h-full bg-signal" style={{ width: contribution + "%" }}/>
      </div>}
      <p className="mt-1">{signal.value == null ? "Falta: " : "Fuente: "}{evidence}</p>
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
      <p className="text-xs text-muted-foreground">Cada aporte equivale a 100 × peso activado / peso evaluado.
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

export function DossierPanel({ detail, origin, supplier, investigation, consultedAt, backHref, exportHref, children, cohort, item }: Props) {
  const { record, risk, emergency } = detail;
  const amount = pesos(investigation?.contracted) == null ? record.value : investigation?.contracted;
  return <article id="expediente" aria-labelledby="case-title" className="panel mb-6 scroll-mt-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <ResultsLink href={backHref} className="inline-flex min-h-10 items-center gap-1.5 font-medium no-print"><ArrowLeft aria-hidden className="size-4"/>Volver a resultados</ResultsLink>
      <div className="flex flex-wrap gap-2 no-print">
        {record.url && <a className={buttonVariants({ size:"lg" })} href={record.url} target="_blank" rel="noreferrer">
          Abrir SECOP <ArrowUpRight aria-hidden/>
        </a>}
        <a className={buttonVariants({ variant:"outline", size:"lg" })} download="vigia-expediente.json" href={exportHref}>
          <Download aria-hidden/>Descargar ficha JSON
        </a>
        {children}
      </div>
    </header>
    <div className="mt-4 grid gap-6 border-t pt-5 lg:grid-cols-[minmax(0,2.1fr)_minmax(17rem,1fr)] lg:gap-8">
      <div className="min-w-0">
        <p className="eyebrow">Expediente · {record.id}</p>
        <h1 id="case-title" className="mt-1 text-2xl font-semibold tracking-tight sm:text-[1.65rem]">{record.entity || "Entidad sin identificar en esta consulta"}</h1>
        <p className="mt-1 text-muted-foreground">{record.kind || "Sin modalidad"} · Firma: {when(record.sign_date) ?? "sin fecha"}</p>
        <p className="mt-3 max-w-[90ch]">{record.object || "Objeto no disponible en esta consulta."}</p>
        <dl className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-3">
          <Money label="Contratado" amount={amount}/>
          <Money label="Facturado" amount={investigation?.invoiced}/>
          <Money label="Pagado" amount={investigation?.paid}/>
        </dl>
        <p className="mt-2 border-b pb-4 text-xs text-muted-foreground">
          COP · Contratado: {investigation?.contracted ? investigation.source : origin}.
          {investigation && " Facturación y pagos: " + investigation.source + " · Corte: " + when(investigation.asOf)}
          {investigation?.status === "partial" && " · Evidencia parcial."}
          {" "}Un monto contratado no prueba el pago.
        </p>
        <History signed={record.sign_date} evidence={investigation}/>
        <div className="mt-5"><Signals risk={risk} cohort={cohort}/></div>
      </div>
      <aside className="min-w-0 space-y-5 border-t pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <Priority risk={risk}/>
        <section className="border-t pt-4">
          <h2 className="font-semibold">Relación con el sismo</h2>
          <p className="mt-1">{emergency.label}. {emergency.reason}</p>
          {!!emergency.evidence.length && <p className="mt-1 text-muted-foreground">Coincidencias: {emergency.evidence.join(", ")}</p>}
        </section>
        <section className="border-t pt-4">
          <h2 className="font-semibold">Historial del proveedor</h2>
          {supplier?.contracts != null && <p className="mt-1 tabular-nums">{supplier.contracts} contratos
            {supplier.firstContract && " · Primera firma: " + when(supplier.firstContract)}</p>}
          <p className="mt-1 text-muted-foreground">{supplier?.coverage ?? "Sin perfil verificado para esta consulta."}</p>
          {supplier?.asOf && <p className="mt-1 text-xs text-muted-foreground">{supplier.source} · {when(supplier.asOf)}</p>}
        </section>
        <section className="border-t pt-4">
          <h2 className="font-semibold">Precio por unidad</h2>
          <PriceRange detail={detail} item={item}/>
        </section>
      </aside>
    </div>
    <footer className="mt-5 flex flex-wrap justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
      <p>{origin} · Consulta: {when(consultedAt)} · {emergency.version}</p>
      <p>{detail.scope}</p>
      {!record.url && <p>Sin enlace oficial verificado.</p>}
    </footer>
  </article>;
}

