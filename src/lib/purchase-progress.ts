/** Session purchase references and progress, independent from the UI. */
type State = {
  allocations: readonly {id: string; amount: number}[];
  pending: readonly {id: string}[];
  invoices: readonly {allocation: string; amount: number; received: boolean; authorized: boolean}[];
  audit: readonly {target: string}[];
};

export function nextPurchaseSerial(state: State) {
  let highest = 0;
  for (const id of [...state.allocations.map(a=>a.id), ...state.pending.map(p=>p.id), ...state.audit.map(a=>a.target)]) {
    const match = /^COMPRA-(\d+)$/.exec(id);
    const n = match ? Number(match[1]) : 0;
    if (Number.isSafeInteger(n) && n > highest) highest = n;
  }
  if (highest >= Number.MAX_SAFE_INTEGER) throw Error("Se agotaron las referencias de compra.");
  return highest + 1;
}

export function purchaseProgress(state: State, id: string) {
  const allocation = state.allocations.find(a=>a.id===id);
  const bills = state.invoices.filter(i=>i.allocation===id);
  const reserved = allocation?.amount ?? 0;
  const invoiced = bills.reduce((n,b)=>n+b.amount,0);
  const received = bills.reduce((n,b)=>n+(b.received?b.amount:0),0);
  const authorized = bills.reduce((n,b)=>n+(b.authorized?b.amount:0),0);
  const status = !allocation ? state.pending.some(p=>p.id===id)?"Precio en revisión":"Sin reserva" :
    authorized === reserved && reserved > 0 ? "Autorizada en simulación" :
    invoiced < reserved ? invoiced > 0 ? "Facturación parcial" : "Sin factura" :
    received < reserved ? "Falta recibido" : authorized > 0 ? "Autorización parcial" : "Recibido registrado";
  return {reserved,invoiced,received,authorized,status};
}
