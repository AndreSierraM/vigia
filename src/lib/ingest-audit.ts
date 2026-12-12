import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { DAY, date, type Ledger } from "./ingest-engine";

type Column = { table: string; name: string; type: string };
export const inventorySQL = "SELECT table, name, type FROM system.columns WHERE database=currentDatabase() " +
  "AND table IN ('contracts','municipalities')";

// Source the expected columns from the project DDL, never execute that file.
export function verifyInventory(columns: Column[]) {
  const ddl = readFileSync(new URL("../../db/schema.sql", import.meta.url), "utf8");
  for (const table of ["contracts", "municipalities"]) {
    const body = ddl.split("CREATE TABLE IF NOT EXISTS " + table + "\n(\n")[1]?.split("\n)\nENGINE")[0];
    const fields = [...(body ?? "").matchAll(/^    (\w+) ([\w()]+)(?:[, ]|$)/gm)];
    if (!fields.length || fields.some(([, name, type]) =>
      !columns.some(c => c.table === table && c.name === name && c.type === type))) {
      throw Error("Esquema de lectura incompleto o incompatible.");
    }
  }
}


export function ageSeconds(iso: string | null, now: number) {
  if (!iso) return null;
  const at = Date.parse(iso);
  return Number.isFinite(at) && at <= now ? Math.floor((now - at) / 1000) : null;
}

// A high signature date is not proof of contiguous coverage or source freshness.
export function progress(state: Ledger, now: number) {
  const ordered = [...state.windows].sort((a, b) => a.from.localeCompare(b.from));
  let through: string | null = null;
  for (const w of ordered) {
    if (w.state !== "complete" || !w.exact || w.count !== w.total || w.accepted !== w.count ||
        (through && date(through) + DAY !== date(w.from))) break;
    through = w.to;
  }
  const cuts = new Set(ordered.map(w => w.asOf));
  const sourceCut = cuts.size === 1 ? ordered[0]?.asOf ?? null : null;
  return {
    through, sourceCut, sourceAgeSeconds: ageSeconds(sourceCut, now),
    censusAgeSeconds: ageSeconds(state.asOf.census, now), ipmAgeSeconds: ageSeconds(state.asOf.ipm, now),
    unique: Object.keys(state.versions).length, lastSignDate: state.lastSignDate,
    lastKnownUpdate: state.lastKnownUpdate,
    expected: ordered.every(w => w.exact && w.total != null)
      ? ordered.reduce((n, w) => n + (w.total ?? 0), 0) : null,
  };
}

export function validateResume(state: Ledger, from: string, to: string) {
  const ordered = [...state.windows].sort((a, b) => a.from.localeCompare(b.from));
  if (!Number.isSafeInteger(state.requests) || state.requests < 0 || state.requests > 100 ||
      ordered[0]?.from !== from || ordered.at(-1)?.to !== to) throw Error("Checkpoint inválido.");
  for (const [i, w] of ordered.entries()) {
    if (date(w.to) < date(w.from) || (i && date(ordered[i-1].to) + DAY !== date(w.from)) ||
      !Number.isSafeInteger(w.next) || w.next < 1 || !Number.isSafeInteger(w.count) || w.count < 0 ||
      !Number.isSafeInteger(w.accepted) || w.accepted < 0 || w.accepted > w.count ||
      (w.state === "complete" && (!w.exact || w.count !== w.total || w.count !== w.accepted))) {
      throw Error("Ventana inválida en el checkpoint.");
    }
  }
}

// One writer per destination on this host, even with different date ranges.
// A hard crash leaves the lock for manual verification; never steal a live lock.
export async function exclusive(path: string, work: () => Promise<void>) {
  writeFileSync(path, JSON.stringify({ pid: process.pid, started: new Date().toISOString() }),
    { mode: 0o600, flag: "wx" });
  try { await work(); } finally { unlinkSync(path); }
}

export type PilotShape = {
  total: string; unique: string; mentions: string; first: string | null; last: string | null;
  early: string; late: string; municipalities: string; invalid: string; invalidMunicipalities: string;
};

// Dated aggregate observations only. Never write these numbers into ClickHouse.
export function matchesPilot(v: PilotShape) {
  return v.total === "1480" && v.mentions === "46" && v.unique === "1480" && v.first === "2026-08-10" &&
    v.last === "2026-12-09" && v.early === "815" && v.late === "665" &&
    v.municipalities === "30" && v.invalid === "0" && v.invalidMunicipalities === "0";
}

// No default/admin account or accidental use of the loader on the web.
export function verifyLoader(reader: Record<string, string | undefined>, loader: Record<string, string | undefined>) {
  const origin = new URL(reader.CLICKHOUSE_URL ?? "");
  const destination = new URL(loader.CLICKHOUSE_URL ?? "");
  if (!reader.CLICKHOUSE_DATABASE || reader.CLICKHOUSE_DATABASE !== loader.CLICKHOUSE_DATABASE ||
      origin.origin !== destination.origin || destination.pathname !== "/" ||
      destination.username || destination.password || destination.search || destination.hash ||
      origin.protocol !== "https:" || !origin.hostname.endsWith(".clickhouse.cloud") ||
      !["", "8443"].includes(origin.port) || reader.CLICKHOUSE_USER !== "vigia_vercel_reader" ||
      !reader.CLICKHOUSE_PASSWORD || !loader.CLICKHOUSE_PASSWORD ||
      !/^vigia_loader_[0-9a-f]{8}$/i.test(loader.CLICKHOUSE_USER ?? "") ||
      loader.CLICKHOUSE_PASSWORD === reader.CLICKHOUSE_PASSWORD) throw Error("Roles no verificados.");
}

