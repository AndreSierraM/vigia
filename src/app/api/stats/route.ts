import { stats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await stats());
  } catch (error) {
    console.error(error);
    return Response.json({ error: "ClickHouse no responde o las tablas no existen." }, { status: 503 });
  }
}
