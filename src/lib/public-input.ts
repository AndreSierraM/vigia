// Shared client/server guard. Not an identity detector; warn before submit too.
const address = /\b(?:calle|cll?|carrera|cra|cr|kr|diagonal|dg|transversal|tv|avenida|av|autopista|manzana|mz)\.?\s*\d/iu;
const credential = /\b(?:bearer|authorization|(?:api|private)[ _-]?key|token|password|contraseña|clave|c[uú]fe|rut|c[eé]dula)\b/iu;
const privateNumber = /(?:\d[\s.()/+-]*){6}|[a-f\d]{32}/iu;

export function publicInputError(params: URLSearchParams) {
  for (const field of ["q", "municipio", "modalidad", "emergencia", "id"]) {
    if (params.getAll(field).length > 1 || (params.get(field)?.length ?? 0) > 120) return "Usa un solo valor de hasta 120 caracteres por filtro.";
  }
  if (!["", "1", "0"].includes(params.get("emergencia") ?? "")) return "El filtro de emergencia admite 1 o 0.";
  for (const field of ["q", "municipio", "modalidad"]) {
    const value = (params.get(field) ?? "").normalize("NFKC");
    if (/[@:<>#\\=%]|\p{Cc}|\p{Cf}/u.test(value) || privateNumber.test(value) || address.test(value) || credential.test(value))
      return "Usa términos públicos, sin documentos, direcciones ni datos de contacto.";
  }
  return null;
}

// Keep the public description up to the start of a sensitive segment. Do not
// attempt to infer the length of an address, credential, or associated name.
export function cleaned(text: string) {
  if (typeof text !== "string") return "";
  const value = text.normalize("NFKC").replace(/\p{Cf}/gu, "").trim();
  const start = Math.min(...[address, credential, privateNumber, /(?:^|\s)[^\s@]*@|https?:\/\/|\b(?:contacto|tel[eé]fono|celular|correo)\s*[:=]/iu]
    .map(pattern => pattern.exec(value)?.index ?? value.length));
  return start === value.length ? value : (value.slice(0, start).trimEnd() + " [dato omitido]").trim();
}
