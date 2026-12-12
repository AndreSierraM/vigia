import assert from "node:assert/strict";
import { test } from "node:test";
import { GET as passport } from "../src/app/api/v1/passport/route";
import { GET as stats } from "../src/app/api/v1/stats/route";
import { makeNetwork, type ContractNetwork, type NetworkNode, type NetworkEdge } from "../src/lib/contract-network";
import { contractNetwork } from "../src/lib/contract-network-server";
import { publicCapture } from "../src/lib/public-investigation-capture";
import { financialControls } from "../src/lib/public-financial-capture";
import { cents } from "../src/lib/canonical";
import fixture from "./fixtures/privacy-stats.json";

const secret=/000000099|PRIVATE_FIXTURE|example\.invalid|(?:d1ce){16}|CANARY|provider_document|000000123456789/i;
const req=(id="")=>new Request("http://localhost/"+(id?"?id="+id:""),{
  headers:{authorization:"Bearer AUTH_CANARY",cookie:"DOC_CANARY"}
});
const verified="https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.1234";

test("Cinco raíces SECOP: paridad lista/expediente/JSON/red, sin mezclar cortes, roles o perfiles",async t=>{
  const env={...process.env};
  delete process.env.CLICKHOUSE_URL;
  delete process.env.VIGIA_DATA_CUT;
  t.after(()=>{process.env=env;});
  const {records,asOf}=publicCapture;
  const ids=records.map(r=>r.id);
  const largest=records.map((r,i)=>({...fixture.largest[0],id:r.id,entity:r.entity,value:Number(r.contracted),
    sign_date:r.signDate,provider:"PERSON_CANARY",object:"Agua CUFE "+"d1ce".repeat(24),account:"000000123456789",
    url:i===1?verified+"&token=AUTH_CANARY":"https://example.invalid/DOC_CANARY"}));
  const calls=t.mock.method(globalThis,"fetch",async (url:URL,init?:RequestInit)=>{
    const upstream=new Request(url,init);
    assert.equal(upstream.url,"https://clickhouse.usecroma.com/api/stats");
    assert.equal(upstream.headers.has("cookie")||upstream.headers.has("authorization"),false);
    return Response.json({...fixture,largest,summary:{...fixture.summary,contracts:5,amount:50826141666.33}});
  });
  const list=await (await stats(req())).json();
  assert.doesNotMatch(JSON.stringify(list),secret);
  const contracts=new Map<string,bigint>(), profiles=new Set<string>();
  for (const [i,id] of ids.entries()){
    const res=await passport(req(id));
    assert.equal(res.status,200);
    assert.equal(res.headers.get("Cache-Control"),"private, no-store");
    const data=await res.json();
    const serialized=JSON.stringify(data);
    assert.doesNotMatch(serialized,secret);
    for(const control of financialControls) assert.ok(!serialized.includes(control.contractId));
    assert.deepEqual(data.record,list.largest[i]);
    const net:ContractNetwork=data.network;
    assert.equal(net.root,id);
    assert.equal(net.asOf,asOf);
    assert.equal(net.subcontracts,"not_observed");
    const root=net.nodes.find(n=>n.id===id);
    assert.equal(root?.finance?.cut.asOf,data.investigation.asOf);
    assert.equal(root?.finance?.reported.contracted,data.investigation.contracted);
    assert.equal(Number(root?.finance?.reported.contracted),data.record.value);
    assert.equal(data.risk.signals.find((s:{id:string})=>s.id==="overpaid").value,null);
    for(const edge of net.edges){
      const ref=edge.kind==="contracts"?edge.to:edge.from;
      if(ref===ids[1]) assert.equal(edge.supportUrl,verified+"&isFromPublicArea=True");
      else assert.equal(edge.supportUrl,undefined);
    }
    for(const node of net.nodes.filter(n=>n.kind==="contract")){
      const contract=records.find(r=>r.id===node.id);
      if(!contract){
        assert.ok(!node.amount&&!node.finance&&!node.financeCheck);
        profiles.add(node.id);continue;
      }
      const f=node.finance;
      assert.ok(f);
      assert.equal(f.cut.contractId,node.id);assert.equal(f.cut.asOf,asOf);
      assert.deepEqual(f.reported,{contracted:contract.contracted,invoiced:"0.00",paid:"0.00"});
      assert.equal(f.status,"reported");assert.equal(f.invoiceBalance,null);
      assert.equal(f.movements?.length??0,0);
      assert.equal(node.financeCheck?.status,"no-breakdown");
      assert.notEqual(node.financeCheck?.asOf,f.cut.asOf);
      const amount=cents(contract.contracted);
      assert.notEqual(amount,null);
      contracts.set(node.id,amount!);
    }
    if(id.endsWith(".10216115")){
      const unresolved=net.nodes.filter(n=>n.partyStatus==="unresolved");
      assert.equal(unresolved.length,1);
      assert.equal(net.edges.filter(e=>e.to===unresolved[0].id).length,1);
    }
  }
  assert.equal(contracts.size,5);assert.equal(profiles.size,15);
  assert.equal([...contracts.values()].reduce((n,v)=>n+v,0n),5082614166633n);
  assert.equal((await passport(req("secop_ii:CO1.PCCNTR.00004"))).status,404);
  assert.equal(calls.mock.callCount(),1,"una sola lectura del agregado, no por nodo");
  process.env.VIGIA_DATA_CUT="2026-12-11";
  assert.equal((await passport(req(ids[0]))).status,200);
  const other=await (await passport(req(ids[0]))).json();
  assert.equal(other.network,null);assert.equal(other.investigation,null);
  assert.equal(calls.mock.callCount(),2,"no compartir la caché entre cortes");
  process.env.CLICKHOUSE_URL="http://127.0.0.1:1";
  process.env.CLICKHOUSE_DATABASE="vigia_demo";
  assert.equal(await contractNetwork(ids[0]),null);
  assert.equal(await contractNetwork("SIM-1"),null);
});

test("Fan-out cíclico: la reingesta no multiplica contratos y 80/160 son límites duros",()=>{
  const nodes:NetworkNode[]=Array.from({length:80},(_,i)=>({kind:i<40?"contract":"provider",id:String(i),label:String(i)}));
  const edges:NetworkEdge[]=Array.from({length:161},(_,i)=>({
    from:String(i%40),to:String(40+(i%40+Math.floor(i/40))%40),kind:"awarded",evidence:"fixture",
  }));
  const make=(n:NetworkNode[],e:NetworkEdge[])=>makeNetwork("0","fixture",publicCapture.asOf,n,e,"aislado");
  const visible=edges.slice(0,160);
  const network=make([...nodes,...nodes],[...visible,...visible,{...edges[160],evidence:""},
    {...edges[160],to:"huérfano"},{...edges[160],to:edges[160].from}]);
  assert.equal(network?.nodes.length,80);
  assert.equal(network?.edges.length,160);
  assert.equal(make(nodes,edges),null);
  assert.equal(make([...nodes,{...nodes[0],id:"81"}],visible),null);
  assert.equal(make([],[]),null);
});
