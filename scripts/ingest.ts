import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { clickhouse, insert, rows } from "../src/lib/clickhouse";
import { bounded, BudgetStop, censusByDepartment, ipmByDepartment, searchContracts, usage,
  type CensusMunicipality, type MunicipalIpm } from "../src/lib/croma";
import { DAY, date, hash, ingestContracts, iso, ledger, reserve, validatePage } from "../src/lib/ingest-engine";
import { loadEnv, required } from "../src/lib/env";
import { departmentCode, key } from "../src/lib/territory";

loadEnv();

const { values: options } = parseArgs({
  options: {
    department: { type: "string", default: "Chocó" }, code: { type: "string" },
    from: { type: "string" }, to: { type: "string", default: iso(Date.now() - 5 * 3600000) },
    "max-requests": { type: "string" }, "confirm-db": { type: "string" },
    execute: { type: "boolean" }, refresh: { type: "boolean" },
  },
});

const to = options.to;
const from = options.from ?? iso(date(to) - 6 * DAY);
const dept = options.department.trim();
const code = options.code ?? departmentCode(dept);
const budget = Number(options["max-requests"] ?? 0);
if (!dept || !code || !/^\d{2}$/.test(code) || (departmentCode(dept) && departmentCode(dept) !== code))
  throw Error("Departamento y código DANE de dos dígitos incompatibles.");
if (date(from) > date(to) || date(to) - date(from) > 365 * DAY) throw Error("Use de 1 a 366 días.");

async function run(territory: string) {
  if (!options.execute) {
    console.log({ mode: "plan", department: dept, code: territory, from, to, calls: 0,
      next: "Para ejecutar, indique --execute --confirm-db NOMBRE --max-requests N. Consume créditos." });
    return;
  }
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 100)
    throw Error("Presupuesto explícito de 1 a 100 intentos por trabajo.");
  const database = required("CLICKHOUSE_DATABASE");
  const url = new URL(required("CLICKHOUSE_URL"));
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (database !== options["confirm-db"] || ["default", "system", "vigia_demo", "vigia_secop"].includes(database) ||
    !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(database) || url.username || url.password || url.hash || url.search ||
    url.pathname !== "/" || !(url.protocol === "https:" || (local && url.protocol === "http:")) ||
    process.env.VERCEL) throw Error("El destino no está verificado o es de simulación.");
  required("CLICKHOUSE_USER"); required("CLICKHOUSE_PASSWORD"); required("CROMA_API_KEY");
  const [check] = await rows<{ db: string; bad: number }>(
    "SELECT currentDatabase() AS db, (SELECT count() FROM contracts FINAL WHERE startsWith(id,'SIM-') " +
    "OR entity_department != {dep:String}) + (SELECT count() FROM municipalities FINAL WHERE " +
    "department_code != {code:String} OR startsWith(territory_code,'SIM-')) AS bad", { dep: dept, code: territory });
  if (check.db !== database || Number(check.bad) !== 0)
    throw Error("No se permite mezclar departamentos ni incluir datos sintéticos.");

  const root = join(homedir(), ".config", "vigia", "ingest");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const destination = hash([url.origin, database, territory, dept]).slice(0, 24);
  const file = join(root, destination + "-" + from + "-" + to + ".json");
  const initial = {
    ...ledger(from, to), from, to, dept, code: territory, destination, started: new Date().toISOString(),
    checked: "", elapsedMs: 0, dane: false,
    census: null as CensusMunicipality[] | null, ipm: null as MunicipalIpm[] | null,
  };
  const state: typeof initial = !options.refresh && existsSync(file) ?
    JSON.parse(readFileSync(file, "utf8")) : initial;
  if (state.destination !== destination || state.from !== from || state.to !== to)
    throw Error("Checkpoint incompatible.");
  const savedBytes = state.bytes, savedTime = state.elapsedMs, start = Date.now();
  function save() {
    state.checked = new Date().toISOString();
    state.bytes = savedBytes + usage.bytes;
    state.elapsedMs = savedTime + Date.now() - start;
    writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
    renameSync(file + ".tmp", file);
  }
  const charge = () => reserve(state, budget, save);
  try {
    state.state = "running"; save();
    if (!state.dane) {
      if (!state.census) {
        const p = await bounded(() => censusByDepartment(territory), charge);
        validatePage(p, 1, 500);
        if (!p.total_is_exact || p.total !== p.count || !p.count) throw Error("Censo parcial.");
        state.census = p.results; state.asOf.census = p.as_of ?? null; save();
      }
      if (!state.ipm) {
        const p = await bounded(() => ipmByDepartment(territory), charge);
        validatePage(p, 1, 500);
        if (!p.total_is_exact || p.total !== p.count) throw Error("IPM parcial.");
        state.ipm = p.results; state.asOf.ipm = p.as_of ?? null; save();
      }
      const poverty = new Map(state.ipm.map((v) => [v.territory_code, v]));
      const municipalities = state.census.map((v) => {
        const ipm = poverty.get(v.territory_code);
        const counts = [v.population?.total, v.households, v.dwellings?.total, v.services?.no_water, v.services?.no_electricity];
        if (!v.territory_code?.startsWith(territory) || v.department_code !== territory || !key(v.territory_name) ||
          counts.some((n) => !Number.isSafeInteger(n) || n < 0) ||
          [ipm?.ipm, ipm?.ipm_rural, v.latitude, v.longitude].some((n) => n != null && !Number.isFinite(n)))
          throw Error("Cobertura municipal no verificable.");
        return {
          territory_code: v.territory_code, name: v.territory_name, municipality_key: key(v.territory_name),
          department_code: territory, department: v.department_name,
          latitude: v.latitude ?? "nan", longitude: v.longitude ?? "nan",
          population: v.population.total, households: v.households, dwellings: v.dwellings.total,
          dwellings_without_water: v.services.no_water, dwellings_without_electricity: v.services.no_electricity,
          ipm: ipm?.ipm ?? null, ipm_rural: ipm?.ipm_rural ?? null,
        };
      });
      await insert("municipalities", municipalities);
      state.dane = true; state.census = null; state.ipm = null; save();
    }
    await ingestContracts(state, dept, budget, (from_date, to_date, page) =>
      searchContracts({ department: dept, from_date, to_date, page }),
      (batch) => insert("contracts", batch), save);
  } catch (err) {
    state.state = err instanceof BudgetStop ? "partial" : "error";
  } finally {
    save();
    console.log(JSON.stringify({
      state: state.state, dept, from, to, dane: state.dane, asOf: state.asOf, checked: state.checked, windows: state.windows,
      requests: state.requests, bytes: state.bytes, maxRequests: budget, allowanceRemaining: usage.creditsLeft,
      costCOP: null, writes: state.writes, rejected: state.rejected, duplicates: state.duplicates,
      rowsPerSecond: state.elapsedMs ? state.writes * 1000 / state.elapsedMs : null, checkpoint: file,
    }, null, 2));
    if (String(state.state) !== "complete") process.exitCode = 2;
  }
}
try { await run(code); }
catch {
  console.error("Ingesta no iniciada: compruebe credenciales, destino, tablas, presupuesto y checkpoint.");
  process.exitCode = 1;
} finally { await clickhouse().close(); }
