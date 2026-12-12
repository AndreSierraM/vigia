import { contractNetwork } from "@/lib/contract-network-server";
import { Busy } from "@/lib/aggregate-cache";
import { dataSource } from "@/lib/observatory";
import { dossierContext, selectedContract } from "@/lib/dossier-context";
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
    const filters = preparedFilters(params);
    const data = await loadStats(filters);
    const record = await selectedContract(id, data, filters);
    if (!record) return Response.json({error:"El expediente no está disponible con estos filtros.",source},{status:404,headers});
    const metadata = sourceMetadata(data);
    const [{ supplier, investigation },network] = await Promise.all([dossierContext(record.id,metadata.simulated),metadata.simulated?Promise.resolve(null):contractNetwork(record.id).catch(()=>null)]);
    const detail = dossier(record,investigation?.asOf ?? supplier?.asOf ?? metadata.consultedAt,supplier?.sanctions,investigation);
    return Response.json({...metadata,...detail,supplier,investigation,network},{headers:{...headers,"X-Vigia-Cache":data.cache.state}});
  } catch (error) {
    if (error instanceof Busy) return Response.json({error:"Demasiadas consultas. Reintenta en unos segundos.",source},{status:429,headers:{...headers,"Retry-After":"5"}});
    return Response.json({error:"La fuente no está disponible. Vuelve a consultar.",source},{status:503,headers});
  }
}
