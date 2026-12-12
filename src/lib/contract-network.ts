export type NetworkNode={id:string;kind:"entity"|"provider"|"contract";label:string;amount?:string|null;date?:string|null};
export type NetworkEdge={from:string;to:string;kind:"contracts"|"awarded"|"profile";evidence:string};
export type ContractNetwork={root:string;source:string;asOf:string;nodes:NetworkNode[];edges:NetworkEdge[];coverage:string;subcontracts:"not_observed"};
export function makeNetwork(root:string, source:string, asOf:string, nodes:NetworkNode[], edges:NetworkEdge[], coverage:string):ContractNetwork|null {
  const unique=new Map(nodes.map(n=>[n.id,n]));
  if(!unique.has(root)||unique.size>80)return null;
  const seen=new Set<string>();
  const links=edges.filter(e=>{const key=JSON.stringify([e.from,e.to,e.kind]);if(e.from===e.to||!unique.has(e.from)||!unique.has(e.to)||!e.evidence||seen.has(key))return false;seen.add(key);return true;});
  if(links.length>160)return null;
  return {root,source,asOf,nodes:[...unique.values()],edges:links,coverage,subcontracts:"not_observed"};
}
