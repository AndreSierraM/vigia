export const FEATURED_CONTRACT_ID = "secop_ii:CO1.PCCNTR.9851042";
export type SupplierEvidence = {
  source: "Croma · SECOP";
  asOf: string | null;
  status: "snapshot" | "observed" | "partial" | "no_history" | "unavailable" | "limited";
  contracts: number | null;
  firstContract: string | null;
  sanctions: number | null;
  coverage: string;
};

function empty(status: SupplierEvidence["status"], coverage: string, asOf: string | null = null): SupplierEvidence {
  return { source: "Croma · SECOP", status, asOf, contracts: null, firstContract: null, sanctions: null, coverage };
}

const caveat = "Historial SECOP, no antigüedad legal. Las sanciones registradas no establecen inhabilidad ni acreditan antecedentes.";

/** Public, read-only projection. No paid endpoint can be triggered from a public route. */
export async function supplierEvidence(recordId: string): Promise<SupplierEvidence> {
  if (recordId !== FEATURED_CONTRACT_ID) return empty("unavailable", "Sin perfil público verificado para este contrato.");
  // Croma contract-record + profile, checked 2026-12-12. This is a dated snapshot, never a live attestation.
  return { source: "Croma · SECOP", asOf: "2026-12-12T15:29:35.395Z", status: "snapshot",
    contracts: 29, firstContract: "2006-12-20", sanctions: 0, coverage: "Copia verificada de Croma · SECOP, no es una consulta en vivo. " + caveat };
}

type Contract = { found?: boolean; as_of?: string; record_id?: string;
  contract?: { id?: string; provider_document?: string | null } | null };
type Profile = { found?: boolean; as_of?: string; document?: string;
  as_contractor?: { contracts?: number; first_contract_date?: string | null; sanctions?: number } };
export type SupplierLookup = (path: string, body: Record<string, unknown>) => Promise<unknown>;

function canonicalId(document?: string | null) {
  if (typeof document !== "string") return null;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:-\d)?$/.test(document)) return null;
  const normalized = document.replaceAll(".", "").replace(/-\d$/, "");
  return /^\d{4,20}$/.test(normalized) ? normalized : null;
}
function dateOrNull(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value.slice(0, 10)).toISOString().slice(0, 10) === value.slice(0, 10) ? value : null;
}
function count(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** One instance per trusted server-side enrichment job. No calls until explicitly requested.
 * Only allow contract IDs sourced by the job; keep this out of unauthenticated routes. */
export function createSupplierResolver(options: {
  allowedIds: readonly string[]; maxCalls: number; lookup: SupplierLookup; now?: () => number; ttlMs?: number;
}) {
  const { maxCalls, lookup, now = Date.now, ttlMs = 3600000 } = options;
  if (!Number.isSafeInteger(maxCalls) || maxCalls < 0 || maxCalls > 100 || !Number.isFinite(ttlMs) || ttlMs <= 0)
    throw new Error("Presupuesto o caducidad inválidos.");
  const allowed = new Set(options.allowedIds);
  const cache = new Map<string, { until: number; pending: Promise<SupplierEvidence> }>();
  let remaining = maxCalls;
  async function cached(key: string, job: () => Promise<SupplierEvidence>) {
    const existing = cache.get(key);
    if (existing && existing.until > now()) return existing.pending;
    if (remaining <= 0) return empty("limited", "Cupo de consultas agotado. No se evaluó el proveedor.");
    remaining -= 1;
    const pending = job().catch(() => empty("unavailable", "Fuente no disponible; no implica rechazo del proveedor."));
    cache.set(key, { until: now() + ttlMs, pending });
    return pending;
  }

  return async (recordId: string): Promise<SupplierEvidence> => {
    if (!allowed.has(recordId) || !/^secop_ii?:[\w.-]{1,110}$/.test(recordId)) {
      return empty("unavailable", "Contrato fuera de la selección.");
    }
    return cached("contract:" + recordId, async () => {
      const row = await lookup("/co/secop/contract-record/v1", { record_id: recordId }) as Contract;
      const doc = canonicalId(row?.contract?.provider_document);
      const cut = dateOrNull(row?.as_of);
      if (row?.found !== true || row.record_id !== recordId || row.contract?.id !== recordId || !doc)
        return empty("partial", "Falta identificación inequívoca. No se cruzan nombres.", cut);
      return cached("profile:" + doc + ":" + (cut ?? "unknown"), async () => {
        const profile = await lookup("/co/secop/profile/v1", { document: doc, per_section: 1 }) as Profile;
        const asOf = dateOrNull(profile?.as_of);
        if (canonicalId(profile?.document) !== doc || typeof profile?.found !== "boolean") {
          return empty("partial", "Identidad o respuesta sin confirmar.", asOf);
        }
        if (!profile.found) return empty("no_history", "Sin coincidencias en SECOP; no es una inhabilidad.", asOf);
        const history = profile.as_contractor;
        const contracts = count(history?.contracts);
        const sanctions = count(history?.sanctions);
        const first = contracts ? dateOrNull(history?.first_contract_date) : null;
        const firstContract = first && asOf && Date.parse(first) <= Date.parse(asOf) ? first : null;
        const full = !!asOf && cut === asOf && contracts !== null && sanctions !== null && (!contracts || firstContract !== null);
        return { source: "Croma · SECOP", asOf, status: full ? "observed" : "partial", contracts, firstContract,
          sanctions: full ? sanctions : null, coverage: full ? caveat : "Datos parciales o cortes distintos. " + caveat };
      });
    });
  };
}
