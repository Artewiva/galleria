import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries, photos } from "@/db/schema";
import { hasGalleryAccessFromRequest, lockedGalleryResponse } from "@/lib/galleryAuth";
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

async function getPhotoGalleryAccess(photoId: number) {
  const [row] = await db
    .select({
      photoId: photos.id,
      galleryId: galleries.id,
      galleryTitle: galleries.title,
      passwordHash: galleries.passwordHash,
    })
    .from(photos)
    .innerJoin(galleries, eq(photos.galleryId, galleries.id))
    .where(eq(photos.id, photoId))
    .limit(1);
  return row ?? null;
}

export async function PATCH(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const access = await getPhotoGalleryAccess(id);
  if (!access) return Response.json({ error: "Foto non trovata" }, { status: 404 });
  if (!hasGalleryAccessFromRequest(request, access.galleryId, access.passwordHash)) {
    return lockedGalleryResponse({ id: access.galleryId, title: access.galleryTitle });
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dati non validi" }, { status: 400 });
  if (Object.keys(parsed.data).length > 0) {
    await db.update(photos).set(parsed.data).where(eq(photos.id, id));
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const access = await getPhotoGalleryAccess(id);
  if (!access) return Response.json({ error: "Foto non trovata" }, { status: 404 });
  if (!hasGalleryAccessFromRequest(request, access.galleryId, access.passwordHash)) {
    return lockedGalleryResponse({ id: access.galleryId, title: access.galleryTitle });
  }

  await db.delete(photos).where(eq(photos.id, id));
  return Response.json({ ok: true });
}
