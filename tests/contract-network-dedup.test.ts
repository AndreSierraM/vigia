import { test } from "node:test";
import assert from "node:assert/strict";
import { makeNetwork, type NetworkNode } from "../src/lib/contract-network";

test("Idempotencia de nodos y conflicto de importe sin último registro ganador", () => {
  const contract:NetworkNode = {id:"c",kind:"contract",label:"Caso de prueba",amount:"100.00"};
  const check = (nodes:NetworkNode[]) => makeNetwork("c","Control","2026-12-12",nodes,[],"Fixture");
  assert.equal(check([contract,{...contract}])?.nodes.length,1);
  assert.equal(check([contract,{...contract,amount:"110.00"}]),null);
  assert.equal(check([{...contract,amount:"110.00"},contract]),null);
});
