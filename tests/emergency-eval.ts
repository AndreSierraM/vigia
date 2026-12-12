/** Offline only: no remote calls. Never print contract texts or party information. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { classifyEmergency } from "../src/lib/emergency";
import { evaluateEmergency, requireHumanReview, type Review } from "../src/lib/emergency-review";
import assisted from "./fixtures/emergency-assisted.json";

function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function reference(id: string, url: string) {
  if (!/^(secop_i:\d{2}-\d{2}-\d+-\d+|secop_ii:CO1\.PCCNTR\.\d+)$/.test(id))
    throw Error("Clave de muestra inválida.");
  const u = new URL(url);
  const secop1 = id.startsWith("secop_i:");
  const code = u.searchParams.get(secop1 ? "numConstancia" : "noticeUID") ?? "";
  if (secop1 && u.origin === "https://www.contratos.gov.co" && /^\d{2}-\d{2}-\d+$/.test(code))
    return "https://www.contratos.gov.co/consultas/detalleProceso.do?numConstancia=" + code;
  if (!secop1 && u.origin === "https://community.secop.gov.co" && /^CO1\.NTC\.\d+$/.test(code))
    return "https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=" + code + "&isFromPublicArea=True";
  throw Error("No hay referencia segura para el caso.");
}

const [mode, path, reviewPath] = process.argv.slice(2);
if (!path || !["blind", "assisted", "reviewed"].includes(mode))
  throw Error("Usar blind|assisted|reviewed contracts.jsonl [review.json]");
const ids = new Set(assisted.labels.map(r => r.id));
const sample = readFileSync(path,"utf8").trim().split("\n").map(line => JSON.parse(line))
  .filter(r => ids.has(r.id)).map(r => ({
    id:String(r.id), signDate:String(r.sign_date), object:String(r.object ?? ""), source:reference(r.id,r.url),
  })).sort((a,b) => hash(a.id).localeCompare(hash(b.id)));
if (new Set(sample.map(r => r.id)).size !== ids.size || sample.length !== ids.size)
  throw Error("Muestra incompleta o duplicada.");
const sampleDigest = hash(sample);
if (mode === "blind") {
  console.log(JSON.stringify({kind:"", reviewer:"", reviewedOn:"", sampleDigest,
    labels:sample.map(({id, signDate, source}) => ({id, signDate, source, label:"", reason:""}))},null,2));
} else {
  if (mode === "assisted" && sampleDigest !== assisted.sampleDigest) throw Error("Cambió la muestra preanotada.");
  const labels = mode === "assisted" ? assisted.labels as Review[] :
    requireHumanReview(JSON.parse(readFileSync(reviewPath,"utf8")),sampleDigest);
  // No label, linked document or reviewer note enters the feature vector.
  const predictions = sample.map(({id, signDate, object, source}) =>
    ({id,status:classifyEmergency({signDate,object,source}).status}));
  console.log(JSON.stringify({mode, sampleDigest, ...evaluateEmergency(labels,predictions)}));
}
