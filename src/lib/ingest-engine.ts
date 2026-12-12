import { createHash } from "node:crypto";
import { bounded, BudgetStop, CromaError, type Page, type SecopContract } from "./croma";
import { key } from "./territory";

export const DAY = 86400000;
export function iso(t: number) { return new Date(t).toISOString().slice(0, 10); }
export function date(s: unknown): number {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) ||
    iso(Date.parse(s)) !== s) throw Error("Fecha ISO inválida.");
  return Date.parse(s);
}
export function hash(data: unknown) { return createHash("sha256").update(JSON.stringify(data)).digest("hex"); }

export type State = "running" | "complete" | "partial" | "error";
type Window = {
  from: string; to: string; next: number; count: number; accepted: number;
  total: number | null; exact: boolean; asOf: string | null;
  reason?: string; state: State;
};
export function windowFor(from: string, to: string): Window {
  if (date(from) > date(to)) throw Error("Rango inválido.");
  return { from, to, next: 1, count: 0, accepted: 0, total: null, exact: false, asOf: null, state: "running" };
}
export function validatePage<T>(p: Page<T>, page: number, limit: number) {
  if (!p || !Array.isArray(p.results) || p.results.length !== p.count || p.count > limit ||
    typeof p.total_is_exact !== "boolean" || !Number.isSafeInteger(p.total) || p.total < p.count ||
    !Number.isSafeInteger(p.total_pages) || p.total_pages < 0 || p.total_pages > 1000 ||
    (p.page !== undefined && p.page !== page) || (p.as_of != null && (typeof p.as_of !== "string" || !Number.isFinite(Date.parse(p.as_of)))) ||
    (p.total > 0 && (p.total_pages < page || !p.count))) throw Error("Página inválida.");
}

function normalize(c: SecopContract, dept: string, w: Window) {
  if (!c || !c.platform || !["secop_i", "secop_ii"].includes(c.platform) ||
    typeof c.id !== "string" || !c.id.startsWith(c.platform + ":") || !c.id.split(":")[1]?.trim() ||
    !c.entity_department || key(c.entity_department) !== key(dept) ||
    !Number.isFinite(c.value) || (c.additions_value != null && !Number.isFinite(c.additions_value)) ||
    (c.duration_days != null && !Number.isSafeInteger(c.duration_days))) throw Error("invalid");
  const signed = date(c.sign_date);
  if (signed < date(w.from) || signed > date(w.to)) throw Error("range");
  for (const d of [c.start_date, c.end_date, c.updated_date]) if (d != null) date(d);
  for (const s of [c.entity, c.entity_nit, c.entity_level, c.entity_city, c.provider, c.provider_document,
    c.object, c.contract_type, c.modality, c.modality_justification, c.status, c.url]) {
    if (s != null && typeof s !== "string") throw Error("type");
  }
  if (c.url) {
    const u = new URL(c.url);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.endsWith(".gov.co") || u.username || u.password)
      throw Error("url");
  }
  return {
    id: c.id, platform: c.platform, entity: c.entity ?? "", entity_nit: c.entity_nit ?? "",
    entity_level: c.entity_level ?? "", entity_department: dept, entity_city: c.entity_city ?? "",
    municipality_key: key(c.entity_city), provider: c.provider ?? "", provider_document: c.provider_document ?? "",
    object: c.object ?? "", contract_type: c.contract_type ?? "", modality: c.modality ?? "",
    modality_justification: c.modality_justification ?? "", status: c.status ?? "", value: c.value,
    // The existing analytical column is Float64. JSONEachRow accepts quoted nan.
    // It is NOT a zero. Readers must use isFinite() when examining additions.
    additions_value: c.additions_value ?? "nan", sign_date: c.sign_date,
    start_date: c.start_date ?? null, end_date: c.end_date ?? null, duration_days: c.duration_days ?? null,
    url: c.url ?? "",
  };
}

export function ledger(from: string, to: string) {
  return {
    state: "running" as State, requests: 0, bytes: 0, windows: [windowFor(from, to)],
    lastSignDate: null as string | null, lastKnownUpdate: null as string | null,
    allowanceRemaining: null as number | null, stop: null as "interrupted" | "quota" | "budget" | null,
    asOf: { census: null as string | null, ipm: null as string | null },
    versions: {} as Record<string, { updated: string | null; version: string }>,
    rejected: {} as Record<string, number>, duplicates: 0, writes: 0,
  };
}
export type Ledger = ReturnType<typeof ledger>;
export function reserve(state: Ledger, max: number, save: () => void, interrupted = false) {
  state.stop = interrupted ? "interrupted" : state.allowanceRemaining === 0 ? "quota" :
    !Number.isSafeInteger(max) || max <= 0 || state.requests >= max ? "budget" : null;
  if (state.stop) throw new BudgetStop(state.stop);
  state.requests++;
  save();
}

export async function ingestContracts(
  state: Ledger, department: string, budget: number,
  fetchPage: (from: string, to: string, page: number) => Promise<Page<SecopContract>>,
  write: (batch: ReturnType<typeof normalize>[]) => Promise<void>, save: () => void,
  charge = () => reserve(state, budget, save),
) {
  state.state = "running";
  for (let i = 0; i < state.windows.length; i++) {
    const w = state.windows[i];
    if (w.state === "complete" || w.reason === "capped" || w.reason === "quarantine" || w.reason === "drift") continue;
    try {
      w.state = "running";
      delete w.reason;
      while (true) {
        const page = await bounded(() => fetchPage(w.from, w.to, w.next), charge);
        validatePage(page, w.next, 100);
        if (w.next === 1 && !page.total_is_exact && w.from !== w.to) {
          const mid = Math.floor((date(w.from) + date(w.to)) / (2 * DAY)) * DAY;
          state.windows.splice(i, 1, windowFor(iso(mid + DAY), w.to), windowFor(w.from, iso(mid)));
          i--;
          save();
          break;
        }
        if (w.next > 1 && (w.total !== page.total || w.exact !== page.total_is_exact ||
            w.asOf !== (page.as_of ?? null))) {
          w.state = "partial"; w.reason = "drift"; save(); break;
        }
        w.total = page.total;
        w.asOf = page.as_of ?? null;
        w.exact = page.total_is_exact;
        const batch = new Map<string, { row: ReturnType<typeof normalize>; updated: string | null; version: string }>();
        let bad = 0, duplicates = 0;
        for (const c of page.results) {
          try {
            const row = normalize(c, department, w);
            const id = hash(row.id);
            const updated = c.updated_date ?? null;
            const version = hash([row, updated]);
            const old = batch.get(id) ?? state.versions[id];
            if (old?.version === version || (old?.updated && (!updated || updated < old.updated))) {
              duplicates++; continue;
            }
            batch.set(id, { row, updated, version });
          } catch { bad++; }
        }
        if (batch.size) await write([...batch.values()].map((v) => v.row));
        for (const [id, item] of batch) {
          state.versions[id] = { version: item.version, updated: item.updated };
          const signed = item.row.sign_date;
          if (signed && (!state.lastSignDate || signed > state.lastSignDate)) state.lastSignDate = signed;
          if (item.updated && (!state.lastKnownUpdate || item.updated > state.lastKnownUpdate))
            state.lastKnownUpdate = item.updated;
        }
        if (bad) state.rejected[w.from + "/" + w.to + ":" + w.next] = bad;
        state.writes += batch.size;
        state.duplicates += duplicates;
        w.count += page.count;
        w.accepted += page.count - bad;
        w.next++;
        if (w.next > page.total_pages) {
          w.reason = !w.exact ? "capped" : w.accepted !== w.count ? "quarantine" :
            w.count !== w.total ? "drift" : undefined;
          w.state = w.reason ? "partial" : "complete";
          save(); break;
        }
        save();
      }
    } catch (err) {
      w.state = err instanceof BudgetStop ? "partial" : "error";
      w.reason = err instanceof BudgetStop ? state.stop ?? "budget" : err instanceof CromaError ? "http_" + err.status : "invalid_or_write";
      state.state = w.state;
      save();
      return;
    }
  }
  const cuts = new Set(state.windows.map(w => w.asOf));
  const expected = state.windows.reduce((sum, w) => sum + (w.total ?? 0), 0);
  state.state = state.windows.every((w) => w.state === "complete") && cuts.size === 1 &&
    Object.keys(state.versions).length === expected ? "complete" : "partial";
  save();
}