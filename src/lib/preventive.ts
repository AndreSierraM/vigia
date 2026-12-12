export type ReviewInput = {
  committed: number;
  allocated: number;
  capBps: number;
  requested: number;
  providerVerified: boolean;
  invoice: number;
  invoicedBefore: number;
  duplicate: boolean;
  received: boolean;
};

export function evaluate(input: ReviewInput) {
  const { committed, allocated, capBps, requested, providerVerified, invoice, invoicedBefore, duplicate, received } = input;
  const amounts = [committed, allocated, requested, invoice, invoicedBefore];
  if (amounts.some((v) => !Number.isSafeInteger(v) || v < 0) ||
      !Number.isInteger(capBps) || capBps < 0 || capBps > 10000) {
    throw new Error("Importes o porcentaje inválidos");
  }
  const limit = Number(BigInt(committed) * BigInt(capBps) / 10000n);
  const available = Math.max(0, limit - allocated);
  const excess = Math.max(0, allocated - limit);
  const allocationIssues: string[] = [];
  if (excess > 0) allocationIssues.push("Rubro congelado por reducción del cupo");
  if (!providerVerified) allocationIssues.push("Proveedor pendiente de validación");
  if (requested <= 0) allocationIssues.push("La solicitud debe ser positiva");
  if (requested > available) allocationIssues.push("La solicitud supera el cupo disponible");
  const invoiceIssues: string[] = [];
  if (duplicate) invoiceIssues.push("Factura duplicada");
  if (invoice <= 0 || invoicedBefore > requested || invoice > requested - invoicedBefore) {
    invoiceIssues.push("La factura no cuadra con la asignación");
  }
  if (!received) invoiceIssues.push("Falta constancia de recibido");
  return { limit, available, excess, allocationIssues, invoiceIssues,
    canAllocate: allocationIssues.length === 0,
    canAuthorize: allocationIssues.length === 0 && invoiceIssues.length === 0 };
}
