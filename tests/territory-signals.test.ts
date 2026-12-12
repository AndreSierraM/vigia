import assert from "node:assert/strict";
import { test } from "node:test";
import { coordinationExercise, mapEvidence } from "../src/lib/map-coordination";
import { mapLayer, mapValues } from "../src/lib/map-values";
import { FEATURED_CONTRACT_ID } from "../src/lib/supplier";
import type { Stats } from "../src/lib/queries";
import { GET } from "../src/app/api/v1/territorios/route";

const data: Stats = {
  timing:{queries:6,rows_read:10,milliseconds:5},
  summary:{contracts:2,amount:900,emergency_contracts:1,emergency_amount:800,direct_amount:800,
    providers:2,entities:1,first_date:"2026-08-13",last_date:"2026-08-14"},
  modalities:[],providers:[],weeks:[],
  municipalities:[{name:"Quibdó",contracts:2,amount:900,ipm:null,population:200,
    emergency_amount:800,dwellings_without_water:2,amount_per_person:4.5}],
  largest:[{id:FEATURED_CONTRACT_ID,provider:"",entity:"Entidad",kind:"Contratación directa",
    sign_date:"2026-08-13",value:800,is_emergency:true,object:"Agua",url:""},
    {id:"secop_ii:CO1.PCCNTR.102",provider:"",entity:"Entidad",kind:"Licitación pública",
      sign_date:"2026-08-14",value:100,is_emergency:false,object:"Aseo",url:""}],
};

test("La cobertura de destacados incluye en el denominador los pesos sin evidencia. No extrapola a municipios", async t => {
  t.mock.method(globalThis, "fetch", () => { throw Error("No consultar"); });
  const top = await mapEvidence(data,"","croma-public");
  assert.ok(top);
  assert.equal(top.sample,2);
  assert.equal(top.withEvidence,1);
  assert.equal(top.evaluated,10);
  assert.equal(top.applicable,190);
  assert.equal(top.municipality,null);
  assert.equal(top.percentage,10/190*100);
  const shapes = [{code:"27001",name:"Quibdó"}];
  const values = mapValues(shapes,data.municipalities,data.summary,"27","27");
  assert.equal(mapLayer("signals",shapes,values,top).size,0);
  const filtered = await mapEvidence(data,"QUIBDO","croma-public");
  assert.equal(filtered?.municipality,"27001");
  assert.deepEqual(mapLayer("signals",shapes,values,filtered).get("27001"),{signals:top.percentage});
  const uncertain = {...data,municipalities:[{...data.municipalities[0],name:"Quibdó / Istmina"}]};
  assert.equal((await mapEvidence(uncertain,"QUIBDO","croma-public"))?.municipality,null);
  assert.equal((await mapEvidence(data,"Istmina","croma-public"))?.municipality,null);
});

test("Sin evidencia, simulación o expedientes duplicados: gris, sin puntaje",async()=>{
  assert.equal(await mapEvidence({...data,largest:[data.largest[1]]},"","croma-public"),null);
  assert.equal(await mapEvidence({...data,largest:[data.largest[0],data.largest[0]]},"","croma-public"),null);
  assert.equal(await mapEvidence(data,"","clickhouse-demo"),null);
  assert.equal(mapLayer("signals",[],new Map([["27",{amount:500}]])).size,0);
});

test("El ejercicio 4W se representa solo en el código de ejecución y nunca como pesos COP",async t=>{
  const demo = coordinationExercise();
  const quibdo = [{code:"27001"}];
  const values = new Map([["27001",{contracts:200,amount:5000}]]);
  assert.deepEqual(mapLayer("4w",quibdo,values,null,demo).get("27001"),{"4w":10});
  assert.equal(mapLayer("4w",[{code:"27"}],values,null,demo).size,0);
  assert.equal(mapLayer("4w",quibdo,values,null,{...demo,gap:null}).size,0);
  const stub=t.mock.method(globalThis, "fetch", () => { throw Error("No consultar"); });
  const api=(params:string)=>GET(new Request("https://localhost/api/v1/territorios?capa=4w&"+params));
  const result = await api("nivel=municipio&departamento=27&bbox=-76.7,5.68,-76.64,5.71");
  assert.equal(result.status,200);
  const body=await result.json();
  assert.equal(body.simulated,true);
  assert.equal(body.covered,1);
  assert.equal(body.territories.find((r:{code:string}) => r.code === "27001").metrics.gap,10);
  assert.doesNotMatch(JSON.stringify(body),/contracts|amount|signals/);
  assert.equal((await (await api("nivel=municipio&departamento=27&bbox=1,1,2,2")).json()).covered,0);
  assert.equal((await api("nivel=municipio&departamento=27&q=agua")).status,400);
  assert.equal((await api("nivel=departamento")).status,400);
  assert.equal(stub.mock.callCount(),0);
});

test("La ruta de señales mide la muestra, respeta la sede filtrada y no publica contratos", async t => {
  const url=process.env.CLICKHOUSE_URL;
  delete process.env.CLICKHOUSE_URL;
  t.after(()=>{ if (url !== undefined) process.env.CLICKHOUSE_URL=url; });
  const stub=t.mock.method(globalThis,"fetch",async()=>Response.json(data));
  const query=(params:string)=>GET(new Request("https://localhost/api/v1/territorios?capa=signals&"+params));
  const country=await (await query("nivel=departamento&q=agua")).json();
  assert.equal(country.covered,1);
  assert.equal(country.territories.find((r:{code:string})=>r.code==="27").metrics.applicable,190);
  assert.doesNotMatch(JSON.stringify(country),/CO1.PCCNTR|recordedSanctions|provider_document/);
  const dept="nivel=municipio&departamento=27&bbox=-76.7,5.68,-76.64,5.71&q=agua";
  const empty=await (await query(dept)).json();
  assert.equal(empty.covered,0);
  const filtered=await (await query(dept+"&municipio=QUIBDO")).json();
  assert.equal(filtered.covered,1);
  assert.equal(filtered.territories.find((r:{code:string})=>r.code==="27001").metrics.sample,2);
  assert.equal(stub.mock.callCount(),3);
});
