import snapshot from "./public-investigation-capture.json";
import type { InvestigationEvidence } from "./investigations";

export function capturedInvestigation(id:string, asOf?:string): InvestigationEvidence|null {
  const row=snapshot.records.find(r=>r.id===id);
  if (!row || (asOf && asOf!==snapshot.asOf)) return null;
  return {source:"Croma · SECOP",asOf:snapshot.asOf,status:"partial",contracted:row.contracted,
    invoiced:row.invoiced,paid:row.paid,additions:row.additions,processDate:null,awardDate:null,amendmentDate:null,
    supplier:{source:"Croma · SECOP",asOf:snapshot.asOf,status:row.providerKey&&row.contracts!==null&&row.sanctions!==null?"snapshot":"partial",contracts:row.contracts,
      firstContract:row.firstContract,sanctions:row.sanctions,
      coverage:row.providerKey&&row.contracts!==null&&row.sanctions!==null?"Captura verificada del perfil SECOP. No es consulta en vivo ni certificado de antecedentes.":"El expediente publica un proveedor, pero su perfil no se pudo identificar o verificar. No se une a otros por nombre."}};
}
export const publicCapture=snapshot;
