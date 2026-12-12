// Run locally from the project root. No deployed target, network origin, credential or paid lookup.
import assert from "node:assert/strict";
import { spawn,execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const site = "http://127.0.0.1:3185";
const baseline = process.argv.includes("--baseline");
const base = await mkdtemp(join(tmpdir(),"vigia-money-"));
const forbidden = /PRIVATE_FIXTURE|example\.invalid|000000099|provider_document|DOC_CANARY|AUTH_CANARY|PERSON_CANARY|000000123456789|(?:d1ce){16}|SIM-001|<Invoice|BLOCKED_REMOTE_FETCH/i;
const safe = text => assert.ok(!forbidden.test(text),"Datos no publicables o petición externa en el gate");
let server, browser, logs="";
try {
  const names=["src","public","tsconfig.json","package.json","next.config.ts","postcss.config.mjs"];
  if(baseline){
    const files=execFileSync("git",["archive","0fa4ade",...names],{maxBuffer:20*1024*1024});
    execFileSync("tar",["xf","-","-C",base],{input:files});
  }else for(const name of names) await cp(name, join(base,name),{recursive:true});
  await symlink(resolve("node_modules"),join(base,"node_modules"),"dir");
  assert.equal(await fetch(site,{signal:AbortSignal.timeout(500)}).then(()=>true,()=>false),false,"Puerto ocupado");
  const preload = new URL("../tests/fixtures/financial-origin.mjs",import.meta.url);
  const fontMock = join(base,"fonts.cjs");
  await writeFile(fontMock,`module.exports = new Proxy({},{get:()=> "@font-face {font-family:'VigiaTest'; src:local('Arial');}"});`);
  const next=(...args)=>{
    const child=spawn(process.execPath,["node_modules/next/dist/bin/next",...args],{
      cwd:base,env:{PATH:process.env.PATH,HOME:base,NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontMock,
      NEXT_TELEMETRY_DISABLED:"1",NODE_OPTIONS:"--import="+preload.href},stdio:["ignore","pipe","pipe"]});
    for (const stream of [child.stdout,child.stderr]) stream.on("data",chunk=>{logs+=String(chunk);});
    return child;
  };
  const build=next("build","--webpack");
  const [exit]=await once(build,"exit");
  safe(logs);
  if(exit!==0) throw Error(logs.slice(-1400));
  server=next("start","-H","127.0.0.1","-p","3185");
  for(let i=0;i<100;i++){
    assert.equal(server.exitCode,null);
    if(await fetch(site+"/api/stats").then(async r=>r.ok && (await r.json()).largest.length===6,()=>false)) break;
    if(i===99)throw Error("Origen de pruebas no disponible");
    await wait(100);
  }
  const fetches=()=>(logs.match(/LOCAL_STATS_FETCH/g)??[]).length;
  browser=await chromium.launch({executablePath:process.env.VIGIA_CHROMIUM||"/usr/bin/chromium",
    args:["--disable-background-networking"]});
  for(const width of [1440,390]) {
    const page=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:"reduce",serviceWorkers:"block"});
    page.setDefaultTimeout(8000);
    let invalid=0, rsc=0;
    const consoleLines=[], errors=[], responses=[];
    page.on("pageerror",e=>errors.push(e.name));
    page.on("console",e=>consoleLines.push(e.text()));
    await page.route("**/*",async route=>{
      const request=route.request();
      const url=new URL(request.url());
      if(["data:","blob:"].includes(url.protocol))return route.continue();
      if(url.origin!==site || forbidden.test(decodeURIComponent(url.href)+" "+(request.postData()||""))){
        invalid++;return route.abort();
      }
      return route.continue();
    });
    page.on("response",r=>{
      const type=r.headers()["content-type"]||"";
      if(!r.ok()||!/text\/(x-component|html)|application\/json/.test(type))return;
      responses.push(r.text().then(text=>{if(type.includes("x-component"))rsc++;return forbidden.test(text);},()=>true));
    });
    const doc=page.locator("#expediente");
    const navigate=async id=>{
      await page.goto(site+"/?id=secop_ii:CO1.PCCNTR."+id);
      await doc.waitFor();
    };
    const open=async()=>doc.locator("summary").filter({hasText:/Seguir el dinero|Explorar relaciones documentadas/}).press("Enter");
    const js=()=>page.evaluate(()=>performance.getEntriesByType("resource").filter(r=>/\.js(\?|$)/.test(r.name)).reduce((n,r)=>n+r.decodedBodySize,0));
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"desborde horizontal");
    const graph=page.getByRole("region",{name:"Red de contratación"});
    const inspector=page.getByLabel("Detalle de la selección");
    const key=async name=>graph.getByRole("button",{name}).press("Enter");
    await page.goto(site+"/?panel=expedientes");
    const item=page.locator("#hallazgos article").filter({hasText:"CO1.PCCNTR.9851042"});
    await item.getByText(/499\.999\.946/).waitFor();
    await item.getByRole("link",{name:/Ver expediente/}).press("Enter");
    await doc.waitFor();
    await page.waitForLoadState("networkidle");
    assert.equal(await graph.count(),0);
    const before=await js();
    const count=fetches();
    await open();
    if(baseline) await page.getByRole("group",{name:/Grafo de contratos/}).waitFor();
    else await graph.waitFor();
    await page.waitForLoadState("networkidle");
    const added=(await js())-before;
    assert.ok(added>0,"No se detectó carga diferida");
    await fit();
    console.log(baseline?"baseline":"candidate",width,{before,added});
    if(!baseline){
      await inspector.getByText(/499\.999\.946/).first().waitFor();
      await inspector.getByText("Contrastar con Datos Abiertos").press("Enter");
      assert.match(await inspector.innerText(),/No demuestra ausencia de pagos/);
      await key(/^Ver vínculo: .*contrata/);
      await key(/^Explorar entidad:/);
      await key("Ver contrato CO1.PCCNTR.10248403");
      await inspector.getByText(/8\.865\.756\.205/).first().waitFor();
      assert.doesNotMatch(await inspector.innerText(),/499\.999\.946/);
      assert.match(await graph.innerText(),/Comparten entidad/);
      await fit();
      await key("Volver al origen");
      await inspector.getByText(/499\.999\.946/).first().waitFor();
      assert.ok(await graph.locator("h3").first().evaluate(n=>document.activeElement===n));
      if(width===1440){await key("Ver lista");await key("Ver red");}
      await key(/^Explorar proveedor:/);
      await graph.getByLabel("Relación",{exact:true}).selectOption("profile");
      await key("Ver contrato 10-11-308543-383185");
      assert.doesNotMatch(await inspector.innerText(),/499\.999\.946|8\.865\.756\.205/);
      assert.equal(await inspector.locator('a[href*="?id="]').count(),0);
      await key("Volver al origen");
      assert.equal(fetches(),count,"La selección local no debe invocar al origen");
      const [file]=await Promise.all([page.waitForEvent("download"),doc.getByRole("link",{name:/Descargar ficha JSON/}).click()]);
      const raw=await readFile(await file.path(),"utf8");
      safe(raw);
      const dto=JSON.parse(raw);
      const own=dto.network.nodes.find(n=>n.id===dto.record.id);
      assert.equal(own.finance.reported.contracted,"499999946.00");
      assert.equal(own.finance.cut.asOf,dto.investigation.asOf);
      assert.equal(own.finance.movements?.length??0,0);
      await page.emulateMedia({media:"print"});
      safe(await page.locator("body").innerText());
      assert.match(await doc.innerText(),/499\.999\.946/);
      await page.emulateMedia({media:"screen"});
      await navigate("10216115&red=1");
      await graph.waitFor();
      assert.match(await graph.innerText(),/identidad no resuelta/i);
      await fit();
      await navigate("10236930");await open();
      await key(/^Explorar proveedor:/);await key("Mostrar más");
      assert.equal(await graph.getByRole("button",{name:/^Ver contrato /}).count(),6);
      await navigate("00001");await open();
      await doc.getByText(/Sin relaciones documentadas/).waitFor();
      assert.equal(await graph.count(),0);
    }
    await fit();
    safe(consoleLines.join("\n"));safe(logs);
    assert.equal(invalid,0);
    assert.deepEqual(errors,[]);
    assert.ok(!(await Promise.all(responses)).some(Boolean),"HTML/RSC/JSON no disponible o con datos no publicables");
    assert.ok(rsc>0);
    console.log("PASS",width,{rsc});
    await page.close();
  }
} finally {
  await browser?.close();
  if(server && server.exitCode===null) {
    const stopped=once(server,"exit");
    server.kill("SIGTERM");
    await stopped;
  }
  await rm(base,{recursive:true,force:true});
}
