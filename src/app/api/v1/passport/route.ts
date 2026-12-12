import { Busy } from "@/lib/aggregate-cache";
import { dataSource } from "@/lib/observatory";
import { supplierEvidence } from "@/lib/supplier";
import { validReference, filterError, loadStats, preparedFilters, dossier, sourceMetadata } from "@/app/data";

export async function GET(request: Request) {
  const source = dataSource();
  const params = new URL(request.url).searchParams;
  const id = params.get("id")?.trim();
  const headers = { "X-Data-Source": source, "Cache-Control":"private, no-store" };
  const invalid = filterError(params);
  if (invalid || !id || !validReference(id)) {
    return Response.json({error:invalid ?? "Falta una referencia pública válida.",source},{status:400,headers});
  }
  try {
    const data = await loadStats(preparedFilters(params));
    const record = data.largest.find(item => item.id === id);
    if (!record) return Response.json({error:"El expediente no está entre los contratos destacados con estos filtros.",source},{status:404,headers});
    const metadata = sourceMetadata(data);
    const supplier = metadata.simulated ? null : await supplierEvidence(record.id).catch(() => null);
    const detail = dossier(record,supplier?.asOf ?? metadata.consultedAt,supplier?.sanctions);
    return Response.json({...metadata,...detail,supplier},{headers:{...headers,"X-Vigia-Cache":data.cache.state}});
  } catch (error) {
    if (error instanceof Busy) return Response.json({error:"Demasiadas consultas. Reintenta en unos segundos.",source},{status:429,headers:{...headers,"Retry-After":"5"}});
    return Response.json({error:"La fuente no está disponible. Vuelve a consultar.",source},{status:503,headers});
  }
}
