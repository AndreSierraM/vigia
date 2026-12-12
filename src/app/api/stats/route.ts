import { parseFilters } from "@/lib/filters";
import { stats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return Response.json(await stats(parseFilters(new URL(request.url).searchParams)));
  } catch (error) {
    console.error(error);
    return Response.json({ error: "ClickHouse no responde o las tablas no existen." }, { status: 503 });
  }
}
