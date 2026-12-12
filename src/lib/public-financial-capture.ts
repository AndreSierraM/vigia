import snapshot from "./public-financial-capture.json";

export {financialSourceUrls} from "./financial-source-urls";

// A reported payment date is not a bank voucher. No inferred taxes, advances or amounts.
export type FinancialObservation = {
  ref: string;
  invoiceStatus: string | null;
  planStatus: string | null;
  confirmed: boolean | null;
  invoiceDate: string | null;
  reportedPaymentDate: string | null;
  invoiceTotal: string | null;
  invoiceNet: string | null;
  planInvoiceTotal: string | null;
  amountDue: string | null;
  planAmountDue: string | null;
  bankVerified: false;
};

export type FinancialCapture = {
  scope: "pilot" | "control";
  contractId: string;
  platform: "secop_ii";
  asOf: string;
  version: string;
  source: "SECOP II · Datos Abiertos";
  status: "no-breakdown" | "reported" | "review";
  invoiceRows: number;
  planRows: number;
  observations: FinancialObservation[];
};

const batch = {
  asOf: snapshot.asOf,
  version: snapshot.version,
  platform: "secop_ii",
  source: "SECOP II · Datos Abiertos",
} as const;

// Look up only the checked pilot IDs, never an external control. Unknown IDs were not inspected.
export function publicFinancialCapture(contractId: string): FinancialCapture | null {
  const rows = snapshot.pilot.filter(r=>r.contractId === contractId);
  if (!rows.length) return null;
  const {invoiceRows, planRows} = rows[0];
  return {...batch, contractId, scope:"pilot", invoiceRows, planRows,
    status:rows.length === 1 && invoiceRows === 0 && planRows === 0 ? "no-breakdown" : "review",
    observations:[]};
}

// Each control is a single preselected reference in two sources, never a contract total.
export const financialControls: FinancialCapture[] = snapshot.controls.map(row=>{
  const {contractId, invoiceRows, planRows, ref, invoiceStatus, planStatus, confirmed,
    invoiceDate, reportedPaymentDate, invoiceTotal, invoiceNet, planInvoiceTotal, amountDue, planAmountDue} = row;
  const matched = invoiceRows===1 && planRows===1 && invoiceTotal===planInvoiceTotal && amountDue===planAmountDue
    && invoiceStatus===planStatus && snapshot.controls.filter(c=>c.ref===ref).length===1;
  return {...batch, contractId, scope:"control", invoiceRows, planRows,
    status:matched ? "reported" : "review",
    observations:matched ? [{ref, invoiceStatus, planStatus, confirmed, invoiceDate, reportedPaymentDate,
      invoiceTotal, invoiceNet, planInvoiceTotal, amountDue, planAmountDue, bankVerified:false}] : []};
});
