import { createHash } from "node:crypto";
import { toSearch, type Filters } from "./filters";
import { key } from "./territory";
import { publicTerm } from "./search-terms";
import type { Stats } from "./queries";
import index from "./map-index.json";
import backup from "./aggregate-backup.json";

const locales = new Set(Object.entries(index).filter(([id]) => id.startsWith("27") && id.length === 5)
  .map(([,row]) => key(String(row[0]))));
locales.add("BELEN DE BAJIRA"); // Historic Croma label. Not a boundary crosswalk.
const kinds = new Set(["Contratación directa","Régimen especial","Mínima cuantía","Selección abreviada",
  "Licitación pública","Concurso de méritos","Otra"]);

export function validateAggregateFilters(f: Filters, source: string) {
  if (f.municipality && !locales.has(f.municipality)) return "Elige un municipio del piloto de Chocó.";
  if (f.kind && !kinds.has(f.kind)) return "Elige una modalidad de la lista.";
  if (source === "croma-public" && publicTerm(f.q) === null) return "Elige un término de búsqueda pública de la lista.";
  return null;
}

export const ttlMs = 60_000;
// Only the unfiltered landing map may opt in. APIs and dossiers need the complete rows.
// Late completion warms this instance only while it remains alive, not a durable background job.
export type AggregatePolicy = { softFallback?: boolean };
export const softWaitMs = 1200;
const maxAgeMs = 600_000;
const backupMaxAgeMs = 48 * 60 * 60 * 1000;
const maxEntries = 32;
const maxBytes = 256 * 1024; // upper bound 8 MiB serialized payload per instance
const parallel = 12;
type Entry = { value: Stats; at: number };
export type Cached = Stats & { cache: { state:"hit"|"miss"|"joined"|"stale"|"backup"|"bypass";
  capturedAt:string; originFailed:boolean; originSlow?:boolean; waitedMs:number; ttlSeconds:number; attribution?:string; compatible?:string[] } };
export class Busy extends Error {}
const snapshots = new Map(Object.entries(backup));
const cacheNamespace = () => createHash("sha256").update(JSON.stringify([
  "vigia.v1",process.env.VIGIA_DATA_CUT,process.env.CLICKHOUSE_DATABASE,
  process.env.CLICKHOUSE_URL,process.env.CLICKHOUSE_USER,
])).digest("hex");

export function createAggregateCache(now:()=>number = Date.now) {
  const completed = new Map<string,Entry>();
  const active = new Map<string,{ done:Promise<Entry>; early:()=>Promise<Entry|null> }>();
  let tasks = 0;

  return async function read(source:string, f:Filters, refresh:()=>Promise<Stats>, policy:AggregatePolicy={}):Promise<Cached> {
    const invalid = validateAggregateFilters(f, source);
    if (invalid) throw Error(invalid);
    const query = f.q ? null : toSearch(f);
    const id = query === null ? null : source + ":" + cacheNamespace() + ":" + query;
    const started = performance.now();
    const before = id ? completed.get(id) : undefined;
    function result(entry:Entry,state:Cached["cache"]["state"],originSlow=false): Cached {
      const fallback = state === "stale" || state === "backup";
      return {...entry.value, cache:{state, capturedAt:new Date(entry.at).toISOString(),
        originFailed:fallback && !originSlow, originSlow, waitedMs:Math.round(performance.now()-started),
        ttlSeconds:fallback || state === "bypass" ? 0 : ttlMs / 1000,
        ...(state === "backup" && { attribution: "Croma público · captura de respaldo v1. Sin objetos ni nombres. No es una actualización en vivo.",
          compatible:["sin filtros","emergencia=1","municipio=QUIBDO"] }) }};
    }
    const recent = (at:number,limit:number) => {
      const age = now()-at;
      return age >= 0 && age < limit;
    };
    if (before && recent(before.at,ttlMs)) return result(before,"hit");
    const copy = query !== null && source === "croma-public" && !process.env.VIGIA_DATA_CUT
      ? snapshots.get(query) : undefined;
    function fallback(slow:boolean) {
      if (before && recent(before.at,maxAgeMs)) return result(before,"stale",slow);
      if (copy && !process.env.VIGIA_DATA_CUT) {
        const at = Date.parse(copy.capturedAt);
        if (recent(at,backupMaxAgeMs)) return result({value:copy.data,at},"backup",slow);
      }
    }
    const concurrent = id ? active.get(id) : undefined;
    function start() {
      if (tasks >= parallel) throw new Busy();
      tasks++;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const done = Promise.resolve().then(refresh).then(value => {
        const entry = {value, at:now()};
        if (id && Buffer.byteLength(JSON.stringify(value)) <= maxBytes) {
          completed.delete(id);
          if (completed.size >= maxEntries) completed.delete(completed.keys().next().value!);
          completed.set(id,entry);
        }
        return entry;
      }).finally(()=>{ clearTimeout(timer); tasks--; if (id) active.delete(id); });
      // One optional timer per origin request, even if a strict reader arrived first.
      let first:Promise<Entry|null> | undefined;
      function early() {
        return first ??= Promise.race([done, new Promise<null>(resolve => {
          const remaining = softWaitMs - Math.floor(performance.now()-started);
          if (remaining <= 0) resolve(null);
          else timer = setTimeout(() => resolve(null),remaining);
        })]);
      }
      const flight = {done,early};
      if (id) active.set(id,flight);
      return flight;
    }
    try {
      const flight = concurrent ?? start();
      const canWaitLess = policy.softFallback === true && source === "croma-public" && query === "" && (
        (before && recent(before.at,maxAgeMs)) || (copy && recent(Date.parse(copy.capturedAt),backupMaxAgeMs)));
      const answer = await (canWaitLess ? flight.early() : flight.done);
      const state = concurrent ? "joined" : id ? "miss" : "bypass";
      if (answer) return result(answer,state);
      // The snapshot can expire during the soft wait. Never widen filters or its TTL.
      return fallback(true) ?? result(await flight.done,state);
    } catch (error) {
      if (error instanceof Busy) throw error;
      const prior = fallback(false);
      if (prior) return prior;
      throw error;
    }
  };
}
export const cachedAggregate = createAggregateCache();
