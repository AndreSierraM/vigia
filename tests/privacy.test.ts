import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as stats from "../src/app/api/stats/route";
import * as v1 from "../src/app/api/v1/stats/route";
import * as passport from "../src/app/api/v1/passport/route";
import * as territory from "../src/app/api/v1/territorios/route";
import { aggregateSafe, publicContract, publicStatsDto } from "../src/app/data";
import { publicInputError } from "../src/lib/public-input";
import { extractDocument } from "../src/lib/invoice";
import fixture from "./fixtures/privacy-stats.json";

const id = fixture.largest[0].id;
const req = (query: string) => new Request("http://localhost/?" + query,
  { headers: { authorization:"Bearer PRIVATE_FIXTURE", cookie:"session=PRIVATE_FIXTURE" } });
const routes = [[stats,""],[v1,""],[passport,"id="+id+"&"],[territory,"departamento=27&"]] as const;
const privateValue = /PRIVATE_FIXTURE|000000099|example\.invalid|provider_document|Bearer/i;
const shared = (t: TestContext) => {
  const original = process.env.CLICKHOUSE_URL;
  delete process.env.CLICKHOUSE_URL;
  t.after(() => { if (original !== undefined) process.env.CLICKHOUSE_URL = original; });
};

test("Las cuatro API solo leen y rechazan consultas privadas antes de tocar la fuente", async t => {
  shared(t);
  const calls = t.mock.method(globalThis, "fetch", async () => { throw Error("petición inesperada"); });
  const values = ["000.000.099", "prueba@example.invalid", "０１２３４５６７８９", "Calle 8 12-34",
    "Cr. 11 bis", "+57 (000) 000 0000", "012/345/678", "Bearer PRIVATE_FIXTURE", "abcdef".repeat(16), "clave privada"];
  for (const [route, prefix] of routes) {
    for (const method of ["POST","PUT","PATCH","DELETE"]) assert.equal(method in route,false);
    for (const value of values) {
      const params = new URLSearchParams({q:value});
      assert.ok(publicInputError(params));
      const response = await route.GET(req(prefix + params));
      assert.equal(response.status,400);
      assert.equal((await response.text()).includes(value),false);
    }
    assert.equal((await route.GET(req(prefix+"q=PRIVATE_FIXTURE"))).status,400);
  }
  for (const value of ["000000099", "abcdef".repeat(16), "archivo/PRIVATE_FIXTURE"]) {
    assert.equal((await passport.GET(req("id="+encodeURIComponent(value)))).status,400);
  }
  assert.equal(calls.mock.callCount(),0);
});

test("Las proyecciones no arrastran documentos ni propiedades imprevistas de la fuente", t => {
  shared(t);
  const safe = aggregateSafe(fixture);
  assert.deepEqual(aggregateSafe(safe),safe);
  assert.equal(safe.largest[0].provider,"");
  assert.equal(safe.providers[0].provider_document,"");
  const dto = publicStatsDto(safe);
  assert.doesNotMatch(JSON.stringify(dto), privateValue);
  assert.equal(dto.largest[0].id,id);
  assert.equal(dto.largest[0].value,100000);
  assert.equal(dto.municipalities[0].ipm,null);
  assert.equal(dto.largest[0].url,"https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.00001&isFromPublicArea=True");
  const c = fixture.largest[0];
  for (const url of ["http://www.datos.gov.co/d/abcd-1234","https://community.secop.gov.co.example.invalid/",
    "https://community.secop.gov.co/private/PRIVATE_FIXTURE","https://test@www.datos.gov.co/d/abcd-1234"]) {
    assert.equal(publicContract({...c,url}).url,"");
  }
  for (const text of ["pruéba@example.invalid","012/345/678", "Calle 8 No. 1-3", "ab".repeat(48), "Bearer PRIVATE_FIXTURE"]) {
    const record = publicContract({...c, id:text, object:"Agua "+text, entity:text, kind:text, sign_date:text});
    assert.equal(JSON.stringify(record).includes(text),false);
    assert.ok(record.object.startsWith("Agua "));
  }
  assert.throws(()=>aggregateSafe({...fixture, summary:{...fixture.summary,amount:NaN}}));
});

test("Consulta canónica explícita sin cookies, credenciales, referencias privadas ni identificadores de proveedor", async t => {
  shared(t);
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL, init?: RequestInit) => {
    const request = new Request(url, init);
    calls.push(request.url);
    assert.equal(request.method,"GET");
    assert.equal(request.body,null);
    assert.equal(request.headers.has("cookie"),false);
    assert.equal(request.headers.has("authorization"),false);
    return Response.json(fixture);
  });
  for (const [route,prefix] of routes) {
    const response = await route.GET(req(prefix+"q=agua"));
    assert.equal(response.status,200);
    assert.equal(response.headers.get("x-data-source"),"croma-public");
    assert.doesNotMatch(await response.text(),privateValue);
  }
  assert.equal((await passport.GET(req("id=secop_ii:CO1.PCCNTR.00002&q=agua"))).status,404);
  assert.ok(calls.length > 0);
  for (const url of calls) assert.equal(url,"https://clickhouse.usecroma.com/api/stats?q=agua");
});

test("Un origen indisponible no publica un falso cero ni el error privado", async t => {
  shared(t);
  t.mock.method(globalThis, "fetch", async () => new Response("PRIVATE_FIXTURE",{status:429}));
  for (const [route,prefix] of routes) {
    const response = await route.GET(req(prefix+"q=salud"));
    assert.equal(response.status,503);
    const data = await response.json();
    assert.ok(data.error);
    assert.doesNotMatch(JSON.stringify(data),privateValue);
    assert.equal("summary" in data || "record" in data || "territories" in data,false);
  }
});

test("La extracción XML y el rechazo de PDF se mantienen locales, sin fetch", async t => {
  const calls = t.mock.method(globalThis, "fetch", async () => {throw Error("no enviar");});
  const xml = readFileSync(new URL("../public/factura-simulada.xml",import.meta.url),"utf8");
  const ok = await extractDocument(new File([xml],"PRIVATE_FIXTURE.xml",{type:"application/xml"}));
  assert.equal(ok.invoice?.total,48000000);
  const review = await extractDocument(new File(["%PDF-1.7"],"PRIVATE_FIXTURE.pdf",{type:"application/pdf"}));
  assert.equal(review.invoice,null);
  assert.ok(review.issues.length > 0);
  assert.equal(calls.mock.callCount(),0);
});

test("El límite local produce 429 sin disparar más consultas ni devolver importes", async t => {
  shared(t);
  let release!: () => void;
  const ready = new Promise<void>(resolve => {release = resolve;});
  const calls = t.mock.method(globalThis, "fetch", async () => {
    await ready;
    return Response.json(fixture);
  });
  // Keep twelve requests to the in-memory fixture pending. No network is involved.
  const pending = Array.from({length:12},()=>stats.GET(req("q=agua")));
  try {
    for (const [route,prefix] of routes) {
      const response = await route.GET(req(prefix+"q=salud"));
      assert.equal(response.status,429);
      assert.ok(Number(response.headers.get("Retry-After")) > 0);
      assert.doesNotMatch(await response.text(),/summary|territories|record|PRIVATE_FIXTURE/);
    }
    assert.equal(calls.mock.callCount(),12);
  } finally {
    release();
    await Promise.all(pending);
  }
});
