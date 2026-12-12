import test from "node:test";
import assert from "node:assert/strict";
import {coordinate, type Activity} from "../src/lib/coordination";

const proposed: Activity = {actorId:"A",activityId:"1",eventId:"demo",needId:"agua",executionCode:"27001",
  start:"2026-10-01",end:"2026-10-31",status:"committed",quantity:30,unit:"litros",source:"demo A"};
const other: Activity = {...proposed,actorId:"B",status:"delivered",quantity:70,source:"demo B"};

test("4W sintético: solapamiento no bloqueante vs ayuda complementaria", () => {
  const attempt = coordinate(proposed,[other,other],"complete",{required:80,source:"demo"});
  assert.equal(attempt.alert,"possible_overlap");
  assert.equal(attempt.delivered,70);
  assert.equal(attempt.gap,10);
  assert.deepEqual(attempt.evidence,[other]);
  assert.ok(attempt.actions.includes("Reorientar propuesta"));
  assert.equal(coordinate(proposed,[other],"complete",{required:100,source:"demo"}).alert,"complementary");
  assert.throws(() => coordinate(proposed,[other,{...other,quantity:71}],"complete"));
});

test("4W no confunde cobertura, compromiso, presencia, entrega o ausencia de datos", () => {
  assert.equal(coordinate(proposed,[],"unknown").state,"no_data");
  assert.equal(coordinate(proposed,[{...other,status:"presence"}],"complete").state,"no_activity");
  assert.equal(coordinate(proposed,[{...other,status:"committed"}],"complete").delivered,0);
  assert.equal(coordinate(proposed,[other],"partial",{required:120,source:"demo"}).gap,null);
  assert.equal(coordinate(proposed,[{...other,start:"2026-09-29"}],"complete").delivered,null);
  for (const incompatible of [{executionCode:null},{executionCode:"05001"},{needId:"otro"},{unit:"kits"},
    {start:"2026-11-01",end:"2026-11-11"},{status:"cancelled" as const},{quantity:null}]) {
    assert.equal(coordinate(proposed,[{...other,...incompatible}],"complete").alert,null);
  }
});
