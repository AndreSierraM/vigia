// Preloaded exclusively in the test's isolated Next process. No remote fetch.
import { readFileSync } from "node:fs";
const data = readFileSync(new URL("./privacy-stats.json",import.meta.url),"utf8");
const local = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return local(input, init);
  if (url.origin === "https://clickhouse.usecroma.com" && url.pathname === "/api/stats" &&
      ["", "?q=agua"].includes(url.search) && request.method === "GET" &&
      !request.headers.has("cookie") && !request.headers.has("authorization")) {
    return new Response(data,{headers:{"Content-Type":"application/json"}});
  }
  // Next's own version check is not a Vigía request. Refuse it offline.
  if (url.href === "https://registry.npmjs.org/-/package/next/dist-tags") return new Response(null,{status:503});
  console.error("PILOT_BLOCKED_REMOTE");
  throw Error("Solo se permite la fuente simulada");
};
