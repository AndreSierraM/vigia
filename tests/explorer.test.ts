import assert from "node:assert/strict";
import test from "node:test";
import { explorerHref, mapParams, publicId, workspaceHref, workspaceView } from "@/lib/explorer";
import { parseFilters } from "@/lib/filters";

const sample = new URLSearchParams("mapa=27&divipola=27001&capa=ipm&comparar=27361&encuadre=1&vista=-76.67,5.69,8&municipio=QUIBDO&modalidad=Otra&q=agua&emergencia=1");
const id = "secop_ii:CO1.PCCNTR.9851042";

test("Una consulta preserva el estado compartible del mapa y el código, no la entrada libre", () => {
  const from = new URLSearchParams(sample);
  from.set("privado","contenido");
  from.set("q","no guardar");
  const link = new URL(explorerHref(parseFilters(sample), from, id), "https://local.invalid");
  assert.deepEqual(mapParams(link.searchParams), mapParams(sample));
  assert.deepEqual(parseFilters(link.searchParams),parseFilters(sample));
  assert.equal(link.searchParams.get("id"),id);
  assert.ok(!link.searchParams.has("privado"));
  assert.equal(link.pathname,"/");
});

test("Al cambiar municipio se quitan comparación y encuadre previos, pero se preserva la capa", () => {
  const target = new URL(explorerHref({...parseFilters(sample),municipality:"ISTMINA"}, sample, "", true),"https://local.invalid");
  assert.deepEqual(Object.fromEntries(mapParams(target.searchParams)),{mapa:"27",capa:"ipm"});
  assert.equal(target.searchParams.get("municipio"),"ISTMINA");
  assert.ok(!target.searchParams.has("id"));
});

test("Se rechazan referencias privadas, vista mal formada, capa de prueba y DIVIPOLA de otro departamento", () => {
  assert.equal(publicId("prueba@example.invalid"),false);
  const params = new URLSearchParams("mapa=05&divipola=27001&capa=4w&comparar=1&vista=datos&encuadre=1&encuadre=1");
  const target = new URL(explorerHref(parseFilters(params),params,"no-es-id"),"https://local.invalid");
  assert.deepEqual(Object.fromEntries(target.searchParams),{mapa:"05"});
});

test("La vista seleccionada es exclusiva y no confunde la cámara con la ruta antigua", () => {
  assert.equal(workspaceView(new URLSearchParams("q=agua&vista=-76.67,5.69,8")), "mapa");
  assert.equal(workspaceView(new URLSearchParams("vista=expedientes")), "expedientes");
  assert.equal(workspaceView(new URLSearchParams("panel=expedientes&vista=-76.67,5.69,8")), "expedientes");
  assert.equal(workspaceView(new URLSearchParams({ id })), "expedientes");
  assert.equal(workspaceView(new URLSearchParams({ panel: "metodo", id })), "metodo");
  assert.equal(workspaceView(new URLSearchParams("panel=metodo&panel=expedientes")), "mapa");
  const path = explorerHref(parseFilters(sample), sample, id);
  const record = new URL(workspaceHref(path,"expedientes","expediente"),"https://local.invalid");
  assert.equal(record.hash,"#expediente");
  assert.equal(record.searchParams.get("id"),id);
  for (const view of ["metodo","mapa"] as const) {
    const next = new URL(workspaceHref(record.pathname+record.search,view),"https://local.invalid");
    assert.equal(workspaceView(next.searchParams),view);
    assert.equal(next.searchParams.get("id"),null);
    assert.deepEqual(mapParams(next.searchParams),mapParams(sample));
    assert.deepEqual(parseFilters(next.searchParams),parseFilters(sample));
  }
});
