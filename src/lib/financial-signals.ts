/** Parse only exact COP amounts; unknown remains unknown. Never infer an initial value. */
function exact(value?: string|null) {
  if (typeof value!=="string") return null;
  const m=/^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(value);
  return m ? BigInt(m[1]+(m[2]??"").padEnd(2,"0")) : null;
}
export type FinancialEvidence={asOf:string;paid?:string|null;invoiced?:string|null;initial?:string|null;additions?:string|null;reconciledWithoutAdvance?:boolean};
export function financialSignals(cut:string,evidence?:FinancialEvidence|null) {
  if (!evidence || cut!==evidence.asOf || !Number.isFinite(Date.parse(cut))) return {};
  const paid=exact(evidence.paid),invoiced=exact(evidence.invoiced),initial=exact(evidence.initial),added=exact(evidence.additions);
  const bps=initial!==null&&initial>0n&&added!==null ? added*10000n/initial : null;
  // Reported totals are not documentary reconciliation, even when both are zero.
  const overpaid=evidence.reconciledWithoutAdvance===true&&paid!==null&&invoiced!==null ? paid>invoiced : null;
  return {overpaid,amendmentBps:bps!==null&&bps<=BigInt(Number.MAX_SAFE_INTEGER)?Number(bps):null};
}
