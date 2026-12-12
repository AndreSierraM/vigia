import assert from "node:assert/strict";
import test from "node:test";
import { Busy, createAggregateCache, validateAggregateFilters } from "../src/lib/aggregate-cache";
import backup from "../src/lib/aggregate-backup.json";

const pilot = "croma-public";
const empty = {q:"",municipality:"",kind:"",emergency:false};
const data = backup[""].data;
const down = async () => { throw Error("offline"); };

test("Lecturas simultáneas, TTL, expiración, corte y reanudación no mezclan fuentes",async t => {
  const cut = process.env.VIGIA_DATA_CUT;
  delete process.env.VIGIA_DATA_CUT;
  t.after(()=>{ if (cut == null) delete process.env.VIGIA_DATA_CUT; else process.env.VIGIA_DATA_CUT=cut; });
  let n=0, at=0;
  const start = Date.parse(backup[''].capturedAt);
  const read = createAggregateCache(()=>start+at);
  const refresh=async ()=>{n++; return data;};
  const first=await Promise.all([read(pilot,empty,refresh),read(pilot,empty,refresh)]);
  assert.deepEqual(first.map(row=>row.cache.state),["miss","joined"]);
  assert.equal((await read(pilot,empty,refresh)).cache.state,"hit");
  assert.equal(n,1);
  at=61000;
  assert.equal((await read(pilot,empty,down)).cache.state,"stale");
  await assert.rejects(read("clickhouse-direct",empty,down),/offline/);
  at=610000;
  const saved = await read(pilot,empty,down);
  assert.equal(saved.cache.state,"backup");
  assert.equal(saved.cache.originFailed,true);
  assert.equal((await read(pilot,empty,refresh)).cache.state,"miss");
  const expired=createAggregateCache(()=>start+48*3600*1000);
  await assert.rejects(expired(pilot,empty,down),/offline/);
  process.env.VIGIA_DATA_CUT="new-cut";
  await assert.rejects(read(pilot,empty,down),/offline/);
  assert.equal((await read(pilot,empty,refresh)).cache.state,"miss");
});

test("No se amplía la cobertura de respaldo ni se guarda una consulta libre",async()=>{
  const read=createAggregateCache();
  const q={...empty,q:"agua"};
  assert.equal((await read(pilot,q,async()=>data)).cache.state,"bypass");
  await assert.rejects(read(pilot,q,down),/offline/);
  await assert.rejects(read(pilot,{...empty,municipality:"QUIBDO",emergency:true},down),/offline/);
  for(const bad of [{q:"agua/privado"},{q:"nombre privado"},{municipality:"INVENTADO"},{kind:"otra cosa"}])
    assert.ok(validateAggregateFilters({...empty,...bad},pilot));
  for(const shot of Object.values(backup)) {
    assert.ok(shot.origin.startsWith("https://clickhouse.usecroma.com/api/stats"));
    for (const list of [shot.data.weeks,shot.data.municipalities,shot.data.modalities]) {
      assert.equal(list.reduce((n,r)=>n+r.contracts,0),shot.data.summary.contracts);
      assert.ok(Math.abs(list.reduce((n,r)=>n+r.amount,0)-shot.data.summary.amount)<0.01);
    }
    assert.ok(shot.data.largest.every(row=>!row.entity && !row.provider && !row.object && row.url.startsWith("https://")));
  }
});

test("La concurrencia y el tamaño están acotados; los excesos no se guardan",async()=>{
  const read=createAggregateCache();
  const loads=Array.from({length:12},()=>read(pilot,{...empty,q:"agua"},async()=>data));
  await assert.rejects(read(pilot,empty,async()=>data),Busy);
  await Promise.all(loads);
  const large={...data,largest:[{...data.largest[0],object:"x".repeat(270000)}]};
  await read("clickhouse-demo",empty,async()=>large);
  await assert.rejects(read("clickhouse-demo",empty,down),/offline/);
});
