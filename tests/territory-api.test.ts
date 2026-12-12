import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/v1/territorios/route";

const request = (params: string) => GET(new Request("https://localhost/api/v1/territorios?" + params));

test("Valida límites, nivel y códigos antes de consultar; no consulta territorios sin cobertura", async t => {
  let count = 0;
  t.mock.method(globalThis, "fetch", async () => { count++; throw new Error(); });
  for (const invalid of ["bbox=0,1,2", "bbox=-200,3,1,10", "bbox=1,2,0,3", "bbox=,1,2,3",
    "bbox=NaN,0,10,90", "nivel=otro", "nivel=municipio", "departamento=9", "departamento=00",
    "nivel=municipio&nivel=departamento", "bbox=0,0,1,1&bbox=0,0,2,2", "q=a@b"]) {
    assert.equal((await request(invalid)).status, 400, invalid);
  }
  const data = await (await request("nivel=municipio&departamento=88")).json();
  assert.equal(data.total,2);
  assert.equal(data.covered,0);
  assert.ok(data.territories.every((r: { metrics: unknown }) => r.metrics === null));
  const empty = await (await request("bbox=0,0,1,1")).json();
  assert.equal(empty.total,0);
  assert.equal(count,0);
});

test("El bbox conserva agregados, sin doble conteo ni contratos, y solo reenvía filtros públicos", async t => {
  const url = process.env.CLICKHOUSE_URL;
  delete process.env.CLICKHOUSE_URL;
  t.after(() => { if (url !== undefined) process.env.CLICKHOUSE_URL = url; });
  const row = { name:"Quibdó", amount:123, contracts:2, ipm:null, emergency_amount:0, population:100, dwellings_without_water:5, amount_per_person:1.23 };
  const rows = [row,{ ...row, name:"Quibdó / Istmina" }];
  let query = "";
  t.mock.method(globalThis, "fetch", async (u: URL) => {
    query = new URL(u).search;
    return Response.json({summary:{contracts:2,amount:123, entities:1, providers:1, emergency_amount:0,
      emergency_contracts:0, direct_amount:0, first_date:"2026-08-12", last_date:"2026-08-13"}, timing:{queries:1,rows_read:2,milliseconds:1}, weeks:[], providers:[],
      municipalities:rows, modalities:[], largest:[{object:"privado"}]});
  });
  const params = "nivel=municipio&departamento=27&bbox=-76.7,5.68,-76.64,5.71&q=agua";
  const response = await request(params);
  assert.equal(response.status,200);
  const json = await response.json();
  assert.equal(query,"?q=agua");
  assert.equal(json.covered,1);
  assert.equal(json.territories.find((r:{code:string}) => r.code === "27001").metrics.amount,123);
  assert.doesNotMatch(JSON.stringify(json),/privado/);
  rows.push(row);
  assert.equal((await (await request(params)).json()).covered,0);
});
