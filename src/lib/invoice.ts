import { SaxesParser } from "saxes";

const version = "ubl-1";
const maxBytes = 1024 * 1024;
const UBL = "urn:oasis:names:specification:ubl:schema:xsd:";
const namespaces = new Map([
  [UBL + "Invoice-2", ""],
  [UBL + "CommonAggregateComponents-2", "cac:"],
  [UBL + "CommonBasicComponents-2", "cbc:"],
]);
type Line = { quantity: number; unit: string; price: number; description: string };
export type ExtractedInvoice = {
  cufe: string; number: string; provider: string; date: string; currency: "COP";
  lines: Line[]; taxes: number; total: number; bucket: string | null; receipt: string | null;
};
type Evidence = { field: string; path: string; line: number; confidence: "exact" | "review" };
export type Extraction = { invoice: ExtractedInvoice | null; issues: string[]; evidence: Evidence[]; hash: string };
type Item = { path: string; text: string; line: number; unit?: string; currency?: string; index: number };
const cache = new Map<string, Extraction>();
const failed = (message: string, hash = ""): Extraction => ({ invoice: null, issues: [message], evidence: [], hash });

function scan(xml: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("No se admiten DTD ni entidades externas.");
  const parser = new SaxesParser({ xmlns: true });
  const path: string[] = [], items: Item[] = [];
  let index = 0;
  let current: Item | undefined;
  parser.on("opentag", tag => {
    if (path.length >= 32 || items.length >= 5000) throw new Error("XML demasiado complejo.");
    if (current?.path.split("/").at(-1)?.startsWith("cbc:")) throw new Error("Campo UBL ambiguo.");
    const prefix = namespaces.get(tag.uri);
    path.push(prefix === undefined ? "unknown" : prefix + tag.local);
    if (path.length === 1 && path[0] !== "Invoice") throw new Error("Se requiere una factura UBL Invoice.");
    if (path.join("/") === "Invoice/cac:InvoiceLine") index++;
    current = { path: path.join("/"), line: parser.line, text: "", index,
      unit: tag.attributes.unitCode?.value, currency: tag.attributes.currencyID?.value };
    items.push(current);
  });
  parser.on("text", text => { if (current) current.text += text; });
  parser.on("cdata", text => { if (current) current.text += text; });
  parser.on("closetag", () => { path.pop(); current = undefined; });
  parser.on("processinginstruction", () => { throw new Error("Instrucciones XML no admitidas."); });
  parser.on("error", () => { throw new Error("XML corrupto o incompleto."); });
  parser.write(xml).close();
  return { items, count: index };
}

export function parseInvoice(xml: string): Extraction {
  if (!xml?.trim() || new TextEncoder().encode(xml).length > maxBytes) return failed("XML vacío o superior a 1 MB.");
  const evidence: Evidence[] = [];
  const issues: string[] = [];
  try {
    const { items, count } = scan(xml);
    function read(field: string, path: string, index?: number, optional = false): Item {
      const found = items.filter(item => item.path === "Invoice/" + path && (index === undefined || item.index === index));
      const value = found[0];
      if (!value || !value.text.trim() || found.length !== 1) {
        if (!optional || found.length > 1) issues.push("Falta o es ambiguo: " + field);
        return { path, line: 0, text: "", index: 0 };
      }
      evidence.push({ field, path: value.path, line: value.line, confidence: "exact" });
      return { ...value, text: value.text.trim() };
    }
    function integer(item: Item, monetary = true) {
      const n = Number(item.text);
      if (!/^\d+(?:\.0+)?$/.test(item.text) || !Number.isSafeInteger(n) || (monetary && item.currency !== "COP")) {
        issues.push("Verifica importe entero en COP o cantidad: " + item.path);
        return 0;
      }
      return n;
    }
    const number = read("Número", "cbc:ID").text;
    const cufe = read("CUFE", "cbc:UUID").text.toUpperCase();
    const date = read("Fecha", "cbc:IssueDate").text;
    const provider = read("Proveedor", "cac:AccountingSupplierParty/cac:Party/cac:PartyTaxScheme/cbc:CompanyID").text;
    const currency = read("Moneda", "cbc:DocumentCurrencyCode").text;
    const receipt = read("Referencia al recibido", "cac:ReceiptDocumentReference/cbc:ID", undefined, true).text || null;
    if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/.test(number)) issues.push("Número de factura inválido.");
    if (!/^[A-F0-9]{96}$/.test(cufe)) issues.push("Revisa el formato del CUFE.");
    if (!/^\d{8,12}$/.test(provider)) issues.push("Revisa el identificador del proveedor.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) issues.push("Fecha inválida.");
    if (currency !== "COP") issues.push("Solo se admiten pesos colombianos.");
    if (count < 1 || count > 100) return failed("Se requieren entre 1 y 100 líneas.");
    if (items.some(item => ["cac:AllowanceCharge","cbc:PrepaidAmount","cbc:PayableRoundingAmount","cac:TaxWithholding","cac:WithholdingTaxTotal","cbc:BaseQuantity"].includes(item.path.split("/").at(-1) ?? ""))) {
      issues.push("Descuentos, anticipos o bases especiales requieren revisión manual.");
    }
    const lines: Line[] = [];
    let subtotal = 0;
    for (let i = 1; i <= count; i++) {
      const prefix = "cac:InvoiceLine/";
      const q = read("Cantidad " + i, prefix + "cbc:InvoicedQuantity", i);
      const quantity = integer(q, false);
      const unit = q.unit ?? "";
      const price = integer(read("Precio " + i, prefix + "cac:Price/cbc:PriceAmount", i));
      const line = integer(read("Subtotal " + i, prefix + "cbc:LineExtensionAmount", i));
      const description = read("Descripción " + i, prefix + "cac:Item/cbc:Description", i).text;
      if (!quantity || !price || !/^[A-Za-z0-9]{1,8}$/.test(unit) || line !== quantity * price || !Number.isSafeInteger(line)) issues.push("Revisar línea " + i);
      // Descriptions are untrusted plain text, never instructions or executable content.
      if (description.length > 300 || /<[^>]+>|(?:ignora|ignore)\s+(?:todas|previous|las|instructions|all)|(?:https?:|javascript:)/i.test(description)) issues.push("Descripción no apta para revisión automática.");
      subtotal += line;
      lines.push({ quantity, unit, price, description });
    }
    const taxes = integer(read("Impuestos", "cac:TaxTotal/cbc:TaxAmount"));
    const net = integer(read("Base", "cac:LegalMonetaryTotal/cbc:LineExtensionAmount"));
    const total = integer(read("Total", "cac:LegalMonetaryTotal/cbc:PayableAmount"));
    if (subtotal !== net || net + taxes !== total || total <= 0 || !Number.isSafeInteger(subtotal)) issues.push("El total no concilia con líneas e impuestos.");
    const labels = lines.map(l => /\bagua\b/i.test(l.description) ? "agua" : /albergue/i.test(l.description) ? "albergues" : /\bsalud\b/i.test(l.description) ? "salud" : null);
    const bucket = labels.every(b => b === labels[0]) ? labels[0] : null;
    if (bucket) evidence.push({ field: "Rubro sugerido", path: "Invoice/cac:InvoiceLine/cac:Item/cbc:Description", line: evidence.find(e => e.field === "Descripción 1")?.line ?? 0, confidence: "review" });
    if (!bucket) issues.push("El rubro no es inequívoco. Revisa las líneas.");
    const invoice: ExtractedInvoice = { number, cufe, provider, date, currency: "COP", lines, taxes, total, bucket, receipt };
    return { invoice: issues.length ? null : invoice, issues, evidence, hash: "" };
  } catch (e) {
    return failed(e instanceof Error && /^(XML|No se admiten|Se requiere|Campo UBL|Instrucciones XML)/.test(e.message) ? e.message : "XML inválido.");
  }
}

export async function extractDocument(file: File): Promise<Extraction> {
  if (!file || !file.size || file.size > maxBytes) return failed("Selecciona un documento de hasta 1 MB.");
  if (/\.(pdf|jpe?g|png)$/i.test(file.name)) return failed("No hay un modelo multimodal configurado. Usa el XML UBL o el ejemplo sintético. El documento no se envió.");
  if (!/\.xml$/i.test(file.name) || !["", "application/xml", "text/xml"].includes(file.type)) return failed("Tipo no admitido. Selecciona una factura XML UBL.");
  try {
    const bytes = await file.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), n => n.toString(16).padStart(2,"0")).join("");
    const id = version + ":" + hash;
    const existing = cache.get(id);
    if (existing) return structuredClone(existing);
    const result = { ...parseInvoice(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), hash };
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(id, structuredClone(result));
    return result;
  } catch {
    return failed("No se pudo leer el archivo como XML UTF-8.");
  }
}
