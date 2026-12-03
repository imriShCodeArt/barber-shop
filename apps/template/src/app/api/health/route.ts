import { getPrismaClient } from "@barbershop/database";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return Response.json({ ok: true, app: "template", database: "not_configured" });
  }

  try {
    await getPrismaClient().$queryRawUnsafe("SELECT 1");
    return Response.json({ ok: true, app: "template", database: "connected" });
  } catch {
    return Response.json({ ok: true, app: "template", database: "unreachable" });
  }
}
