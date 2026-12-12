import { parseFilters } from "@/lib/filters";
import { stats } from "@/lib/queries";

import { publicStats, usesSharedCroma } from "@/lib/public-croma";

export async function GET(request: Request) {
  try {
    const filters = parseFilters(new URL(request.url).searchParams);
    if (usesSharedCroma()) {
      return Response.json(await publicStats(filters), { headers: { "X-Data-Source": "croma-public" } });
    }
    return Response.json(await stats(filters));
  } catch (error) {
    console.error(error);
    return Response.json({ error: usesSharedCroma() ? "Croma no está disponible." : "ClickHouse no responde o las tablas no existen." }, { status: 503 });
  }
}
