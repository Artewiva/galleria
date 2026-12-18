import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { listGalleries } from "@/lib/galleries";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Il titolo è obbligatorio").max(120),
  description: z.string().trim().max(2000).optional().default(""),
});

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  return Response.json({ galleries: await listGalleries() });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Dati non validi" }, { status: 400 });
  }
  const [created] = await db
    .insert(galleries)
    .values({ title: parsed.data.title, description: parsed.data.description })
    .returning({ id: galleries.id });
  return Response.json({ id: created.id }, { status: 201 });
}
