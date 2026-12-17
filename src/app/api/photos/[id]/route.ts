import { databaseUnavailableResponse, db, isDatabaseConfigured } from "@/db";
import { photos } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function parseId(ctx: Ctx) {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const patchSchema = z.object({
  caption: z.string().trim().max(200).optional(),
  position: z.number().int().min(0).optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dati non validi" }, { status: 400 });
  await db.update(photos).set(parsed.data).where(eq(photos.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await db.delete(photos).where(eq(photos.id, id));
  return Response.json({ ok: true });
}
