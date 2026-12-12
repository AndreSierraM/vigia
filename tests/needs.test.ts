import assert from "node:assert/strict";
import {test} from "node:test";
import {captureNeeds,indicatorRows} from "../src/lib/needs-server";
import {needValue,aggregateNeeds} from "../src/lib/needs";
test("Censo 2018, 1122 unidades censales y 57 observaciones por unidad",()=>{const rows=indicatorRows();assert.equal(new Set(rows.map(r=>r.territory_code)).size,1122);assert.equal(rows.length,1122*57);});
test("Quibdó conserva denominador y brecha histórica",()=>{const q=captureNeeds("27").records.find(r=>r.code==="27001")!;assert.equal(q.population,120679);assert.equal(q.water,26231);assert.equal(q.rural,78.2);assert.equal(q.deprivations.length,15);assert.equal(needValue(q,"water"),100*26231/35071);assert.equal(aggregateNeeds("27","Chocó",[q]).ipm,null);assert.equal(needValue({...q,occupied:0},"water"),null);});
