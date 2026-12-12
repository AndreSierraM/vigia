import type { EmergencyStatus } from "./emergency";

export type Review = {id: string; label: EmergencyStatus; reason: string};
type Prediction = {id: string; status: EmergencyStatus};
const order: EmergencyStatus[] = ["confirmed", "probable", "undetermined", "unrelated"];

/** Validation of provenance fields, NOT authentication or independent verification. */
export function requireHumanReview(value: {
  kind: string; reviewer: string; reviewedOn: string; sampleDigest: string; labels: Review[];
}, sampleDigest: string) {
  if (value.kind !== "human-reviewed" || !/^[A-Za-z]{1,8}-[0-9]{2}$/.test(value.reviewer) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value.reviewedOn) || !Number.isFinite(Date.parse(value.reviewedOn)) ||
      new Date(value.reviewedOn).toISOString().slice(0,10) !== value.reviewedOn ||
      sampleDigest !== value.sampleDigest || !Array.isArray(value.labels))
    throw Error("Revisión no declarada, muestra distinta o metadatos incompletos.");
  return value.labels;
}

export function evaluateEmergency(labels: Review[], predictions: Prediction[]) {
  const byId = new Map(predictions.map(p => [p.id,p.status]));
  if (!labels.length || byId.size !== predictions.length || labels.length !== byId.size)
    throw Error("Muestra vacía, incompleta o repetida.");
  const matrix = order.map(() => order.map(() => 0));
  let tp = 0, fp = 0, fn = 0, tn = 0, unresolved = 0;
  for (const row of labels) {
    const prediction = byId.get(row.id);
    if (!prediction || !order.includes(prediction) || !order.includes(row.label) || !row.reason?.trim())
      throw Error("Falta etiqueta, evidencia o coincidencia única.");
    byId.delete(row.id);
    const i = order.indexOf(row.label), j = order.indexOf(prediction);
    matrix[i][j]++;
    // Unknown references cannot establish false positives or true negatives.
    if (row.label === "undetermined") unresolved++;
    else if (i < 2) { if (j < 2) tp++; else fn++; }
    else if (j < 2) fp++;
    else tn++;
  }
  return {order,matrix,tp,fp,fn,tn,unresolved,
    precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null};
}
