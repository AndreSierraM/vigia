/* eslint-disable @typescript-eslint/no-require-imports */
// Optional reproducible local benchmark, not a production dependency.
// Requires: system Chromium and Playwright (node scripts/bench-map.cjs).
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { gzipSync } = require("node:zlib");
const { join } = require("node:path");
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.setContent('<svg width="600" height="390" viewBox="0 0 20000 20000"></svg>');
    for (const code of ["co", "27", "05"]) {
      const file = readFileSync(join(__dirname, "../public/territorios", code + ".json"));
      const result = await page.evaluate(async (s) => {
        const svg = document.querySelector("svg");
        const data = JSON.parse(s);
        const times = [];
        for (let i=0;i<30;i++) {
          const start = performance.now();
          svg.replaceChildren();
          for (const f of data.features) {
            const el = document.createElementNS("http://www.w3.org/2000/svg","path");
            el.setAttribute("d", f.d);
            el.setAttribute("fill-rule","evenodd");
            el.setAttribute("fill","#174b40");
            svg.appendChild(el);
          }
          svg.getBBox();
          times.push(performance.now()-start);
        }
        times.sort((a,b) => a-b);
        const elapsed = [];
        for (let i=0;i<60;i++) {
          svg.children[i%data.features.length].setAttribute("fill", i%2 ? "#a1d7ad" : "#2c876e");
          elapsed.push(await new Promise(resolve => requestAnimationFrame(resolve)));
        }
        return { features:data.features.length, p95: +times[28].toFixed(1), fps:+(59000/(elapsed[59]-elapsed[0])).toFixed(1) };
      }, file.toString());
      console.log(code, { ...result, bytes:file.length, gzip:gzipSync(file,{level:9}).length });
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
