import { rows } from "./clickhouse";
import { dataSource } from "./observatory";
import { publicCapture, capturedInvestigation } from "./public-investigation-capture";
import { makeNetwork, type NetworkNode, type NetworkEdge } from "./contract-network";
import { publicId } from "./explorer";
import { summarizeContractFinance } from "./contract-finance";
import { publicFinancialCapture } from "./public-financial-capture";
import { graphSeedSql, graphNeighborsSql } from "./contract-network-query";

type Report = Parameters<typeof summarizeContractFinance>[1];
type Access = ReadonlyMap<string,string>;

function attachLinks(network: ReturnType<typeof countGraph>, links?:Access) {
  if (!network || !links) return network;
  return {...network,edges:network.edges.map(edge=>{
    // A link belongs to the supported contract, never a shared actor.
    const contract=edge.kind==="contracts"?edge.to:edge.from;
    const supportUrl = links.get(contract);
    return supportUrl && edge.kind!=="profile" ? {...edge,supportUrl} : edge;
  })};
}

function financeFacts(id:string, report: Report) {
  return {
    finance:summarizeContractFinance(id, report),
    // The source check and the Croma amounts have distinct timestamps; do
    // not treat the check, even when empty, as financial reconciliation.
    financeCheck:publicFinancialCapture(id),
  };
}

function countGraph(network: ReturnType<typeof makeNetwork>, truncated:boolean,totalKnown=true) {
  return network && {...network,truncated,neighborCount:truncated||!totalKnown?null:network.nodes.filter(n=>n.kind==="contract").length-1};
}

function captureNetwork(root:string, rootReport:Report) {
  const current=publicCapture.records.find(r=>r.id===root);
  if(!current || process.env.VIGIA_DATA_CUT)return null;
  const connected=publicCapture.records.filter(r=>r.entityKey===current.entityKey || (current.providerKey!==null&&r.providerKey===current.providerKey));
  const nodes:NetworkNode[]=[],edges:NetworkEdge[]=[];
  for(const r of connected){
    const providerId=r.providerKey?"provider:"+r.providerKey:"unresolved:"+r.id;
    const report=r.id===root&&rootReport ? rootReport : capturedInvestigation(r.id,publicCapture.asOf);
    nodes.push({id:"entity:"+r.entityKey,kind:"entity",label:r.entity,partyStatus:"documented"},
      {id:providerId,kind:"provider",label:r.provider+(r.providerKey?"":" (identidad no resuelta)"),partyStatus:r.providerKey?"documented":"unresolved"},
      {id:r.id,kind:"contract",label:r.id.split(":")[1],amount:r.contracted,date:r.signDate,...financeFacts(r.id,report)});
    edges.push({from:"entity:"+r.entityKey,to:r.id,kind:"contracts",evidence:"SECOP contract-record · "+r.id},
      {from:r.id,to:providerId,kind:"awarded",evidence:"SECOP contract-record · "+r.id});
    for(const id of r.related){
      if(!r.providerKey||!publicId(id)||connected.some(c=>c.id===id))continue;
      nodes.push({id,kind:"contract",label:id.split(":")[1]});
      edges.push({from:id,to:providerId,kind:"profile",evidence:"SECOP profile · otros contratos del proveedor del expediente "+r.id});
    }
  }
  return countGraph(makeNetwork(root,"Croma · SECOP · captura histórica",publicCapture.asOf,nodes,edges,
    "Muestra de expedientes y hasta cinco contratos destacados por perfil. No representa toda la contratación ni acredita vínculos entre proveedores."),false);
}

type Fact={id:string;entity_key:string|null;provider_key:string|null;amount:string|null;date:string|null;cut:string;batch:string};

// Reuse the dossier's financial evidence. ClickHouse's topology batch and
// the source snapshot are both shown: sharing a date doesn't prove a join.
export async function contractNetwork(root:string, report?:Report|Promise<Report>, links?:Access) {
  if(!publicId(root)||!root.startsWith("secop_"))return null;
  const mode=dataSource();
  if(mode==="croma-public")return attachLinks(captureNetwork(root,await report),links);
  if(mode!=="clickhouse-direct"||process.env.VIGIA_INVESTIGATIONS!=="1")return null;
  const [platform,record]=root.split(":");
  const [seed]=await rows<Fact>(graphSeedSql,{platform,record});
  if(!seed||(!seed.entity_key&&!seed.provider_key)||!seed.batch)return null;
  const neighbors=await rows<Fact>(graphNeighborsSql,
    {cut:seed.cut,batch:seed.batch,entity:seed.entity_key??"",provider:seed.provider_key??"",platform,record});
  const rootReport = await report;
  const nodes:NetworkNode[]=[],edges:NetworkEdge[]=[];
  const entities=new Map<string,string>(),providers=new Map<string,string>();
  for(const r of [seed,...neighbors.slice(0,24)]){
    if(!publicId(r.id)||r.cut!==seed.cut||r.batch!==seed.batch)continue;
    nodes.push({id:r.id,kind:"contract",label:r.id.split(":")[1],
      amount:r.id===root&&rootReport ? undefined : r.amount,date:r.date,
      ...(r.id===root&&rootReport ? {finance:summarizeContractFinance(root,rootReport)} : {})});
    if(r.entity_key){if(!entities.has(r.entity_key))entities.set(r.entity_key,"E"+(entities.size+1));const id=entities.get(r.entity_key)!;
      nodes.push({id,kind:"entity",label:"Entidad "+id.slice(1),partyStatus:"documented"});
      edges.push({from:id,to:r.id,kind:"contracts",evidence:"SECOP · hecho canónico "+r.id});}
    if(r.provider_key){if(!providers.has(r.provider_key))providers.set(r.provider_key,"P"+(providers.size+1));const id=providers.get(r.provider_key)!;
      nodes.push({id,kind:"provider",label:"Proveedor "+id.slice(1),partyStatus:"documented"});
      edges.push({from:r.id,to:id,kind:"awarded",evidence:"SECOP · hecho canónico "+r.id});}
  }
  return attachLinks(countGraph(makeNetwork(root,"ClickHouse · hechos SECOP",seed.cut,nodes,edges,
    "Hasta 24 vecinos por entidad o proveedor del mismo lote. Los importes financieros indican su propio corte. La red no acredita subcontratación."),neighbors.length>24),links);
}
