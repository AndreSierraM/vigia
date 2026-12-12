import codes2018 from "./divipola-2018.json";
import codes2025 from "./divipola-2025.json";
import { key } from "./territory";

export type Crosswalk = { from2018: string; to2025: string | null; source: string; boundaryVerified: boolean };
const current = new Map(codes2025.map(([code, name]) => [code, name] as const));

/** Inventory of possible code matches, not a legal equivalence of boundaries. */
export const codeCorrespondence: Crosswalk[] = codes2018.map(([code, name]) => ({
  from2018: code, to2025: current.has(code) && key(current.get(code)) === key(name) ? code : null,
  source: "DANE Serv_DeptosMpiosANM_2018/1 y Serv_DIVIPOLA_MGN_2025/317", boundaryVerified: false,
}));

/** A matching name alone is never a boundary crosswalk. Return null if not verified one-to-one. */
export function to2025(from2018: string, links: Crosswalk[] = codeCorrespondence) {
  const matches = links.filter(row => row.from2018 === from2018);
  const row = matches[0];
  if (matches.length !== 1 || !row.boundaryVerified || !row.source.trim() ||
      !codes2018.some(([code]) => code === from2018) || !row.to2025 || !current.has(row.to2025) || !/^\d{5}$/.test(row.to2025) ||
      links.filter(candidate => candidate.to2025 === row.to2025).length !== 1) return null;
  return row.to2025;
}

export function resolveMunicipality(input: { code?: string | null; departmentCode?: string | null; city?: string | null },
    catalog: ReadonlyMap<string, string> = current): string | null {
  const { code, departmentCode, city } = input;
  if (departmentCode && !/^\d{2}$/.test(departmentCode)) return null;
  if (city?.includes("/")) return null;
  if (code) {
    if (!/^\d{5}$/.test(code) || !catalog.has(code) || (departmentCode && !code.startsWith(departmentCode))) return null;
    if (city && key(catalog.get(code)) !== key(city)) return null;
    return code;
  }
  if (!departmentCode || !city) return null;
  const candidates = [...catalog].filter(([id, name]) => id.startsWith(departmentCode) && key(name) === key(city));
  return candidates.length === 1 ? candidates[0][0] : null;
}

export function recordKey(platform: "secop_i" | "secop_ii", id: string) {
  if (!id.trim()) throw Error("Falta el identificador de origen.");
  return platform + ":" + id.trim();
}

/** Private identity resolution only; do not expose to public API. Never guess an unmarked DV. */
export function corporateNit(input: string, partyType: "legal" | "natural" | "unknown") {
  if (partyType !== "legal") return null;
  const match = /^(\d{9})(?:-(\d))?$/.exec(input.replace(/[.\s]/g, ""));
  if (!match || /^0+$/.test(match[1])) return null;
  const weights = [41, 37, 29, 23, 19, 17, 13, 7, 3];
  const remainder = [...match[1]].reduce((n, digit, i) => n + Number(digit) * weights[i], 0) % 11;
  const dv = String(remainder < 2 ? remainder : 11 - remainder);
  if (match[2] && match[2] !== dv) return null;
  return { base: match[1], dv, supplied: Boolean(match[2]) };
}

export type ContractAmounts = Record<"initial" | "additions" | "current" | "invoiced" | "paid" | "authorized", string | null>;
export function cents(value: string | null): bigint | null {
  if (value === null) return null;
  const match = /^(-?)(\d{1,16})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw Error("Monto incompatible con Decimal(18,2).");
  return (match[1] ? -1n : 1n) * BigInt(match[2] + (match[3] ?? "").padEnd(2, "0"));
}
export function riskFacts(a: ContractAmounts, reconciledPeriodWithoutAdvance = false) {
  const initial = cents(a.initial), additions = cents(a.additions), invoiced = cents(a.invoiced), paid = cents(a.paid);
  const bps = initial !== null && initial > 0n && additions !== null && additions >= 0n ? (additions * 10000n) / initial : null;
  return {
    amendmentBps: bps !== null && bps <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(bps) : null,
    overpaid: reconciledPeriodWithoutAdvance === true && paid !== null && paid >= 0n &&
      invoiced !== null && invoiced >= 0n ? paid > invoiced : null,
  };
}

/** Seat never substitutes for execution. An allocation must have a documented amount. */
export function allocateExecution(totalCop: string | null, allocations: { code: string; amountCop: string; evidence: string }[]) {
  const total = cents(totalCop);
  const byCode = new Map<string, bigint>();
  let assigned = 0n;
  if (total === null) return { byCode, unassigned: null };
  for (const row of allocations) {
    const amount = cents(row.amountCop);
    if (!resolveMunicipality(row) || !row.evidence.trim() || amount === null || amount < 0n || byCode.has(row.code))
      throw Error("Distribución sin soporte, duplicada o no válida.");
    assigned += amount;
    if (assigned > total) throw Error("Distribución superior al monto del contrato.");
    byCode.set(row.code, amount);
  }
  return { byCode, unassigned: total - assigned };
}
