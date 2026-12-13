import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DossierPanel } from "../src/components/dossier-panel";
import { dossierContext, selectedContract } from "../src/lib/dossier-context";
import { observation, pesos, rankedSignals, when } from "../src/lib/dossier-visuals";
import { evaluateRisk } from "../src/lib/risk";
import { FEATURED_CONTRACT_ID, supplierEvidence } from "../src/lib/supplier";
import { dossier } from "../src/app/data";

test("distingue decimales exactos, ausencia, cero y fechas imposibles", () => {
  assert.equal(pesos(null), null);
  assert.equal(pesos("0.00"), "$0");
  assert.equal(pesos("9007199254740993.07"), "$9.007.199.254.740.993,07");
  assert.equal(pesos(Number.MAX_SAFE_INTEGER + 2), null);
  assert.equal(pesos("12.345"), null);
  assert.equal(when("2026-02-30"), null);
});

test("las tres primeras señales se ordenan sin cambiar modelo ni inventar evidencia", () => {
  const risk = evaluateRisk({ asOf: "2026-12-12", overpaid: true, recordedSanctions: 1, competitive: false, amendmentBps: 0 });
  const before = structuredClone(risk);
  const sorted = rankedSignals(risk);
  assert.deepEqual(sorted.slice(0, 3).map(s=>s.id), ["overpaid", "recordedSanctions", "amendmentBps"]);
  assert.equal(observation(sorted[1]), "1 sanción registrada");
  assert.equal(observation(sorted.at(-1)!), "Sin evidencia");
  assert.deepEqual(before, risk);
});

test("expediente renderizado: sólo un cero explícito, proveedor de otro corte sin puntuar, exportación", async () => {
  const supplier = await supplierEvidence(FEATURED_CONTRACT_ID);
  const snapshot = { source: "Prueba", asOf: "2026-12-12T15:29:35.395Z", status: "partial" as const,
    contracted: null, invoiced: "0.00", paid: null, additions: null, awardDate: null, processDate: null,
    amendmentDate: null, supplier };
  const same = await dossierContext(FEATURED_CONTRACT_ID, false, async () => snapshot);
  assert.equal(same.supplier?.sanctions, 0);
  const other = await dossierContext(FEATURED_CONTRACT_ID, false, async () => ({ ...snapshot, asOf:"2026-12-10T12:00:00Z" }));
  assert.equal(other.supplier?.sanctions, null);
  const simulated = await dossierContext(FEATURED_CONTRACT_ID, true, async () => snapshot);
  assert.equal(simulated.supplier, null);
  const detail = dossier({ id:FEATURED_CONTRACT_ID, provider:"NOMBRE_OCULTO", entity:"Entidad piloto",
    object:"Ayuda", kind:"Contratación directa", is_emergency:true, sign_date:"2026-08-26",
    value:499999946, url:"" }, snapshot.asOf, same.supplier?.sanctions);
  const html = renderToStaticMarkup(createElement(DossierPanel, { detail, ...same, exportHref:"/api/v1/passport",
    backHref:"/#hallazgos", origin:"Ejemplo", consultedAt:snapshot.asOf }));
  assert.match(html, /499\.999\.946/);
  assert.match(html, /Facturación reportada<\/dt><dd[^>]+>\$0</);
  assert.match(html, /Pagos reportados<\/dt><dd[^>]+>Sin dato</);
  assert.match(html, /11,1 %/);
  assert.match(html, /Sin puntaje/);
  assert.match(html, /download="vigia-expediente.json"/);
  assert.doesNotMatch(html, /NOMBRE_OCULTO/);
});

test("fuera de destacados: sólo simulador local, filtros parametrizados y sin red remota", async t => {
  const { CLICKHOUSE_URL, CLICKHOUSE_DATABASE } = process.env;
  t.after(() => {
    if (CLICKHOUSE_URL === undefined) delete process.env.CLICKHOUSE_URL;
    else process.env.CLICKHOUSE_URL = CLICKHOUSE_URL;
    if (CLICKHOUSE_DATABASE === undefined) delete process.env.CLICKHOUSE_DATABASE;
    else process.env.CLICKHOUSE_DATABASE = CLICKHOUSE_DATABASE;
  });
  process.env.CLICKHOUSE_DATABASE = "vigia_demo";
  const filters = { q:"agua", municipality:"QUIBDO", kind:"", emergency:true };
  let n = 0;
  const read = async (query:string, args?:Record<string,unknown>) => {
    n++;
    assert.match(query, /id = \{id:String\}/);
    assert.doesNotMatch(query, /SIM-42|QUIBDO|agua/);
    assert.deepEqual(args,{ municipality:"QUIBDO", q:"agua", id:"SIM-42" });
    return [{ id:"SIM-42", entity:"Prueba", object:"agua", sign_date:null, kind:"Otra", value:1, is_emergency:true }];
  };
  process.env.CLICKHOUSE_URL = "https://example.org";
  const run = (id:string) => selectedContract(id,{largest:[]},filters,read);
  assert.equal(await run("SIM-42"), undefined);
  process.env.CLICKHOUSE_URL = "http://127.0.0.1:8123";
  assert.equal(await run(FEATURED_CONTRACT_ID), undefined);
  assert.equal((await run("SIM-42"))?.id, "SIM-42");
  assert.equal(n, 1);
});

test("no mezcla puntajes de cortes o políticas diferentes ni publica una muestra incompleta", async () => {
  const { sameCohort } = await import("../src/lib/dossier-visuals");
  const risk = evaluateRisk({ asOf: "2026-12-12" });
  const other = evaluateRisk({ asOf: "2026-12-11" });
  const changed = evaluateRisk({ asOf: "2026-12-12" }, { minCoverage: 0.7 });
  assert.equal(sameCohort(risk, { eligible: 2, reports: [risk] }), null);
  assert.equal(sameCohort(risk, { eligible: 2, reports: [risk,other] }), null);
  assert.equal(sameCohort(risk, { eligible: 2, reports: [risk,changed] }), null);
  assert.equal(sameCohort(risk, { eligible: 1, reports: [risk] })?.insufficient, 1);
});

test("el gráfico del expediente no usa simulaciones, otras compras ni totales globales", () => {
  const detail = dossier({ id:FEATURED_CONTRACT_ID, provider:"", entity:"Entidad piloto",
    object:"Prueba", kind:"Otra", is_emergency:true, sign_date:"2026-08-26", value:5000, url:"" }, "2026-12-12");
  const target = { id:"mock", source:"SECOP" as const, date:"2026-12-10", unitCents:12000, quantity:100,
    specification:"Ítem de prueba", territory:"27001", unspsc:"12345678", unit:"caja", vatBps:0,
    includesVat:true, includesTransport:true, currency:"COP" as const, evidence:"Prueba", locator:{document:"mock", page:1} };
  const references = [9000,10000,11000].map((unitCents,i) => ({...target, id:"ref"+i, unitCents,
    locator:{document:"mock"+i, page:1} }));
  const item = { recordId:FEATURED_CONTRACT_ID, target, references };
  const view = (sample: NonNullable<Parameters<typeof DossierPanel>[0]["item"]>) => renderToStaticMarkup(
    createElement(DossierPanel, { detail, supplier:null, exportHref:"/api/v1/passport",
      backHref:"/#hallazgos", origin:"Prueba", consultedAt:"2026-12-12", item:sample }));
  assert.match(view(item), /Mediana \$100/);
  assert.doesNotMatch(view({ ...item, recordId:"SIM-1" }), /Mediana/);
  assert.doesNotMatch(view({ ...item, target:{ ...target, source:"synthetic" },
    references:references.map(p=>({...p,source:"synthetic"})) }), /Mediana/);
  assert.doesNotMatch(view({ ...item, target:{ ...target, unitCents:0 } }), /Mediana/);
});

test("la cobertura precede a las señales; conserva texto, montos completos y retorno a la consulta", () => {
  const object = "Suministro y entrega de insumos en puntos de atención. ".repeat(8) + "Anexo técnico del contrato.";
  const detail = dossier({ id:FEATURED_CONTRACT_ID, provider:"", entity:"Entidad piloto",
    object, kind:"Otra", is_emergency:false, sign_date:null, value:1234567890123, url:"" }, "2026-12-12");
  const html = renderToStaticMarkup(createElement(DossierPanel, { detail, supplier:null,
    exportHref:"/api/v1/passport", backHref:"/?municipio=QUIBDO#hallazgos", origin:"Prueba", consultedAt:"2026-12-12" }));
  assert.ok(html.includes("Cobertura de evidencia") && html.indexOf("Cobertura de evidencia") < html.indexOf("Qué revisar primero"));
  assert.ok(html.includes("Ver objeto completo") && html.includes(object));
  assert.match(html, /\$1\.234\.567\.890\.123/);
  assert.match(html, /href="\/\?municipio=QUIBDO&amp;panel=expedientes#hallazgos"/);
  assert.doesNotMatch(html, /\$0<|Abrir SECOP/);
  assert.match(html, /Sin dato» no equivale a cero/);
});
