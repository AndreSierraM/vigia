// Preloaded exclusively in the test's isolated Next process. No remote fetch.
import { readFileSync } from "node:fs";
const data = readFileSync(new URL("./privacy-stats.json",import.meta.url),"utf8");
const local = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return local(input, init);
  if (url.origin === "https://clickhouse.usecroma.com" && url.pathname === "/api/stats" &&
      ["", "?q=agua", "?municipio=QUIBDO&q=agua","?municipio=QUIBDO"].includes(url.search) && request.method === "GET" &&
      !request.headers.has("cookie") && !request.headers.has("authorization")) {
    const sample = JSON.parse(data);
    if (!url.searchParams.has("municipio")) {
      sample.municipalities.push({...sample.municipalities[0],name:"Istmina",amount:50000,emergency_amount:50000,amount_per_person:0.5});
      for(const row of [sample.summary,sample.weeks[0],sample.modalities[0],sample.providers[0]]) {
        row.amount+=50000; row.contracts+=1;
        if("emergency_amount" in row) row.emergency_amount+=50000;
      }
      sample.summary.direct_amount+=50000;
      sample.summary.emergency_contracts+=1;
    }
    return Response.json(sample);
  }
  // Next's own version check is not a Vigía request. Refuse it offline.
  if (url.href === "https://registry.npmjs.org/-/package/next/dist-tags") return new Response(null,{status:503});
  console.error("PILOT_BLOCKED_REMOTE");
  throw Error("Solo se permite la fuente simulada");
};
