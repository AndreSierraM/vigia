// Run from the project root. Optional local QA tool, no Playwright in runtime deps.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const site = "http://127.0.0.1:3131";
const base = await mkdtemp(join(tmpdir(),"vigia-pilot-"));
const privateData = /PRIVATE_FIXTURE|example\.invalid|000000099|provider_document|900000001|a1a1a1a1|SIM-001|<Invoice/i;
let server, browser;
try {
  // Never copy credentials or use an existing build/cache. Only synthetic upstream data.
  for (const name of ["src","public","tsconfig.json","package.json","next.config.ts","postcss.config.mjs"])
    await cp(name, join(base,name), {recursive:true});
  await symlink(resolve("node_modules"), join(base,"node_modules"),"dir");
  const portTaken = await fetch(site,{signal:AbortSignal.timeout(500)}).then(()=>true,()=>false);
  assert.equal(portTaken,false,"Puerto 3131 ocupado");
  const preload = new URL("../tests/fixtures/pilot-origin.mjs",import.meta.url);
  const fontMock = join(base,"fonts.cjs");
  await writeFile(fontMock,`module.exports = new Proxy({},{get:()=> "@font-face {font-family:'VigiaTest'; src:local('Arial');}"});`);
  server = spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","-H","127.0.0.1","-p","3131"],{
    cwd:base, env:{PATH:process.env.PATH, HOME:base, NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontMock,
      NEXT_TELEMETRY_DISABLED:"1", NODE_OPTIONS:"--import="+preload.href},
    stdio:["ignore","pipe","pipe"]
  });
  let blocked = 0;
  for (const stream of [server.stdout,server.stderr]) stream.on("data",chunk=>{
    if (String(chunk).includes("PILOT_BLOCKED_REMOTE")) blocked++;
    if (process.env.PILOT_DEBUG) process.stdout.write(chunk);
  });
  for(let i=0;i<100;i++){
    assert.equal(server.exitCode,null);
    if(await fetch(site+"/api/stats?q=agua").then(async r=>r.ok && (await r.json()).largest[0].id.endsWith("00001"),()=>false)) break;
    if (i === 99) throw Error("La fuente sintética no arrancó");
    await wait(100);
  }

  browser = await chromium.launch({executablePath:process.env.VIGIA_CHROMIUM || "/usr/bin/chromium",
    args:["--disable-gpu","--disable-background-networking"]});
  const page = await browser.newPage({ viewport:{width:1280,height:850}, serviceWorkers:"block" });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror",error=>errors.push(error.name + ": " + error.message));
  let invalid = 0;
  const queries = [];
  await page.route("**/*", async route=>{
    const req = route.request();
    const url = new URL(req.url());
    if (["data:","blob:"].includes(url.protocol)) return route.continue();
    if (url.origin !== site || privateData.test(decodeURIComponent(req.url())+" "+(req.postData() || ""))) {
      invalid++; return route.abort();
    }
    if(url.searchParams.has("q")) queries.push(url.searchParams.get("q"));
    return route.continue();
  });
  const download = async target => {
    const [item] = await Promise.all([page.waitForEvent("download"),target.click()]);
    const raw = await readFile(await item.path(),"utf8");
    assert.doesNotMatch(raw,privateData);
    return JSON.parse(raw);
  };
  const btn = name=>page.getByRole("button",{name});
  const press = async name=>btn(name).click();
  const message = async pattern=>page.getByRole("dialog").getByRole("status").filter({hasText:pattern}).first().waitFor();
  const html = await page.goto(site,{timeout:60000});
  assert.equal(html.status(),200);
  assert.ok(!privateData.test(await html.text()), "El HTML inicial expone datos privados del fixture");
  const term = page.getByLabel("Buscar en datos públicos",{exact:true});
  await page.getByRole("region",{name:"Mapa de contratación por sede"}).waitFor();
  await page.locator("svg[role=group],.maplibregl-canvas").first().waitFor({state:"attached"});
  await term.fill("prueba@example.invalid");
  await term.press("Enter");
  await page.locator("#search-error").waitFor();
  assert.equal(page.url(),site+"/");
  await term.fill("agua");
  await term.press("Tab");
  assert.equal(queries.length,0);
  await page.getByRole("button",{name:"Buscar",exact:true}).press("Enter");
  await page.waitForURL(u=>u.searchParams.get("q")==="agua");
  await press(/^Ver Chocó$/);
  await page.waitForURL(u=>u.searchParams.get("mapa")==="27");
  await page.getByRole("link",{name:/Ver expediente/}).first().click();
  const dossier = page.locator("#expediente");
  await dossier.waitFor();
  await page.emulateMedia({media:"print"});
  assert.doesNotMatch(await page.locator("body").innerText(),privateData);
  assert.match(await dossier.innerText(),/Entidad de prueba/);
  await page.emulateMedia({media:"screen"});
  const record = await download(page.getByRole("link",{name:/Descargar ficha JSON/}));
  assert.equal(record.record.id,"secop_ii:CO1.PCCNTR.00001");
  const trigger = btn(/^Verificar compra/).first();
  await trigger.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.getByText("Probar otros controles",{exact:true}).click();
  await press(/Proveedor sin validar/); await message(/Proveedor pendiente/);
  await press(/Reservar.*48 M/); await message(/Reserva registrada/);
  await press(/Intentar otros/); await message(/supera el cupo/);
  await press(/Añadir aporte/); await message(/Aporte adicional/);
  await press(/Intentar otros/); await message(/Reserva registrada/);
  await press(/Retirar aporte/); await page.getByText(/Rubro congelado: agua/).waitFor();
  await press(/Añadir aporte/); await message(/Aporte adicional/);
  await page.getByText("Verificar una factura de prueba",{exact:true}).click();
  await page.locator('input[type="file"]').setInputFiles(resolve("public/factura-simulada.xml"));
  await press(/Confirmar y conciliar/); await message(/Falta recibido/);
  await press(/Repetir factura/); await message(/Factura duplicada/);
  await press(/Autorizar/); await message(/Falta constancia/);
  await press(/Confirmar recibido/); await message(/Recibido registrado/);
  await press(/Autorizar/); await message(/Autorizada en simulación/);
  const history = await download(btn(/Descargar historial JSON/));
  assert.equal(history.simulated,true);
  assert.equal(history.committed,175000000);
  assert.deepEqual(history.invoices,[{amount:48000000,received:true,authorized:true}]);
  assert.equal(history.balances.find(b=>b.id==="agua").available,7000000);
  assert.equal(history.audit.filter(e=>!e.ok).length,4);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.activeElement?.textContent.includes("Verificar compra"));
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=391),true);
  assert(queries.length && queries.every(q=>q==="agua"));
  assert.deepEqual(errors,[]);
  assert.equal(invalid,0,"Intento de transmitir datos del fixture o de acceder a un tercero");
  assert.equal(blocked,0,"Intento de solicitar un origen no permitido");
  console.log("PASS: consulta explícita, mapa, impresión, JSON, proveedor, cupos, XML, 4 rechazos, autorización simulada, teclado y 390 px.");
} finally {
  await browser?.close();
  if(server && server.exitCode===null) {
    const stopped=once(server,"exit");
    server.kill("SIGTERM");
    await stopped;
  }
  await rm(base,{recursive:true,force:true});
}
