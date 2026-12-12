import { Busy } from "@/lib/aggregate-cache";
import { dataSource } from "@/lib/observatory";
import { filterError, loadStats, preparedFilters, publicStatsDto } from "@/app/data";

export async function GET(request: Request) {
  const source = dataSource();
  const params = new URL(request.url).searchParams;
  const headers = { "X-Data-Source": source, "Cache-Control":"private, no-store" };
  const invalid = filterError(params);
  if (invalid) return Response.json({error:invalid,source}, {status:400,headers});
  try {
    const data = await loadStats(preparedFilters(params));
    return Response.json(publicStatsDto(data), { headers:{...headers,"X-Vigia-Cache":data.cache.state} });
  } catch (error) {
    if (error instanceof Busy) return Response.json({error:"Demasiadas consultas. Reintenta en unos segundos.",source},{status:429,headers:{...headers,"Retry-After":"5"}});
    return Response.json({ error: "No pudimos consultar la fuente en este momento.", source }, { status: 503, headers });
  }
}
