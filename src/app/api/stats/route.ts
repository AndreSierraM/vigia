import { dashboardFilters, dataSource } from "@/lib/observatory";
import { publicStats } from "@/lib/public-croma";
import { stats } from "@/lib/queries";

export async function GET(request: Request) {
  const source = dataSource();
  const headers = { "X-Data-Source": source };
  try {
    const filters = dashboardFilters(new URL(request.url).searchParams);
    const data = await (source === "croma-public" ? publicStats(filters) : stats(filters));
    return Response.json({ ...data, source }, { headers });
  } catch {
    const error = source === "croma-public" ? "Croma no está disponible." : "ClickHouse no responde o las tablas no existen.";
    return Response.json({ error, source }, { status: 503, headers });
  }
}
