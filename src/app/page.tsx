import Image from "next/image";

import { Bars } from "@/components/bars";
import { Figure } from "@/components/figure";
import { Filters } from "@/components/filters";
import { Municipalities } from "@/components/municipalities";
import { Preventive } from "@/components/preventive";
import { Repo } from "@/components/repo";
import { Section } from "@/components/section";
import { Setup } from "@/components/setup";
import { Weeks } from "@/components/weeks";
import { cop, date, number, percent, sentence } from "@/lib/format";
import { isFiltered, parseFilters, type Filters as FilterValue } from "@/lib/filters";
import { facets as loadFacets, stats, type Facets, type Stats } from "@/lib/queries";

import { publicDashboard, usesSharedCroma } from "@/lib/public-croma";
import { key } from "@/lib/territory";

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

export default async function Page({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
  const filters = parseFilters(await searchParams);
  const shared = usesSharedCroma();
  if (shared) filters.municipality = key(filters.municipality);
  const loaded = await load(filters);
  if (shared && (!loaded || (!isFiltered(filters) && !loaded.data.summary.contracts))) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-medium">Vigía · Chocó</h1>
        <p className="mt-4">No hay datos disponibles de Croma en este momento.</p>
        <a className="mt-4 inline-block underline" href="">Volver a consultar</a>
      </main>
    );
  }
  if (!loaded) return <Setup reason="No pude leer las tablas. Revisa CLICKHOUSE_URL y crea el esquema." />;

  const { data, facets } = loaded;
  const { timing, summary, weeks, municipalities, modalities, providers, largest } = data;
  const empty = summary.contracts === 0;
  if (empty && !isFiltered(filters)) return <Setup reason="Las tablas existen pero están vacías. Corre la carga." />;

  return (
    <main className="mx-auto max-w-5xl px-6 pb-24">
      <header className="flex items-center gap-4 py-8">
        <Image src="/croma.svg" alt="Croma" width={103} height={14} />
        <span className="text-faint">×</span>
        <Image src="/clickhouse.png" alt="ClickHouse" width={96} height={18} className="invert" />
        <Repo />
      </header>

      <section className="pb-12 pt-8">
        <p className="font-mono text-xs uppercase tracking-wider text-faint">Vigía · Chocó · desde el 10 de agosto de 2026</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-medium tracking-tight">
          Qué ha contratado el Estado en Chocó desde el terremoto
        </h1>
        <p className="mt-4 max-w-2xl text-soft">
          Cada contrato publicado en SECOP por entidades del departamento, traído con la API de Croma y analizado en
          ClickHouse, junto al censo y la pobreza multidimensional de cada municipio.
        </p>
        {shared && (
          <p className="mt-4 max-w-2xl text-sm text-soft">
            Solo lectura · Datos de <a className="underline" href="https://clickhouse.usecroma.com/">Croma</a> en
            su instancia compartida de ClickHouse. Esta vista no usa un motor propio ni realiza control previo del gasto.
            Las consultas se guardan en caché durante una hora.
          </p>
        )}
      </section>

      <Filters value={filters} facets={facets}>
        <p className="mt-4 font-mono text-xs text-faint">
          {number(summary.contracts)} contratos · ClickHouse leyó {number(timing.rows_read)} filas en {timing.queries}{" "}
          consultas · {timing.milliseconds} ms
        </p>
        <div className="mb-10 mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          <Figure label="Contratado" value={cop(summary.amount)} detail={`${number(summary.contracts)} contratos`} />
          <Figure
            label="Menciona la emergencia"
            value={cop(summary.emergency_amount)}
            detail={`${number(summary.emergency_contracts)} contratos, ${percent(summary.emergency_amount, summary.amount)} del valor`}
          />
          <Figure
            label="Contratación directa"
            value={percent(summary.direct_amount, summary.amount)}
            detail={`${cop(summary.direct_amount)} del valor total`}
          />
          <Figure
            label="Quién contrata"
            value={number(summary.entities)}
            detail={`entidades con ${number(summary.providers)} contratistas`}
          />
        </div>

        {!empty && <Preventive summary={summary} providers={providers} largest={largest} />}

        {empty ? (
          <p className="border-t border-line py-16 text-center text-soft mt-10">
            Ningún contrato coincide con esos filtros
          </p>
        ) : (
          <>
            <Section
              label="En el tiempo"
              title="Valor contratado por semana"
              note="Un contrato cuenta como de emergencia cuando su objeto habla de terremoto, sismo, emergencia, calamidad, reconstrucción, albergues o ayuda humanitaria."
            >
              <Weeks weeks={weeks} />
            </Section>

            <Section
              label="Territorio"
              title="Plata contratada frente a la necesidad de cada municipio"
              note="El municipio es el de la entidad que contrata. Población y hogares sin acueducto vienen del censo 2018 del DANE."
            >
              <Municipalities rows={municipalities} />
            </Section>

            <div className="grid gap-x-12 md:grid-cols-2">
              <Section label="Cómo se contrata" title="Modalidades">
                <Bars
                  items={modalities.map((row) => ({
                    key: row.kind,
                    label: row.kind,
                    detail: `${number(row.contracts)} contratos`,
                    value: row.amount,
                    display: cop(row.amount),
                  }))}
                />
              </Section>

              <Section label="A quién" title="Contratistas con más valor">
                <Bars
                  items={providers.map((row) => ({
                    key: row.provider_document,
                    label: sentence(row.provider_name, 60),
                    detail: `${number(row.contracts)} contratos con ${number(row.entities)} ${row.entities === 1 ? "entidad" : "entidades"}`,
                    value: row.amount,
                    display: cop(row.amount),
                  }))}
                />
              </Section>
            </div>

            <Section
              label="Contratos"
              title="Los contratos más grandes"
              note="En amarillo, los que mencionan la emergencia. El título abre el contrato en SECOP."
            >
              <ul className="divide-y divide-line">
                {largest.map((contract) => (
                  <li key={contract.id} className="grid gap-x-6 gap-y-1 py-4 md:grid-cols-[5rem_minmax(0,1fr)_6rem]">
                    <p className="font-mono text-xs text-faint md:pt-0.5">{date(contract.sign_date)}</p>
                    <div className="min-w-0">
                      <a href={contract.url} target="_blank" rel="noreferrer" className="text-sm hover:underline">
                        {sentence(contract.object)}
                      </a>
                      <p className="mt-1 text-xs text-soft">
                        {sentence(contract.entity, 70)} a {sentence(contract.provider, 60)} · {contract.kind}
                      </p>
                    </div>
                    <p className={`font-mono text-sm md:text-right ${contract.is_emergency ? "text-signal" : ""}`}>
                      {cop(contract.value)}
                    </p>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}
      </Filters>

      <footer className="border-t border-line pt-6 font-mono text-xs text-faint">
        Fuente: SECOP I y II y DANE, vía Croma · <a href="/api/stats">Datos en JSON</a> · Adaptado de la{" "}
        <a className="underline" href="https://github.com/croma-labs/croma-clickhouse">plantilla de Croma</a>
      </footer>
    </main>
  );
}
