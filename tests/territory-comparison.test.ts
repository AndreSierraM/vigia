import assert from "node:assert/strict";
import test from "node:test";
import { bins, compareTerritories, mapColor, mapValues, type Datum } from "../src/lib/map-values";
import { mapParams } from "../src/lib/explorer";

test("La leyenda solo publica clases existentes y coincide con la escala en los límites", () => {
  for (const max of [1,2,7,70,2350]) {
    const bands = bins(max,"contracts");
    for (let value=1; value<=max; value++) {
      const band = bands.filter(b => b.lower < value && value <= b.upper);
      assert.equal(band.length,1);
      assert.equal(band[0].color,mapColor(value,max));
    }
  }
  assert.deepEqual(bins(0,"signals"),[]);
});

test("Comparar usa dos municipios del mismo corte: no mezclar unidades, ceros o faltantes", () => {
  const facts = new Map<string, Datum>([
    ["27001",{amount:500,contracts:20,ipm:30,signals:10}],
    ["27361",{amount:0,contracts:0,ipm:40,signals:30}],
    ["27050",{amount:null}],
    ["05001",{amount:999,ipm:50}],
  ]);
  assert.deepEqual(compareTerritories(facts,"amount","27001","27361"),{first:500,second:0,difference:500});
  assert.equal(compareTerritories(facts,"ipm","27001","27361")?.difference,-10);
  assert.equal(compareTerritories(facts,"signals","27001","27361"),null);
  for (const b of ["27001","27050","05001","27"]) assert.equal(compareTerritories(facts,"amount","27001",b),null);
});

test("El índice territorial no asigna nombres ambiguos ni códigos de otro departamento", () => {
  const shapes = [{ code:"27001", name:"Ciudad" }, { code:"27003", name:"Ciudad" }];
  const row = {name:"Ciudad",amount:10,contracts:1,ipm:null,population:1,amount_per_person:10,
    emergency_amount:0,dwellings_without_water:1};
  const summary = {amount:10,contracts:1,emergency_amount:0,emergency_contracts:0,direct_amount:0,
    entities:1,providers:1,first_date:null,last_date:null};
  assert.equal(mapValues(shapes,[row],summary,"27","27").size,0);
  assert.equal(mapValues(shapes,[{...row,territory_code:"27003"}],summary,"27","27").size,1);
  assert.equal(mapValues(shapes,[{...row,territory_code:"05001"}],summary,"27","27").size,0);
});

test("Una vista compartida mantiene capa, comparación, zoom y selección sin reenviar parámetros ajenos", () => {
  const p = mapParams(new URLSearchParams("mapa=27&divipola=27001&comparar=27361&vista=-76.52,5.1,8.2&capa=contracts&otro=x"));
  assert.equal(p.get("comparar"),"27361");
  assert.equal(p.get("divipola"),"27001");
  assert.equal(p.get("vista"),"-76.52,5.1,8.2");
  assert.equal(p.get("capa"),"contracts");
  assert.ok(!p.has("otro"));
});
