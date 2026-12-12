import { syntheticPriceComparison } from "./pricing";
import { evaluate } from "./preventive";
import type { ExtractedInvoice } from "./invoice";

import type { Activity } from "./coordination";

export type Actor = { id: string; amount: number; evidence: string; type?: "Estado" | "ONG" | "Cooperación" | "Privado"; role?: "Aportante" | "Ejecutor" | "Receptor" };
type Supplier = { id: string; verified: boolean; limit: number; late: boolean };
type Allocation = { activity?: Activity; id: string; amount: number; actor: string; provider: string; bucket: string };
export type Purchase = Allocation & { price: "ok" | "review" | "insufficient" };
type Bill = { amount: number; allocation: string; number: string; cufe: string; provider: string; verified: boolean };
type Invoice = Bill & { received: boolean; authorized: boolean };
type Event = {
  action: string; reason: string; at: string; by: string; ok: boolean; target: string;
  before?: number; after?: number;
};
export type Ledger = {
  emergency: string;
  actors: Actor[];
  buckets: { id: string; bps: number }[];
  suppliers: Supplier[];
  allocations: Allocation[];
  pending: Purchase[];
  invoices: Invoice[];
  audit: Event[];
};
export type Command = { by: string; at: string; reason: string; emergency: string } & (
  | { action: "commit"; actor: Actor }
  | { action: "supplier"; id:string }
  | { action: "transfer"; from:string; to:string; bps:number }
  | { action: "cap"; bucket: string; bps: number }
  | { action: "reserve"; purchase: Purchase }
  | { action: "resolve"; id: string }
  | { action: "cancel-review"; id: string }
  | { action: "invoice"; invoice: Bill }
  | { action: "receipt" | "authorize"; cufe: string }
);
const money = (n: number) => Number.isSafeInteger(n) && n >= 0;
function sum(rows: { amount: number }[]) {
  const value = rows.reduce((total, row) => total + row.amount, 0);
  if (!money(value)) throw new Error("Total fuera del rango de pesos exactos");
  return value;
}
const normalize = (s: string) => s.trim().toUpperCase().replace(/[\s-]+/g, "");
export const committed = (s: Ledger) => sum(s.actors.filter(a => a.evidence.trim()));
export function balances(state: Ledger) {
  const total = committed(state);
  return state.buckets.map(({ id, bps }) => {
    const allocated = sum(state.allocations.filter(row => row.bucket === id));
    const limit = Number(BigInt(total) * BigInt(bps) / 10000n);
    return { id, limit, allocated, available: Math.max(0, limit - allocated), excess: Math.max(0, allocated - limit) };
  });
}

export function demoLedger(): Ledger {
  return {
    emergency: "SIM-CHOCO",
    actors: [{ id: "alcaldia", amount: 100000000, evidence: "SIM-A" }, { id: "ong", amount: 50000000, evidence: "SIM-B" }],
    buckets: [{ id: "agua", bps: 4000 }, { id: "albergues", bps: 3500 }, { id: "salud", bps: 2500 }],
    suppliers: [
      { id: "900000001", verified: true, limit: 60000000, late: false },
      { id: "900000002", verified: true, limit: 50000000, late: false },
      { id: "900000003", verified: true, limit: 5000000, late: true },
      { id: "900000004", verified: false, limit: 5000000, late: false },
    ],
    allocations: [], invoices: [], pending: [], audit: [],
  };
}

// Session-only simulation. Failures append evidence but never mutate balances or existing records.
export function transition(s: Ledger, c: Command): Ledger {
  const target = c.action === "supplier" ? c.id : c.action === "transfer" ? c.to : c.action === "commit" ? c.actor.id : c.action === "cap" ? c.bucket :
    c.action === "reserve" ? c.purchase.id : (c.action === "resolve" || c.action === "cancel-review") ? c.id :
    c.action === "invoice" ? c.invoice.number : normalize(c.cufe).slice(-6);
  const record = (ok: boolean, reason: string, change: Partial<Ledger> = {}, before?: number, after?: number): Ledger =>
    ({ ...s, ...change, audit: [...s.audit, { ok, action: c.action, target, reason, by: c.by, at: c.at, before, after }] });
  const reject = (reason: string) => record(false, reason);
  if (!c.reason.trim() || !c.by.trim() || !Number.isFinite(Date.parse(c.at))) return reject("Faltan motivo, fecha o responsable");
  if (c.emergency !== s.emergency || !target.trim()) return reject("Emergencia o identificador inválido");
  if (c.action === "supplier") {
    if (!/^SIM-P-\d{1,4}$/.test(c.id) || s.suppliers.some(p => p.id === c.id)) return reject("Código de proveedor inválido o repetido");
    return record(true, c.reason, {suppliers:[...s.suppliers,{id:c.id, verified:true, late:true, limit:5000000}]});
  }
  if (c.action === "transfer") {
    const source = s.buckets.find(b=>b.id === c.from);
    const destination = s.buckets.find(b=>b.id === c.to);
    if (!source || !destination || source === destination || !money(c.bps) || !c.bps || source.bps < c.bps)
      return reject("La reasignación debe conservar el presupuesto");
    const buckets = s.buckets.map(b=>b === source ? {...b,bps:b.bps-c.bps} : b === destination ? {...b,bps:b.bps+c.bps} : b);
    return record(true, c.reason, {buckets}, destination.bps,destination.bps+c.bps);
  }
  if (c.action === "commit") {
    const actor = c.actor;
    if (!actor.evidence.trim() || !money(actor.amount)) return reject("Aporte inválido o sin respaldo");
    const prior = s.actors.find(a => a.id === actor.id);
    if (s.actors.some(a => a.id !== actor.id && a.evidence === actor.evidence)) return reject("Soporte de aporte repetido");
    const actors = prior ? s.actors.map(a => a === prior ? {...prior,...actor} : a) : [...s.actors, { ...actor }];
    if (!money(committed(s) - (prior?.amount ?? 0) + actor.amount)) return reject("Total fuera del rango exacto");
    return record(true, c.reason, { actors }, prior?.amount ?? 0, actor.amount);
  }
  if (c.action === "cap") {
    const prior = s.buckets.find(b => b.id === c.bucket);
    const buckets = s.buckets.map(b => b.id === c.bucket ? { ...b, bps: c.bps } : b);
    if (!prior || !money(c.bps) || buckets.reduce((v, b) => v + b.bps, 0) > 10000) return reject("Topes inválidos o superiores al 100 %");
    return record(true, c.reason, { buckets }, prior.bps, c.bps);
  }
  if (c.action === "cancel-review") {
    if (!s.pending.some(p=>p.id===c.id)) return reject("No existe una propuesta pendiente");
    return record(true, c.reason, { pending:s.pending.filter(p=>p.id!==c.id) });
  }
  const funds = balances(s);
  const availableActor = (id: string) => (s.actors.find(a => a.id === id && a.evidence.trim())?.amount ?? 0)
    - sum(s.allocations.filter(a => a.actor === id));
  if (c.action === "reserve" || c.action === "resolve") {
    const item = c.action === "resolve" ? s.pending.find(p => p.id === c.id) : c.purchase;
    if (!item) return reject("No existe una revisión pendiente");
    if (c.action === "resolve" && c.by !== "Revisor demo") return reject("Solo el revisor demo puede resolver el precio");
    if (c.action === "resolve" && item.price === "insufficient") return reject("Faltan comparables: una nota no sustituye la evidencia");
    const { id, actor, provider, amount, bucket, activity } = item;
    if (activity && (activity.actorId !== actor || activity.needId !== bucket || activity.eventId !== s.emergency ||
      !activity.executionCode || !activity.quantity || activity.quantity < 0 || !Number.isSafeInteger(activity.quantity)))
      return reject("La actividad no coincide con la solicitud");
    const prior = s.allocations.find(p => p.id === id);
    if (prior) {
      return prior.amount === amount && prior.bucket === bucket && prior.actor === actor && prior.provider === provider
        ? record(true, "Reserva ya registrada; saldo sin cambios") : reject("Identificador ocupado por otra reserva");
    }
    const fund = funds.find(f => f.id === bucket);
    const cap = s.buckets.find(b => b.id === bucket);
    const supplier = s.suppliers.find(p => p.id === provider);
    if (!fund || !cap || !money(amount) || amount === 0) return reject("Rubro o importe inválido");
    const checks = evaluate({
      committed: committed(s), allocated: fund.allocated, capBps: cap.bps, requested: amount,
      providerVerified: supplier?.verified === true, invoice: 0, invoicedBefore: 0, duplicate: false, received: false,
    });
    if (!checks.canAllocate || !supplier) return reject(checks.allocationIssues.join(". "));
    if (availableActor(actor) < amount) return reject("El actor no tiene saldo suficiente");
    if (supplier.limit - sum(s.allocations.filter(p => p.provider === provider)) < amount) {
      return reject(supplier.late ? "Supera el límite del proveedor tardío" : "Supera el límite del proveedor");
    }
    if (c.action === "reserve") {
      if (s.pending.some(p => p.id === id)) return reject("Solicitud en revisión: requiere resolución explícita");
      if (item.price !== "ok") return record(false, item.price === "review" ? "Posible sobreprecio: revisar" : "Precio sin evidencia suficiente", { pending: [...s.pending, { ...item }] });
    }
    return record(true, c.reason, { allocations: [...s.allocations, { id, actor, provider, amount, bucket, ...(activity && {activity:{...activity}}) }], pending: s.pending.filter(p => p.id !== id) }, fund.available, fund.available - amount);
  }
  if (c.action === "invoice") {
    const bill = c.invoice;
    const reservation = s.allocations.find(row => row.id === bill.allocation);
    if (!reservation || reservation.provider !== bill.provider) return reject("No coincide la reserva o el proveedor");
    const number = normalize(bill.number);
    const cufe = normalize(bill.cufe);
    if (!number || !cufe || !money(bill.amount) || bill.amount === 0 || !bill.verified) return reject("Factura inválida o sin verificación DIAN simulada");
    if (s.invoices.some(i => i.cufe === cufe || (i.provider === bill.provider && i.number === number))) return reject("Factura duplicada por CUFE o proveedor y número");
    const used = sum(s.invoices.filter(i => i.allocation === reservation.id));
    if (bill.amount > reservation.amount - used) return reject("Facturación acumulada superior a la reserva");
    return record(true, c.reason, { invoices: [...s.invoices, { ...bill, number, cufe, received: false, authorized: false }] }, used, used + bill.amount);
  }
  const invoice = s.invoices.find(f => f.cufe === normalize(c.cufe));
  if (!invoice) return reject("Primero registra la factura");
  const reservation = s.allocations.find(a => a.id === invoice.allocation);
  if (!reservation || !invoice.verified) return reject("Falta reserva o validación");
  if (invoice.authorized) return reject("Factura ya autorizada; no se repite la operación");
  if (c.action === "authorize") {
    if (!invoice.received) return reject("Falta constancia de recibido");
    if (reservation.activity && sum(s.invoices.filter(b => b.allocation === invoice.allocation)) !== reservation.amount)
      return reject("La facturación no cubre la reserva completa");
    if (availableActor(reservation.actor) < 0 || funds.find(f => f.id === reservation.bucket)?.excess) return reject("Autorización congelada por exceso de cupo");
  } else if (invoice.received) return reject("Recibido ya registrado");
  const invoices = s.invoices.map(f => f === invoice ? { ...f, received: true, authorized: c.action === "authorize" } : f);
  return record(true, c.reason, { invoices });
}

export const DEMO_CUFE = "a1".repeat(48);
export type DemoStep = "reserve" | "over" | "late" | "extra" | "reduce" | "restore" | "review" | "resolve" | "invoice" | "duplicate" | "receipt" | "authorize" | "unverified";
const context = (s: Ledger, reason: string, at = new Date().toISOString()) =>
  ({ at, emergency: s.emergency, reason, by: "Gestor demo" });

export function postInvoice(s: Ledger, invoice: ExtractedInvoice, at?: string, allocationId = "A1"): Ledger {
  const reservation = s.allocations.find(row => row.id === allocationId);
  if (!reservation || invoice.bucket !== reservation.bucket) return { ...s, audit: [...s.audit, { action: "invoice", target: invoice.number, reason: "El rubro no coincide con la reserva seleccionada", ok: false, by: "Gestor demo", at: at ?? new Date().toISOString() }] };
  // The physical demo has an explicit quantity. Editable reservations without
  // activity metadata retain the original cumulative partial-billing policy.
  if (reservation.activity) {
    const { unit, quantity } = reservation.activity;
    const units = unit === "litros" ? ["LTR"] : unit === "kits" ? ["KIT", "EA"] : unit === "caja" ? ["XBX", "BX"] : [];
    if (invoice.total !== reservation.amount || invoice.lines.some(line => !units.includes(line.unit)) ||
        invoice.lines.reduce((sum,line) => sum + line.quantity, 0) !== quantity)
      return { ...s, audit: [...s.audit, { action:"invoice", target:allocationId, reason:"Importe, unidad o cantidad distintos de la reserva", ok:false, by:"Gestor demo", at:at ?? new Date().toISOString() }] };
  }
  return transition(s, { ...context(s, "Factura registrada · DIAN simulada", at), action: "invoice",
    invoice: { allocation: allocationId, number: invoice.number, cufe: invoice.cufe, provider: invoice.provider, amount: invoice.total, verified: true } });
}
export function demoStep(s: Ledger, step: DemoStep, at?: string): Ledger {
  const meta = context(s, "Reserva registrada", at);
  const cufe = s.invoices.at(-1)?.cufe ?? DEMO_CUFE;
  switch (step) {
    case "extra": case "reduce": case "restore":
      return transition(s, { ...meta, action: "commit", reason: step === "reduce" ? "Retiro del aporte adicional" : "Aporte adicional respaldado",
        actor: { id: "ong", amount: step === "reduce" ? 50000000 : 75000000, evidence: "SIM-B" } });
    case "resolve":
      return transition(s, { ...meta, action: "resolve", id: "REV", by: "Revisor demo", reason: "Precio justificado y aprobado en simulación" });
    case "invoice": case "duplicate": {
      const existing = step === "duplicate" ? s.invoices.at(-1) : undefined;
      if (step === "duplicate" && !existing) {
        return { ...s, audit: [...s.audit, { ...meta, action: "duplicate", target: "A1", ok: false, reason: "Primero registra una factura para comprobar el duplicado" }] };
      }
      return transition(s, { ...meta, action: "invoice", reason: "Factura registrada · DIAN simulada",
        invoice: { allocation: "A1", amount: 48000000, provider: "900000001", verified: true,
          cufe: existing?.cufe ?? DEMO_CUFE, number: existing?.number ?? "SIM-001" } });
    }
    case "receipt": case "authorize":
      return transition(s, { ...meta, action: step, cufe, reason: step === "receipt" ? "Recibido vinculado a factura" : "Autorización simulada, sin giro" });
    default: {
      const defaults: Purchase = { id: "A1", actor: "alcaldia", provider: "900000001", bucket: "agua", amount: 48000000, price: "ok" };
      const review = step === "review" ? syntheticPriceComparison().status : "insufficient";
      const changes: Record<typeof step, Partial<Purchase>> = {
        reserve: {}, over: { id: "A2", amount: 15000000, actor: "ong", provider: "900000002" },
        late: { id: "LATE", amount: 6000000, provider: "900000003", bucket: "salud" },
        unverified: { id: "NEW", amount: 1000000, provider: "900000004", bucket: "salud" },
        review: { id: "REV", amount: 1400000, provider: "900000002", bucket: "agua", price: review === "within" ? "ok" : review },
      };
      return transition(s, { ...meta, action: "reserve", purchase: { ...defaults, ...changes[step] } });
    }
  }
}
