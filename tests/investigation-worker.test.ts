import test from "node:test";
import assert from "node:assert/strict";
import { CromaError } from "../src/lib/croma";
import { investigate, type EvidenceStore } from "../src/lib/investigation-worker";
import { investigationEvidence } from "../src/lib/investigations";
import { FEATURED_CONTRACT_ID } from "../src/lib/supplier";
import { coverageScope, projectCoverage, publicCoverage } from "../src/lib/territorial-coverage";

const first="secop_ii:CO1.PCCNTR.1", second="secop_ii:CO1.PCCNTR.2";
const cut="2026-12-12T15:29:35.395Z", scopeKey="fixture-secret-key-for-testing-only";
function fixture() {
  const saved:Parameters<EvidenceStore["save"]>[0][]=[];
  const history:Parameters<EvidenceStore["log"]>[0][]=[];
  const store:EvidenceStore = {
    async find(key,asOf,kind,after) {
      return saved.findLast(v=>v.record_id===key && v.as_of===asOf && v.kind===kind && v.expires_ms>after) ?? null;
    },
    async save(v) { saved.push({...v}); },
    async log(v) { history.push(v); },
  };
  const lookup=async (path:string,body:Record<string,unknown>)=>path.includes("profile")
    ? {as_of:cut,found:true,document:body.document,as_contractor:{first_contract_date:"2020-01-01",contracts:2,sanctions:0}}
    : {as_of:cut,found:true,record_id:body.record_id,contract:{id:body.record_id,provider_document:"123456789",paid_value:0,value:"130.20"}};
  return { opts:{ids:[first,second],store,maxCalls:3,cut,scopeKey,lookup,now:()=>1},saved,history };
}
test("dos contratos comparten un perfil, la segunda ejecución y otro contrato reutilizan el corte persistido",async()=>{
  const {opts,saved,history}=fixture();
  const one=await investigate(opts);
  assert.equal(one.calls,3);
  assert.deepEqual(one.results.map(r=>r.status),["complete","complete"]);
  assert.equal(saved.filter(v=>v.kind==="profile").length,1);
  assert.equal(saved.find(v=>v.kind==="contract")?.paid,"0");
  assert.equal(saved.find(v=>v.kind==="contract")?.invoiced,null);
  assert.equal((await investigate({...opts,lookup:async()=>assert.fail()})).calls,0);
  assert.equal((await investigate({...opts,ids:["secop_ii:CO1.PCCNTR.3"]})).calls,1);
  assert.equal(JSON.stringify([saved,history]).includes("123456789"),false);
  assert.equal(JSON.stringify([saved,history]).includes(scopeKey),false);
});
test("la cuota y 429 detienen el lote sin sustituir una versión válida",async()=>{
  const {opts,saved}=fixture();
  const partial=await investigate({...opts,maxCalls:2});
  assert.equal(partial.calls,2);
  assert.equal(partial.results[1].status,"limited");
  const old=JSON.stringify(saved);
  const limited=await investigate({...opts,now:()=>100000000,lookup:async()=>{throw new CromaError(429,3000);}});
  assert.equal(limited.calls,1);
  assert.ok(limited.results.every(v=>v.status==="limited"));
  assert.equal(JSON.stringify(saved),old);
  const different=await investigate({...opts,cut:"2026-12-11T00:00:00Z"});
  assert.ok(different.results.every(v=>v.status==="failed"));
  assert.equal(JSON.stringify(saved),old);
});
test("perfil con corte incorrecto conserva evidencia financiera sin mezclar perfiles",async()=>{
  const {opts,saved}=fixture();
  const batch=await investigate({...opts,ids:[first], lookup:async (path,body)=>{
    const v=await opts.lookup(path,body);
    return path.includes("profile")?{...v,as_of:"2026-10-01T00:00:00Z"}:v;
  }});
  assert.equal(batch.results[0].status,"partial");
  assert.equal(saved.length,1);
  assert.equal(saved[0].kind,"contract");assert.equal(saved[0].paid,"0");assert.equal(saved[0].sanctions,null);
});
test("cobertura parcial, monto nulo y cero observado no son equivalentes",()=>{
  const scope=coverageScope(new URLSearchParams())!;
  const data=projectCoverage([{code:"27",state:"partial",records:100,amount:"900"},
    {code:"05",state:"complete",records:2,amount:null},{code:"08",state:"complete",records:1,amount:"0"}],scope,"test");
  assert.equal(data.find(r=>r.code==="27")?.count,null);
  assert.equal(data.find(r=>r.code==="05")?.amount,null);
  assert.equal(data.find(r=>r.code==="08")?.amount,"0");
  assert.equal(data.find(r=>r.code==="11")?.state,"unqueried");
  assert.equal(coverageScope(new URLSearchParams("base=bad")),null);
  assert.equal(coverageScope(new URLSearchParams("desde=2026-02-29")),null);
  assert.equal(coverageScope(new URLSearchParams("rubro=1%27")),null);
});
test("la referencia pública no cruza contratos ni fechas y solo cubre Chocó",{skip:!!(process.env.CLICKHOUSE_URL||process.env.VIGIA_DATA_CUT)},async()=>{
  assert.equal(await investigationEvidence(first),null);
  assert.equal(await investigationEvidence(FEATURED_CONTRACT_ID,"2026-12-11T00:00:00Z"),null);
  const v=await investigationEvidence(FEATURED_CONTRACT_ID);
  assert.equal(v?.paid,"0.00");
  assert.equal(v?.additions,null);
  const coverage=await publicCoverage();
  assert.equal(coverage.length,33);
  assert.deepEqual(coverage.filter(r=>r.count!==null).map(r=>[r.code,r.count]),[["27",1480]]);
});

test("contrato sin identidad de proveedor conserva montos y no inventa perfil",async()=>{
  const {opts,saved}=fixture();
  const result=await investigate({...opts,ids:[first],lookup:async(path,body)=>{
    assert.ok(path.includes("contract-record"));return {as_of:cut,found:true,record_id:body.record_id,contract:{id:body.record_id,provider_document:null,value:"100.25",paid_value:0,invoiced_value:0}};
  }});
  assert.equal(result.results[0].status,"partial");assert.equal(result.calls,1);assert.equal(saved[0].contracted,"100.25");assert.equal(saved[0].contracts,null);assert.equal(saved[0].sanctions,null);
});
