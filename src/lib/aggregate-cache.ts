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
const maxAgeMs = 600_000;
const backupMaxAgeMs = 48 * 60 * 60 * 1000;
const maxEntries = 32;
const maxBytes = 256 * 1024; // upper bound 8 MiB serialized payload per instance
const parallel = 12;
type Entry = { value: Stats; at: number };
export type Cached = Stats & { cache: { state:"hit"|"miss"|"joined"|"stale"|"backup"|"bypass";
  capturedAt:string; originFailed:boolean; ttlSeconds:number; attribution?:string; compatible?:string[] } };
export class Busy extends Error {}
const snapshots = new Map(Object.entries(backup));
const cacheNamespace = () => createHash("sha256").update(JSON.stringify([
  "vigia.v1",process.env.VIGIA_DATA_CUT,process.env.CLICKHOUSE_DATABASE,
  process.env.CLICKHOUSE_URL,process.env.CLICKHOUSE_USER,
])).digest("hex");

export function createAggregateCache(now:()=>number = Date.now) {
  const completed = new Map<string,Entry>();
  const active = new Map<string,Promise<Entry>>();
  let tasks = 0;

  return async function read(source:string, f:Filters, refresh:()=>Promise<Stats>):Promise<Cached> {
    const invalid = validateAggregateFilters(f, source);
    if (invalid) throw Error(invalid);
    const query = f.q ? null : toSearch(f);
    const id = query === null ? null : source + ":" + cacheNamespace() + ":" + query;
    const before = id ? completed.get(id) : undefined;
    function result(entry:Entry,state:Cached["cache"]["state"]): Cached {
      return {...entry.value, cache:{state, capturedAt:new Date(entry.at).toISOString(),
        originFailed:state === "stale" || state === "backup", ttlSeconds:state === "bypass" ? 0 : ttlMs / 1000,
        ...(state === "backup" && { attribution: "Croma público · captura de respaldo v1. Sin objetos ni nombres. No es una actualización en vivo.",
          compatible:["sin filtros","emergencia=1","municipio=QUIBDO"] }) }};
    }
    if (before && now() - before.at < ttlMs) return result(before,"hit");
    const concurrent = id ? active.get(id) : undefined;
    try {
      if (concurrent) return result(await concurrent,"joined");
      if (tasks >= parallel) throw new Busy();
      tasks++;
      const pending = Promise.resolve().then(refresh).then(value => {
        const entry = {value, at:now()};
        if (id && Buffer.byteLength(JSON.stringify(value)) <= maxBytes) {
          completed.delete(id);
          if (completed.size >= maxEntries) completed.delete(completed.keys().next().value!);
          completed.set(id,entry);
        }
        return entry;
      }).finally(()=>{tasks--; if (id) active.delete(id);});
      if (id) active.set(id,pending);
      return result(await pending, id ? "miss" : "bypass");
    } catch (error) {
      if (error instanceof Busy) throw error;
      if (before && now() - before.at < maxAgeMs) return result(before,"stale");
      // Only a matching, public, date-stamped capture. Never change source or drop filters.
      const copy = query !== null && source === "croma-public" && !process.env.VIGIA_DATA_CUT && snapshots.get(query);
      if (copy) {
        const at = Date.parse(copy.capturedAt);
        const age = now()-at;
        if (age >= 0 && age < backupMaxAgeMs) return result({value:copy.data,at},"backup");
      }
      throw error;
    }
  };
}
export const cachedAggregate = createAggregateCache();
