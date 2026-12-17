import { databaseUnavailableResponse, db, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { getGalleryDetail } from "@/lib/galleries";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function parseId(ctx: Ctx) {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(_req: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const gallery = await getGalleryDetail(id);
  if (!gallery) return Response.json({ error: "Galleria non trovata" }, { status: 404 });
  return Response.json({ gallery });
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  musicUrl: z.string().trim().max(2000).optional(),
  musicTitle: z.string().trim().max(200).optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Dati non validi" }, { status: 400 });
  }
  if (parsed.data.musicUrl && !/^https?:\/\//i.test(parsed.data.musicUrl)) {
    return Response.json({ error: "L'URL della musica deve iniziare con http:// o https://" }, { status: 400 });
  }

  await db.update(galleries).set(parsed.data).where(eq(galleries.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await db.delete(galleries).where(eq(galleries.id, id));
  return Response.json({ ok: true });
}
