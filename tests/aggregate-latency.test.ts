import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import { createAggregateCache, softWaitMs, ttlMs } from "../src/lib/aggregate-cache";
import { publicDashboard } from "../src/lib/public-croma";
import backup from "../src/lib/aggregate-backup.json";

const source = "croma-public";
const landing = { softFallback:true };
const filters = { q:"",kind:"",municipality:"",emergency:false };
const copy = backup[""];
const captured = Date.parse(copy.capturedAt);
const fresh = { ...copy.data, summary:{...copy.data.summary,contracts:copy.data.summary.contracts+1} };

test("origen lento: una sola consulta y temporizador, respaldo exacto, luego el resultado recién confirmado",async t=>{
  const previous = process.env.VIGIA_DATA_CUT;
  delete process.env.VIGIA_DATA_CUT;
  t.after(()=>{if(previous!==undefined) process.env.VIGIA_DATA_CUT=previous;});
  t.mock.timers.enable({apis:["setTimeout"]});
  const read = createAggregateCache(()=>captured+1000);
  let requests=0;
  const pending=Promise.withResolvers<typeof fresh>();
  const dashboard=()=>publicDashboard(filters,f=>read(source,f,()=>{
    requests++;
    return pending.promise;
  },landing));
  const loads=Promise.all([dashboard(),dashboard(),dashboard()]);
  await nextTurn();
  assert.equal(requests,1);
  t.mock.timers.tick(softWaitMs);
  for (const {data,facets} of await loads) {
    assert.equal(data.cache.state,"backup");
    assert.equal(data.cache.originSlow,true);
    assert.equal(data.cache.originFailed,false);
    assert.equal(data.cache.ttlSeconds,0);
    assert.equal(Date.parse(data.cache.capturedAt),captured);
    assert.equal(data.summary.contracts,copy.data.summary.contracts);
    assert.ok(facets.municipalities.length && facets.kinds.length);
  }
  assert.equal((await dashboard()).data.cache.state,"backup");
  pending.resolve(fresh);
  await nextTurn();
  const recovered=(await dashboard()).data;
  assert.equal(recovered.cache.state,"hit");
  assert.equal(recovered.summary.contracts,fresh.summary.contracts);
  assert.equal(requests,1);
});

for (const strictFirst of [true,false]) test(`La API y el expediente esperan registros completos (primero: ${strictFirst?"API":"mapa"})`,async t=>{
  const previous=process.env.VIGIA_DATA_CUT;
  delete process.env.VIGIA_DATA_CUT;
  t.after(()=>{if(previous!==undefined) process.env.VIGIA_DATA_CUT=previous;});
  t.mock.timers.enable({apis:["setTimeout"]});
  const read=createAggregateCache(()=>captured+1000);
  const pending=Promise.withResolvers<typeof fresh>();
  let calls=0, completed=0;
  const load=()=>{calls++;return pending.promise;};
  const strict=()=>read(source,filters,load).then(data=>{completed++;return data;});
  const soft=()=>read(source,filters,load,landing);
  const [api,map]=strictFirst?[strict(),soft()]:[soft(),strict()].reverse();
  t.mock.timers.tick(softWaitMs);
  assert.equal((await map).cache.state,"backup");
  const dossier=strict();
  await nextTurn();
  assert.equal(completed,0);
  pending.resolve(fresh);
  for (const row of await Promise.all([api,dossier])) {
    assert.equal(row.summary.contracts,fresh.summary.contracts);
    assert.equal(row.cache.originSlow,false);
    assert.equal(row.cache.originFailed,false);
  }
  assert.equal(calls,1);
});

test("un filtro con respaldo exacto no anticipa una captura sin objetos",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const read=createAggregateCache(()=>Date.parse(backup["emergencia=1"].capturedAt)+1000);
  const pending=Promise.withResolvers<typeof fresh>();
  const f={...filters,emergency:true};
  const filtered=read(source,f,()=>pending.promise,landing);
  t.mock.timers.tick(softWaitMs);
  await nextTurn();
  pending.resolve(fresh);
  assert.equal((await filtered).cache.state,"miss");
});

test("ni fuente privada, ni filtros incompatibles ni copia vencida durante la espera permiten adelantar el respaldo",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let at = captured + 48*3600000 - 1;
  const read=createAggregateCache(()=>at);
  const pending=Promise.withResolvers<typeof fresh>();
  const tasks=[
    read(source,filters,()=>pending.promise,landing),
    read(source,{...filters,municipality:"QUIBDO",emergency:true},()=>pending.promise,landing),
    read("clickhouse-direct",filters,()=>pending.promise,landing),
    read(source,{...filters,q:"agua"},()=>pending.promise,landing),
  ];
  at++;
  t.mock.timers.tick(softWaitMs);
  await nextTurn();
  pending.resolve(fresh);
  assert.deepEqual((await Promise.all(tasks)).map(x=>x.cache.state),["miss","miss","miss","bypass"]);
});

test("la última lectura de menos de diez minutos tiene prioridad sobre la captura; un fallo tardío no se guarda",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let at=captured+3000;
  const read=createAggregateCache(()=>at);
  await read(source,filters,async()=>fresh);
  at+=ttlMs+1;
  const pending=Promise.withResolvers<typeof fresh>();
  const delayed=read(source,filters,()=>pending.promise,landing);
  t.mock.timers.tick(softWaitMs);
  const result=await delayed;
  assert.equal(result.cache.state,"stale");
  assert.equal(result.cache.originSlow,true);
  assert.equal(result.summary.contracts,fresh.summary.contracts);
  pending.reject(Error("unreachable"));
  await nextTurn();
  const refreshed=await read(source,filters,async()=>copy.data);
  assert.equal(refreshed.cache.state,"miss");
  assert.equal(refreshed.cache.originFailed,false);
});
