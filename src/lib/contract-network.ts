import type { ContractFinance } from "./contract-finance";
import type { FinancialCapture } from "./public-financial-capture";
export type NetworkNode={id:string;kind:"entity"|"provider"|"contract";label:string;amount?:string|null;date?:string|null;finance?:ContractFinance|null;financeCheck?:FinancialCapture|null;partyStatus?:"documented"|"unresolved"};
export type NetworkEdge={from:string;to:string;kind:"contracts"|"awarded"|"profile";evidence:string;supportUrl?:string};
export type ContractNetwork={root:string;source:string;asOf:string;nodes:NetworkNode[];edges:NetworkEdge[];coverage:string;subcontracts:"not_observed";truncated?:boolean;neighborCount?:number|null};
export function makeNetwork(root:string, source:string, asOf:string, nodes:NetworkNode[], edges:NetworkEdge[], coverage:string):ContractNetwork|null {
  const unique=new Map<string,NetworkNode>();
  for (const node of nodes) {
    const current=unique.get(node.id);
    // Identical paths may reach a node twice. Contradictory versions cannot
    // quietly overwrite amounts or identities by changing traversal order.
    if (current && JSON.stringify(current)!==JSON.stringify(node)) return null;
    if (!current) unique.set(node.id,node);
  }
  if(!unique.has(root)||unique.size>80)return null;
  const seen=new Set<string>();
  const links=edges.filter(e=>{const key=JSON.stringify([e.from,e.to,e.kind]);if(e.from===e.to||!unique.has(e.from)||!unique.has(e.to)||!e.evidence||seen.has(key))return false;seen.add(key);return true;});
  if(links.length>160)return null;
  return {root,source,asOf,nodes:[...unique.values()],edges:links,coverage,subcontracts:"not_observed"};
}
