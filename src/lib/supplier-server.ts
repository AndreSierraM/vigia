// Private Node job only. Neither the public passport nor client components import this module.
import { timingSafeEqual } from "node:crypto";
import { croma, CromaError } from "./croma";
import { createSupplierResolver, supplierEvidence, type SupplierEvidence, type SupplierLookup } from "./supplier";

const validId = (id: string) => /^secop_ii:CO1\.PCCNTR\.\d{1,15}$/.test(id);
const maxSelection = 10;

function authorized(token: string, expected: string, apiKey: string) {
  if (!/^[A-Za-z0-9._~-]{32,256}$/.test(expected) || expected === apiKey) return false;
  const supplied = Buffer.from(token);
  const expectedBytes = Buffer.from(expected);
  return supplied.length === expectedBytes.length && timingSafeEqual(supplied, expectedBytes);
}

export function authorizeSupplierJob(ids: readonly string[], token: string, apiKey: string) {
  if (!apiKey || !ids.length || ids.length > maxSelection || !ids.every(validId)) throw Error("Selección inválida.");
  if (!authorized(token, process.env.VIGIA_PROFILE_TOKEN ?? "", apiKey)) {
    throw new Error("Consulta privada no autorizada.");
  }
  const allowed = new Set(process.env.VIGIA_PROFILE_ALLOWLIST?.split(",").map(id => id.trim()));
  if (!ids.every(id => allowed.has(id))) throw new Error("La selección no está autorizada.");
  const budget = process.env.VIGIA_PROFILE_MAX_CALLS ?? "";
  if (!/^(?:[2-9]|1\d|20)$/.test(budget)) throw new Error("Define un límite de 2 a 20 consultas por ejecución.");
  return Number(budget);
}

type Options = {
  recordIds: readonly string[];
  // No network by default, even on a machine configured for ingestion.
  live?: boolean;
  token?: string;
};

export async function supplierBatch(options: Options, lookup: SupplierLookup = croma) {
  const ids = [...new Set(options.recordIds)];
  if (!ids.length || ids.length > maxSelection || !ids.every(validId)) {
    throw new Error("Selecciona entre uno y diez contratos SECOP II, sin documentos personales.");
  }
  const results: { recordId: string; supplier: SupplierEvidence }[] = [];
  const apiKey = process.env.CROMA_API_KEY?.trim();
  if (!options.live || !apiKey) {
    for (const recordId of ids) results.push({ recordId, supplier: await supplierEvidence(recordId) });
    return { mode: "offline", calls: 0, results };
  }
  const budget = authorizeSupplierJob(ids, options.token ?? "", apiKey);
  let calls = 0;
  let halted = false;
  const resolve = createSupplierResolver({
    allowedIds: ids, maxCalls: Number(budget),
    lookup: async (path, body) => {
      // Sequential requests: stop immediately on denied credentials or throttling. Never retry.
      if (halted) throw new Error("Lote detenido.");
      calls++;
      try { return await lookup(path, body); }
      catch (error) {
        halted = error instanceof CromaError && [401, 402, 403, 429].includes(error.status);
        throw error;
      }
    },
  });
  for (const recordId of ids) results.push({ recordId, supplier: await resolve(recordId) });
  return { mode: "private", calls, results };
}
