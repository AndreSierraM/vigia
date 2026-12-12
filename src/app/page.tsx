import Image from "next/image";

import { Bars } from "@/components/bars";
import { Figure } from "@/components/figure";
import { Municipalities } from "@/components/municipalities";
import { Section } from "@/components/section";
import { Setup } from "@/components/setup";
import { Weeks } from "@/components/weeks";
import { cop, date, number, percent, sentence } from "@/lib/format";
import { stats, type Stats } from "@/lib/queries";

export const dynamic = "force-dynamic";

async function load(): Promise<Stats | null> {
  try {
    return await stats();
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function Page() {
  const data = await load();
  if (!data) return <Setup reason="No pude leer las tablas. Revisa CLICKHOUSE_URL y crea el esquema." />;
  if (data.summary.contracts === 0) return <Setup reason="Las tablas existen pero están vacías. Corre la carga." />;

  const { summary, weeks, municipalities, modalities, providers, emergency } = data;

  return (
    <main className="mx-auto max-w-5xl px-6 pb-24">
      <header className="flex items-center gap-4 py-8">
        <Image src="/croma.svg" alt="Croma" width={103} height={14} />
        <span className="text-faint">×</span>
        <Image src="/clickhouse.png" alt="ClickHouse" width={96} height={18} className="invert" />
      </header>

      <section className="pb-12 pt-8">
        <p className="font-mono text-xs uppercase tracking-wider text-faint">
          Chocó · {date(summary.first_date)} a {date(summary.last_date)} de 2026
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-medium tracking-tight">
          Qué ha contratado el Estado en Chocó desde el terremoto
        </h1>
        <p className="mt-4 max-w-2xl text-soft">
          Cada contrato publicado en SECOP por entidades del departamento, traído con la API de Croma y analizado en
          ClickHouse, junto al censo y la pobreza multidimensional de cada municipio.
        </p>

        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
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
      </section>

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
              label: sentence(row.provider, 60),
              detail: `${number(row.contracts)} contratos con ${number(row.entities)} ${row.entities === 1 ? "entidad" : "entidades"}`,
              value: row.amount,
              display: cop(row.amount),
            }))}
          />
        </Section>
      </div>

      <Section label="Emergencia" title="Los contratos más grandes que mencionan la emergencia">
        <ul className="divide-y divide-line">
          {emergency.map((contract) => (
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
              <p className="font-mono text-sm text-signal md:text-right">{cop(contract.value)}</p>
            </li>
          ))}
        </ul>
      </Section>

      <footer className="border-t border-line pt-6 font-mono text-xs text-faint">
        Fuente: SECOP I y II (Colombia Compra Eficiente) y DANE, vía api.croma.run · Los mismos números en /api/stats
      </footer>
    </main>
  );
}
