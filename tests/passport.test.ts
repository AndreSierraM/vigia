import assert from "node:assert/strict";
import test from "node:test";
import { GET as stats } from "../src/app/api/v1/stats/route";
import { GET as passport } from "../src/app/api/v1/passport/route";
import { FEATURED_CONTRACT_ID } from "../src/lib/supplier";
import type { Stats } from "../src/lib/queries";

const data: Stats = {
  timing:{queries:6,rows_read:100,milliseconds:4},
  summary:{contracts:1,amount:800,emergency_contracts:1,emergency_amount:800,direct_amount:800,providers:1,entities:1,first_date:"2026-08-13",last_date:"2026-08-13"},
  modalities:[],municipalities:[],weeks:[],
  providers:[{provider_document:"219321000",provider_name:"NOMBRE_PRIVADO",entities:1,contracts:1,amount:800}],
  largest:[{id:FEATURED_CONTRACT_ID,provider:"NOMBRE_PRIVADO",entity:"Entidad piloto",
    object:"Ayuda a damnificados por el sismo, contacto prueba@example.org, 123456789",
    sign_date:"2026-08-13",kind:"Contratación directa",value:800,is_emergency:true,url:"https://datos.gov.co.example.org/test"}]
};
const req = (search:string) => new Request("http://localhost/?"+search);

test("Las rutas públicas minimizan el expediente y no reenvían filtros privados, documentos ni referencias",async t => {
  const url = process.env.CLICKHOUSE_URL;
  delete process.env.CLICKHOUSE_URL;
  t.after(()=> { if (url !== undefined) process.env.CLICKHOUSE_URL=url; });
  const requests:string[]=[];
  t.mock.method(globalThis,"fetch",async (endpoint:URL)=>{
    requests.push(String(endpoint));
    return Response.json(data);
  });
  for (const filter of ["q=123456789","q=prueba%40example.org","municipio=SI&municipio=NO","emergencia=x"]) {
    assert.equal((await stats(req(filter))).status,400);
  }
  assert.equal((await passport(req(""))).status,400);
  assert.equal(requests.length,0);
  const result = await stats(req("municipio=Quibd%C3%B3&private=local"));
  assert.equal(result.headers.get("X-Data-Source"),"croma-public");
  assert.equal(result.status,200);
  assert.doesNotMatch(await result.text(),/NOMBRE_PRIVADO|provider_document|219321000|123456789|example.org/);
  const detail = await passport(req("id="+FEATURED_CONTRACT_ID+"&municipio=Quibd%C3%B3"));
  const row = await detail.json();
  assert.equal(detail.status,200);
  assert.equal(row.emergency.status,"probable");
  assert.equal(row.risk.score,null);
  assert.equal(row.dates.updatedAt,null);
  assert.equal(row.supplier.status,"snapshot");
  assert.equal(row.record.url,"");
  assert.doesNotMatch(JSON.stringify(row),/NOMBRE_PRIVADO|provider_document|219321000|123456789|example.org/);
  assert.equal((await passport(req("id=unknown"))).status,404);
  assert.deepEqual(requests.map(url=>new URL(url).search),["?municipio=QUIBDO","?municipio=QUIBDO",""]);
});

test("Un fallo de la fuente no se disfraza de muestra vacía ni divulga excepciones", async t => {
  const url = process.env.CLICKHOUSE_URL;
  delete process.env.CLICKHOUSE_URL;
  t.after(()=>{if (url !== undefined) process.env.CLICKHOUSE_URL=url;});
  t.mock.method(globalThis,"fetch", async () => {throw Error("private-test-detail");});
  const response=await stats(req("q=agua"));
  assert.equal(response.status,503);
  assert.doesNotMatch(await response.text(),/private-test-detail/);
});
