import { contextFrame, labelPoint, mapBounds, toGeoJSON, webglSource } from "../src/lib/map-geojson";
import bounds from "../src/lib/map-index.json";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapColor, mapValues, view, type Geometry, type MapRow } from "../src/lib/map-values";
import type { Summary } from "../src/lib/queries";

function geometry(code: string): Geometry {
  return JSON.parse(readFileSync(new URL("../public/territorios/" + code + ".json", import.meta.url), "utf8"));
}
const colombia = geometry("co");
const choco = geometry("27");
const example: MapRow = {name:"Quibdó", contracts: 1, amount: 2000, emergency_amount: 0, ipm: null,
  population: 1, dwellings_without_water: 0, amount_per_person: 2000};
const summary: Summary = {contracts:1, amount:2000, emergency_contracts:0, emergency_amount:0, direct_amount:0,
  entities:1, providers:1, first_date:null, last_date:null};

test("DIVIPOLA 2025 preserva Bogotá, Chocó, las islas y cada código sin duplicación", () => {
  const codes = new Set<string>();
  assert.equal(colombia.features.length,33);
  for (const dept of colombia.features) {
    assert.match(dept.code, /^\d{2}$/);
    for (const f of geometry(dept.code).features) {
      assert.match(f.code, /^\d{5}$/);
      assert.ok(f.code.startsWith(dept.code) && !codes.has(f.code));
      assert.match(f.d,/^M[\d lMZ-]+Z$/);
      assert.ok(f.box[2] > 0 && f.box[3] > 0 && !view(f.box).includes("NaN"));
      codes.add(f.code);
    }
  }
  assert.equal(codes.size,1122);
  for (const code of ["88001","88564","11001","27001"]) assert.ok(codes.has(code));
  assert.equal(choco.features.length,31);
});

test("la sede del corte no genera cobertura nacional ni infiere IPM departamental", () => {
  const departments = mapValues(colombia.features,[example],summary,"co","27");
  assert.equal(departments.size,1);
  assert.equal(departments.get("27")?.amount,2000);
  assert.equal(departments.get("27")?.ipm,null);
  assert.equal(mapValues(colombia.features,[example],summary,"co",null).size,0);
  assert.equal(mapValues(geometry("05").features,[example],summary,"05","27").size,0);
});

test("el adaptador exige llave única: no asigna duplicados, homónimos o multiterritorio", () => {
  const resolve = (rows:MapRow[]) => mapValues(choco.features,rows,summary,"27","27");
  assert.equal(resolve([example]).get("27001")?.amount,2000);
  assert.equal(resolve([{...example,name:"QUIBDO",territory_code:"27001"}]).size,1);
  assert.equal(resolve([example, example]).size,0);
  assert.equal(resolve([{...example,territory_code:"05001"}]).size,0);
  assert.equal(resolve([{...example,territory_code:"27001",name:"Istmina"}]).size,0);
  assert.equal(resolve([{...example,name:"Quibdó / Istmina"}]).size,0);
  assert.equal(resolve([{...example,department_code:"05"}]).size,0);
});

test("cero, dato ausente y contratación positiva mantienen colores distintos", () => {
  assert.notEqual(mapColor(null,2000),mapColor(0,2000));
  assert.equal(mapColor(undefined,0),mapColor(null,0));
  assert.notEqual(mapColor(0,2000),mapColor(2000,2000));
});

test("La fuente de MapLibre conserva los 1.155 códigos, anillos cerrados y extensión DANE", () => {
  const extents: Record<string, (number|string)[]> = bounds;
  const seen = new Set<string>();
  for (const geo of [colombia, ...colombia.features.map(f => geometry(f.code))]) {
    for (const f of toGeoJSON(geo).features) {
      const {code} = f.properties;
      assert.equal(f.id, Number(code));
      assert.ok(!seen.has(code));
      seen.add(code);
      const expected = extents[code].slice(1).map(Number);
      const shape = geo.features.find(s => s.code === code)!;
      const actual = mapBounds(geo, shape.box).flat();
      assert.ok(actual.every((n,i) => Math.abs(n - expected[i]) <= 1/geo.frame[2]));
      for (const [ring] of f.geometry.coordinates) {
        assert.deepEqual(ring[0],ring.at(-1));
        assert.ok(ring.length >= 4);
        for (const [x,y] of ring) assert.ok(x >= -83 && x <= -66 && y >= -5 && y <= 16);
      }
    }
  }
  assert.equal(seen.size,1155);
});

test("Reabrir el mapa reutiliza los polígonos pero no valores de filtros anteriores", () => {
  const first = webglSource(choco);
  const before = mapValues(choco.features,[example],summary,"27","27");
  const filtered = mapValues(choco.features,[{...example,amount:50}],summary,"27","27");
  assert.equal(before.get("27001")?.amount,2000);
  assert.equal(filtered.get("27001")?.amount,50);
  assert.equal(webglSource(choco),first);
  const other = geometry("05");
  assert.ok(!webglSource(other).features.some(f => f.properties.code === "27001"));
  assert.equal(mapValues(other.features,[example],summary,"05","27").size,0);
  assert.ok(first.features.every(f => !("amount" in f.properties)));
});

test("Los límites vecinos conservan la posición DANE sobre la cuadrícula municipal", () => {
  const [ratio, dx, dy] = contextFrame(choco,colombia);
  const [x,y,w,h] = colombia.features.find(s=>s.code === "27")!.box;
  const actual = mapBounds(choco,[x*ratio+dx, y*ratio+dy, w*ratio,h*ratio]).flat();
  const expected = mapBounds(colombia,[x,y,w,h]).flat();
  assert.ok(actual.every((value,i)=> Math.abs(value-expected[i]) < 1e-9));
});

test("Una etiqueta no cae en el hueco entre dos brazos del territorio", () => {
  const point = labelPoint([[[0,0],[4,0],[4,6],[3,6],[3,1],[1,1],[1,6],[0,6],[0,0]]]);
  assert.ok(point && (point[0] < 1 || point[0] > 3) && point[1] > 0 && point[1] < 6);
});
