// Public SECOP IDs + checked-in amounts. All contacts, account data and payloads are synthetic.
import { readFileSync } from "node:fs";
const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const stats = json("./privacy-stats.json");
const capture = json("../../src/lib/public-investigation-capture.json");
const row = stats.largest[0];
stats.largest = [...capture.records.map(r=>({...row,id:r.id,entity:r.entity,
  sign_date:r.signDate,value:Number(r.contracted),
  object:"Fixture de contratación. CUFE " + "d1ce".repeat(24),
  account:"000000123456789", document:"DOC_CANARY", token:"AUTH_CANARY",provider:"PERSON_CANARY",
  url:"https://example.invalid/DOC_CANARY?token=AUTH_CANARY"})),row];
stats.summary.contracts=stats.largest.length;
stats.summary.amount=stats.largest.reduce((n,r)=>n+r.value,0);
stats.summary.last_date="2026-12-02";
const local=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
  const req=new Request(input,init);
  const u=new URL(req.url);
  if (["127.0.0.1","localhost"].includes(u.hostname)) return local(input, init);
  if(u.origin==="https://clickhouse.usecroma.com" && u.pathname==="/api/stats" && !u.search &&
      req.method==="GET" && !req.headers.has("cookie") && !req.headers.has("authorization")){
    console.log("LOCAL_STATS_FETCH");
    return Response.json(stats);
  }
  if (u.href==="https://registry.npmjs.org/-/package/next/dist-tags") return new Response(null,{status:503});
  console.error("BLOCKED_REMOTE_FETCH");
  throw Error("Origen no permitido en QA");
};
