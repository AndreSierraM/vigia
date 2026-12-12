"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actorBalances, actorLabel, demoActivities, demoCoordination, demoProposal, type Activity } from "@/lib/coordination-core";
import { committed, transition, type Actor, type Ledger } from "@/lib/ledger";
import { cop, number, place } from "@/lib/format";
import { key } from "@/lib/territory";

type Props = {
  ledger: Ledger;
  locked: boolean;
  onLedgerChange: (next: Ledger) => void;
  onPropose: (data: {actor: string; bucket: string; activity: Activity}) => void;
};
const types = ["Estado","ONG","Cooperación","Privado"] as const;
const roles = ["Aportante","Ejecutor","Receptor"] as const;
const states = {presence:"Presencia", committed:"Compromiso", active:"En curso", delivered:"Entregado", cancelled:"Anulado"};
const filters = {
  type: ["Tipo", ...types], role: ["Rol", ...roles], bucket:["Rubro","Agua","Salud","Albergues"],
  place:["Territorio","Quibdó","Sin ubicación"], period:["Periodo","Octubre 2026","Noviembre 2026","Diciembre 2026","Sin periodo"],
  status:["Estado","Presencia","Compromiso","En curso","Entregado","Sin actividad registrada"],
} as const;
const selector = "min-h-10 w-full min-w-0 rounded-lg border border-input bg-card px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring";
const exact = (value:number) => "$" + number(value);
const typeOf = (a:Actor) => a.type ?? (a.id === "alcaldia" ? "Estado" : "ONG");
const roleOf = (a:Actor) => a.role ?? (a.id === "ong" ? "Ejecutor" : "Aportante");

function Register({ledger,onLedgerChange}: Pick<Props,"ledger" | "onLedgerChange">) {
  const [message,setMessage] = useState("");
  function add(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const type = types.find(v => v === data.get("type"));
    const role = roles.find(v => v === data.get("role"));
    const amount = Number(data.get("amount"));
    if (!type || !role || !Number.isSafeInteger(amount) || amount < 0 || (!amount && role === "Aportante") ||
        !data.has("proof")) return setMessage("Confirma el respaldo y un importe válido en pesos.");
    const n = ledger.actors.length + 1;
    const actor: Actor = {id:"sim-" + n, type, role, amount, evidence:"SIM-ACTA-" + n};
    const next = transition(ledger,{action:"commit",actor,emergency:ledger.emergency,
      reason:"Registro con acta simulada",by:"Gestor demo",at:new Date().toISOString()});
    onLedgerChange(next);
    const last = next.audit.at(-1);
    setMessage(last?.ok ? actorLabel(actor) + " · " + exact(amount) + " · " + actor.evidence : last?.reason ?? "No se registró");
    if (last?.ok) form.reset();
  }
  return <details className="group rounded-lg border p-3">
    <summary className="flex cursor-pointer items-center gap-2 font-medium"><Plus aria-hidden className="size-4"/>
      Registrar actor de prueba <ChevronDown aria-hidden className="ml-auto size-4 group-open:rotate-180"/></summary>
    <form onSubmit={add} className="mt-3 space-y-3">
      <div className="grid gap-2 @lg:grid-cols-3">
        <label>Tipo<select className={selector} name="type">{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Rol principal<select className={selector} name="role">{roles.map(r => <option key={r}>{r}</option>)}</select></label>
        <label>Aporte en COP<Input className="h-10" required type="number" name="amount" min={0} max={1000000000000} step={1} defaultValue={25000000}/></label>
      </div>
      <p className="text-xs text-muted-foreground">Solo el aporte respaldado cambia los topes. Para registrar un ejecutor o receptor sin aporte, indica $0.</p>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" required name="proof"/> Asociar acta de prueba. No se cargan documentos reales.</label>
      <Button type="submit">Registrar en esta sesión</Button>
      <p role="status" className="text-xs font-medium">{message}</p>
    </form>
  </details>;
}

function Balance({row}: {row:ReturnType<typeof actorBalances>[number]}) {
  const parts = [
    ["Autorizado",row.authorized,"bg-primary"],
    ["Facturado sin autorizar",row.invoiced-row.authorized,"bg-paper"],
    ["Reservado sin factura",row.reserved-row.invoiced,"bg-bar"],
    ["Disponible",row.available,"bg-muted"],
  ] as const;
  const total = Math.max(row.committed,row.reserved);
  return <div className="space-y-2">
    <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-muted">{total > 0 && parts.map(([title,value,color]) =>
      <span key={title} className={color} style={{width:(value / total * 100) + "%"}}/>)}</div>
    <dl className="grid gap-1 text-xs @lg:grid-cols-2">{parts.map(([title,value,color]) =>
      <div key={title} className="flex items-center gap-2">
        <dt><i aria-hidden className={"mr-1 inline-block size-2 rounded-sm " + color}/>{title}</dt>
        <dd className="ml-auto tabular-nums">{exact(value)}</dd>
      </div>)}</dl>
    {row.excess > 0 && <p className="text-destructive">Exceso sobre el aporte: {exact(row.excess)}.</p>}
  </div>;
}

export function ActorsPanel({ledger,locked,onLedgerChange,onPropose}: Props) {
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState<Partial<Record<keyof typeof filters,string>>>({});
  const [bucket,setBucket] = useState("agua");
  const activities = demoActivities(ledger);
  const water = demoCoordination(ledger);
  const visible = actorBalances(ledger).filter(({actor}) => {
    if (!key(actorLabel(actor)).includes(key(query)) || (filter.type && typeOf(actor) !== filter.type) ||
        (filter.role && roleOf(actor) !== filter.role && !(filter.role === "Aportante" && actor.amount > 0))) return false;
    const rows = activities.filter(a => a.actorId === actor.id);
    if (!rows.length) return !filter.bucket && (!filter.status || filter.status === "Sin actividad registrada") &&
      (!filter.place || filter.place === "Sin ubicación") && (!filter.period || filter.period === "Sin periodo");
    return rows.some(a => (!filter.place || (filter.place === "Quibdó" && a.executionCode === "27001")) &&
      (!filter.period || (filter.period === "Octubre 2026" && a.start <= water.end && a.end >= water.start) ||
        (filter.period === "Noviembre 2026" && a.start <= "2026-11-30" && a.end >= "2026-11-01") ||
        (filter.period === "Diciembre 2026" && a.start <= "2026-12-31" && a.end >= "2026-12-01")) &&
      (!filter.bucket || place(a.needId) === filter.bucket) && (!filter.status || states[a.status] === filter.status));
  });
  const byBucket = (need:string) => activities.filter(a => a.needId === need && a.executionCode === water.executionCode &&
    a.start >= water.start && a.end <= water.end);
  const display = byBucket(bucket);
  const propose = (actor:string) => onPropose({actor,bucket,activity:demoProposal(ledger,actor,bucket)});
  return <section id="actores" aria-label="Actores de la simulación" className="@container min-w-0 space-y-3 text-sm [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-baseline justify-between gap-1">
      <h3 className="font-medium">Actores de prueba · {ledger.actors.length}</h3>
      <span className="tabular-nums">{exact(committed(ledger))} comprometidos</span>
    </div>
    <p className="text-xs text-muted-foreground">Registro público obligatorio y aporte privado voluntario en esta simulación. Sin datos de SECOP.</p>
    <Register ledger={ledger} onLedgerChange={onLedgerChange}/>
    <details className="rounded-lg bg-muted px-3">
      <summary className="py-3 font-medium">Entregas simuladas · {place(bucket)} · oct. 2026</summary>
      <div className="pb-3">
      <table className="my-2 w-full table-fixed text-left text-xs">
        <caption className="sr-only">Entregas por municipio y necesidad, para todos los actores</caption>
        <thead><tr><th scope="col">Municipio</th>{ledger.buckets.map(({id}) =>
          <th scope="col" className="text-center font-medium" key={id}>{place(id)}</th>)}</tr></thead>
        <tbody><tr><th scope="row" className="font-medium">Quibdó</th>
          {ledger.buckets.map(({id}) => {
            const rows = byBucket(id).filter(a => a.status === "delivered" && a.quantity !== null);
            const amount = id === "agua" ? water.delivered : rows.length ? rows.reduce((n,a) => n + a.quantity!,0) : null;
            return <td className="p-0.5" key={id}>
              <Button variant={id === bucket ? "default" : "outline"} type="button" aria-pressed={id === bucket}
                aria-label={"Ver entregas de " + id + (amount === null ? ": sin dato" : ": " + number(amount) + (id === "agua" ? " litros" : " kits"))} className="h-auto min-h-10 w-full whitespace-normal px-1 text-xs"
                onClick={() => setBucket(id)}>{amount === null ? "Sin dato" : number(amount) + (id === "agua" ? " L" : " kits")}</Button>
            </td>;
          })}</tr></tbody>
      </table>
      <p role="status" className="font-medium">{place(bucket)} · {bucket !== "agua" || water.gap === null ? "Sin meta comparable" :
        "Meta " + number(water.required) + " L · faltan " + number(water.gap) + " L por entregar"}</p>
      <ul className="mt-1 space-y-1 text-xs">{display.map(a => {
        const actor = ledger.actors.find(v => v.id === a.actorId);
        return <li key={a.activityId}>{actor ? actorLabel(actor) : "Sin actor"} · {states[a.status]} · {a.quantity === null ? "Sin cantidad" :
          number(a.quantity) + " " + a.unit} · {a.source}</li>;
      })}</ul>
      {!display.length && <p className="text-xs">No hay actividad documentada en este rubro.</p>}
      </div>
    </details>
    <div className="flex flex-wrap items-center gap-2">
      <Input aria-label="Buscar actor" placeholder="Buscar actor" value={query} onChange={e => setQuery(e.target.value)}
        type="search" className="h-10 min-w-32 flex-1"/>
      <Button type="button" variant="ghost" disabled={!query && !Object.values(filter).some(Boolean)} aria-label="Limpiar filtros de actores" onClick={() => {setQuery("");setFilter({});}}>Limpiar</Button>
    </div>
    <details>
      <summary className="cursor-pointer font-medium">Filtrar actores · {visible.length} de {ledger.actors.length}</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 @lg:grid-cols-3">
        {(Object.keys(filters) as (keyof typeof filters)[]).map(field => {
          const [title,...options] = filters[field];
          return <label key={field} className="min-w-0 text-xs">{title}<select className={selector} value={filter[field] ?? ""}
            onChange={e => setFilter({...filter,[field]:e.target.value})}>
            <option value="">Todos</option>{options.map(v => <option key={v}>{v}</option>)}
          </select></label>;
        })}
      </div>
    </details>
    <div className="divide-y border-y">{visible.map(row => {
      const {actor} = row;
      return <details className="group py-3" key={actor.id}>
        <summary className="flex cursor-pointer items-center gap-2">
          <span className="flex-1 font-medium">{actorLabel(actor)}<span className="block text-xs font-normal text-muted-foreground">
            {typeOf(actor)} · {roleOf(actor)}{roleOf(actor) !== "Aportante" && row.committed > 0 && " y aportante"}</span></span>
          <span className="text-right font-semibold tabular-nums">{cop(row.committed)}
            <span className="block text-xs font-normal text-muted-foreground">{cop(row.reserved)} reservado</span></span>
          <ChevronDown aria-hidden className="size-4 group-open:rotate-180"/>
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-xs">Acta {actor.evidence} · Aporte {exact(row.committed)} · Facturado {exact(row.invoiced)}</p>
          <Balance row={row}/>
          {activities.filter(a => a.actorId === actor.id).map(a => <p className="text-xs" key={a.activityId}>
            {a.start} a {a.end} · Quibdó · {place(a.needId)} · {states[a.status]} · {a.quantity == null ? "Sin dato" : number(a.quantity) + " " + a.unit}
          </p>)}
          {!locked && row.available > 0 && <Button variant="outline" type="button" onClick={() => propose(actor.id)}>
            Proponer compra · {place(bucket)}<ArrowUpRight aria-hidden/></Button>}
        </div>
      </details>;
    })}</div>
    {!visible.length && <p role="status">Ningún actor coincide con los filtros.</p>}
  </section>;
}
