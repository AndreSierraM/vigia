import { key } from "./territory";

// The public service accepts only these neutral terms; never forward submitted text verbatim.
export const publicTerms = [
  "agua", "albergue", "ayuda humanitaria", "alimentos", "emergencia", "infraestructura",
  "reconstrucción", "salud", "sismo", "terremoto", "transporte", "vivienda",
];
export function publicTerm(text: string): string | null {
  if (!text) return "";
  if (!/^[\p{L}\p{M} ]+$/u.test(text)) return null;
  return publicTerms.find(term => key(term) === key(text)) ?? null;
}
