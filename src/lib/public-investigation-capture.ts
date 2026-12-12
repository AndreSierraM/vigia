import snapshot from "./public-investigation-capture.json";
import type { InvestigationEvidence } from "./investigations";

export function capturedInvestigation(id:string, asOf?:string): InvestigationEvidence|null {
  const row=snapshot.records.find(r=>r.id===id);
  if (!row || (asOf && asOf!==snapshot.asOf)) return null;
  return {source:"Croma · SECOP",asOf:snapshot.asOf,status:"partial",contracted:row.contracted,
    invoiced:row.invoiced,paid:row.paid,additions:row.additions,processDate:null,awardDate:null,amendmentDate:null,
    supplier:{source:"Croma · SECOP",asOf:snapshot.asOf,status:"snapshot",contracts:row.contracts,
      firstContract:row.firstContract,sanctions:row.sanctions,
      coverage:"Captura verificada del perfil SECOP. No es consulta en vivo ni certificado de antecedentes."}};
}
export const publicCapture=snapshot;
