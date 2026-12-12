import { rows } from "./clickhouse";
import { dataSource } from "./observatory";
import { publicCapture } from "./public-investigation-capture";
import { makeNetwork, type NetworkNode, type NetworkEdge } from "./contract-network";
import { publicId } from "./explorer";

function captureNetwork(root:string) {
  const current=publicCapture.records.find(r=>r.id===root);
  if(!current || process.env.VIGIA_DATA_CUT)return null;
  const connected=publicCapture.records.filter(r=>r.entityKey===current.entityKey || (current.providerKey!==null&&r.providerKey===current.providerKey));
  const nodes:NetworkNode[]=[],edges:NetworkEdge[]=[];
  for(const r of connected){
    const providerId=r.providerKey?"provider:"+r.providerKey:"unresolved:"+r.id;
    nodes.push({id:"entity:"+r.entityKey,kind:"entity",label:r.entity},{id:providerId,kind:"provider",label:r.provider+(r.providerKey?"":" (identidad no resuelta)")},
      {id:r.id,kind:"contract",label:r.id.split(":")[1],amount:r.contracted,date:r.signDate});
    edges.push({from:"entity:"+r.entityKey,to:r.id,kind:"contracts",evidence:"SECOP contract-record · "+r.id},
      {from:r.id,to:providerId,kind:"awarded",evidence:"SECOP contract-record · "+r.id});
    for(const id of r.related){
      if(!publicId(id)||connected.some(c=>c.id===id))continue;
      nodes.push({id,kind:"contract",label:id.split(":")[1]});
      edges.push({from:id,to:providerId,kind:"profile",evidence:"SECOP profile · otros contratos del proveedor del expediente "+r.id});
    }
  }
  return makeNetwork(root,"Croma · SECOP · captura histórica",publicCapture.asOf,nodes,edges,
    "Muestra de expedientes y hasta cinco contratos destacados por perfil. No representa toda la contratación ni acredita vínculos entre proveedores.");
}
type Fact={id:string;entity_key:string|null;provider_key:string|null;amount:string|null;date:string|null;cut:string};
export async function contractNetwork(root:string) {
  if(!publicId(root)||!root.startsWith("secop_"))return null;
  const mode=dataSource();
  if(mode==="croma-public")return captureNetwork(root);
  if(mode!=="clickhouse-direct"||process.env.VIGIA_INVESTIGATIONS!=="1")return null;
  const [platform,record]=root.split(":");
  const columns="concat(platform,':',record_id) AS id,entity_key,provider_key,toString(reported_cop) AS amount,toString(sign_date) AS date,toString(as_of) AS cut";
  const [seed]=await rows<Fact>(`SELECT ${columns} FROM v1_facts FINAL WHERE source='croma-secop' AND kind='contract' AND platform={platform:String} AND record_id={record:String} ORDER BY as_of DESC LIMIT 1 SETTINGS max_execution_time=3,max_rows_to_read=2000000`,{platform,record});
  if(!seed||(!seed.entity_key&&!seed.provider_key))return null;
  const neighbors=await rows<Fact>(`SELECT ${columns} FROM v1_facts FINAL WHERE source='croma-secop' AND kind='contract' AND as_of={cut:Date}
    AND (({entity:String}!='' AND entity_key={entity:String}) OR ({provider:String}!='' AND provider_key={provider:String}))
    AND NOT (platform={platform:String} AND record_id={record:String})
    ORDER BY sign_date DESC,platform,record_id LIMIT 24 SETTINGS max_execution_time=3,max_rows_to_read=2000000`,
    {cut:seed.cut,entity:seed.entity_key??"",provider:seed.provider_key??"",platform,record});
  const nodes:NetworkNode[]=[],edges:NetworkEdge[]=[];
  const entities=new Map<string,string>(),providers=new Map<string,string>();
  for(const r of [seed,...neighbors]){
    if(!publicId(r.id)||r.cut!==seed.cut)continue;
    nodes.push({id:r.id,kind:"contract",label:r.id.split(":")[1],amount:r.amount,date:r.date});
    if(r.entity_key){if(!entities.has(r.entity_key))entities.set(r.entity_key,"E"+(entities.size+1));const id=entities.get(r.entity_key)!;
      nodes.push({id,kind:"entity",label:"Entidad "+id.slice(1)});edges.push({from:id,to:r.id,kind:"contracts",evidence:"SECOP · hecho canónico "+r.id});}
    if(r.provider_key){if(!providers.has(r.provider_key))providers.set(r.provider_key,"P"+(providers.size+1));const id=providers.get(r.provider_key)!;
      nodes.push({id,kind:"provider",label:"Proveedor "+id.slice(1)});edges.push({from:r.id,to:id,kind:"awarded",evidence:"SECOP · hecho canónico "+r.id});}
  }
  return makeNetwork(root,"ClickHouse · hechos SECOP",seed.cut,nodes,edges,
    "Hasta 24 vecinos por entidad o proveedor del mismo corte; identidades minimizadas. No es el universo completo ni evidencia de subcontratación.");
}
