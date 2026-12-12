import { riskFacts } from "./canonical";

export type FinancialEvidence = {
  asOf:string; paid?:string|null; invoiced?:string|null; initial?:string|null; additions?:string|null;
  /** Trusted period-level reconciliation, never derived from reported totals. */
  reconciledWithoutAdvance?:boolean;
};

const decimal = (value?:string|null) =>
  typeof value === "string" && /^\d{1,16}(?:\.\d{1,2})?$/.test(value) ? value : null;

export function financialSignals(cut:string, evidence?:FinancialEvidence|null):Partial<ReturnType<typeof riskFacts>> {
  if (!evidence || cut!==evidence.asOf || !Number.isFinite(Date.parse(cut))) return {};
  return riskFacts({
    paid:decimal(evidence.paid), invoiced:decimal(evidence.invoiced),
    additions:decimal(evidence.additions), initial:decimal(evidence.initial),
    current:null, authorized:null,
  }, evidence.reconciledWithoutAdvance === true);
}
