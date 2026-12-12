/** Text is evidence for review, never proof of eligibility for an emergency budget. */
export const eventCatalog = {
  quake2026: {
    id: "co-2026-08-10-sismo",
    since: "2026-08-10",
    asOf: "2026-12-12",
    // Verified pilot, NOT the full list of departments in the declaration.
    pilotDepartments: ["27"],
    source: "https://www.presidencia.gov.co/prensa/Paginas/Gobierno-Nacional-declaro-oficialmente-la-emergencia-economica-social-260820.aspx",
    challenge: "https://hack.usecroma.com/retos/gasto-de-la-emergencia",
  },
} as const;
export const emergencyLabels = {
  confirmed: "Confirmado por documento",
  probable: "Vínculo probable",
  undetermined: "Sin determinar",
  unrelated: "Ajeno al evento",
} as const;
export type EmergencyStatus = keyof typeof emergencyLabels;
type Input = {
  object?: string | null; justification?: string | null; signDate?: string | null;
  legacySignal?: boolean | null; source?: string | null;
  // Supplied only after a human has matched this record to the specific event in a document.
  reviewedDocument?: { eventId: string; source: string; locator: string };
};

export function classifyEmergency(input: Input) {
  const event = eventCatalog.quake2026;
  const text = [input.object, input.justification].filter(Boolean).join(" ").normalize("NFD")
    .replace(/\p{M}/gu, "").replace(/\s+/g, " ").toLowerCase();
  const date = input.signDate?.slice(0, 10);
  const valid = !!date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date;
  const doc = input.reviewedDocument;
  const decision = (status: EmergencyStatus, reason: string, evidence: string[], source = input.source) => ({
    status, reason, evidence, source: source || null, legacySignal: input.legacySignal ?? null,
    eventId: event.id, version: "event-rules-1.1-provisional",
  });
  if (doc?.eventId === event.id && doc.locator.trim() && /^https:\/\/[^\s]+$/i.test(doc.source)) {
    return decision("confirmed", "Vínculo revisado en documento.", [doc.locator], doc.source);
  }
  const negative = text.match(/\b(simulacros?|simulacion de sismo|programa de alimentacion escolar|urgencias hospitalarias|servicios generales de salud|emergencia (?:ambiental y )?sanitaria|por (?:la )?inundacion subita|por ola invernal|emergencia por (?:inundacion|incendio|sequia|lluvias))\b/);
  const earthquake = text.match(/\b(sismos?|terremotos?|movimiento telurico|movimiento sismico|evento sismico|damnificados por el temblor)\b/);
  const explicit = text.match(/\b(10 (?:de )?agosto (?:de |del )?2026|10[/.-]0?8[/.-]2026|2026-08-10)\b/);
  const decree = text.match(/\bdecreto (?:n[oº.]? ?)?1261 (?:de )?2026\b/);
  const response = text.match(/\b(reconstruccion|damnificad[oa]s?|ayuda humanitaria|albergues?|atencion de la emergencia|plan de accion especifico|rehabilitacion|atencion del desastre)\b/);
  if (negative && !decree && !(earthquake && (explicit || response))) {
    return decision("unrelated", "Contexto diferente del desastre.", [negative[0]]);
  }
  if (valid && date < event.since) return decision("unrelated", "Firma anterior al sismo; revisar modificaciones por separado.", [date]);
  if (!valid || date > event.asOf) return decision("undetermined", "Fecha ausente, inválida o fuera del corte verificado.", []);
  if (negative) return decision("undetermined", "Evidencia contradictoria; revisar documento.", [negative[0]]);
  if (decree || (earthquake && (explicit || response))) {
    const evidence = [decree, earthquake, explicit, response].flatMap(m => m ? [m[0]] : []);
    return decision("probable", "El texto vincula el evento o su respuesta; falta soporte revisado.", evidence);
  }
  return decision("undetermined", "La fecha, la sede o una mención genérica no acreditan el vínculo.",
    [earthquake, response].flatMap(m => m ? [m[0]] : []));
}
