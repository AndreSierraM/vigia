import { rows } from "./clickhouse";
import { KIND_SQL, where, type Filters } from "./filters";
import type { Contract, Stats } from "./queries";
import { investigationEvidence } from "./investigations";

// One read path for the rendered case and its JSON export. Never trigger a paid lookup.
export async function dossierContext(id: string | undefined, simulated: boolean, read = investigationEvidence) {
  if (simulated || !id) return { supplier: null, investigation: null };
  const snapshot = await read(id).catch(() => null);
  if (!snapshot) return { supplier: null, investigation: null };
  const { source, asOf, status, contracted, invoiced, paid, additions, processDate, awardDate, amendmentDate } = snapshot;
  const profile = snapshot.supplier;
  // Don't transfer a sanction count between cuts, even for the same contract.
  const sameCut = profile.asOf && Date.parse(profile.asOf) === Date.parse(asOf);
  const comparable = sameCut && ["observed", "snapshot"].includes(profile.status);
  const supplier = {
    source: profile.source, asOf: profile.asOf, status: profile.status,
    contracts: profile.contracts, firstContract: profile.firstContract,
    sanctions: comparable ? profile.sanctions : null,
    coverage: sameCut || !profile.asOf ? profile.coverage : "Cortes diferentes. No se usan las sanciones en el puntaje.",
  };
  return {
    supplier,
    investigation: { source, asOf, status, contracted, invoiced, paid, additions, processDate, awardDate, amendmentDate },
  };
}

// Only the local simulator may look beyond its top results. No remote fallback.
export async function selectedContract(
  id: string, data: Pick<Stats, "largest">, filters: Filters, read = rows<Omit<Contract, 'provider' | 'url'>>,
): Promise<Contract | undefined> {
  const existing = data.largest.find(item => item.id === id);
  if (existing || !/^SIM-\d{1,6}$/.test(id) || process.env.CLICKHOUSE_DATABASE !== "vigia_demo") return existing;
  const url = process.env.CLICKHOUSE_URL?.trim();
  if (!url || !URL.canParse(url)) return;
  const { protocol, hostname } = new URL(url);
  if (!["http:", "https:"].includes(protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return;
  const filter = where(filters);
  const result = await read(`
    SELECT id, toString(sign_date) AS sign_date, entity, object,
      ${KIND_SQL} AS kind, value, is_emergency
    FROM contracts FINAL
    WHERE id = {id:String} AND platform = 'SIMULACIÓN' AND ${filter.sql}
    LIMIT 1`, { ...filter.params, id });
  return result[0]?.id === id ? { ...result[0], provider:'', url:'' } : undefined;
}
