import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries, photos } from "@/db/schema";
import {
  hasGalleryAccessFromRequest,
  isGalleryProtected,
  lockedGalleryResponse,
} from "@/lib/galleryAuth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) return new Response("Not found", { status: 404 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [photo] = await db
    .select({
      data: photos.data,
      mime: photos.mime,
      galleryId: galleries.id,
      galleryTitle: galleries.title,
      passwordHash: galleries.passwordHash,
    })
    .from(photos)
    .innerJoin(galleries, eq(photos.galleryId, galleries.id))
    .where(eq(photos.id, id))
    .limit(1);
  if (!photo) return new Response("Not found", { status: 404 });

  if (!hasGalleryAccessFromRequest(request, photo.galleryId, photo.passwordHash)) {
    return lockedGalleryResponse({ id: photo.galleryId, title: photo.galleryTitle });
  }

  const protectedGallery = isGalleryProtected(photo.passwordHash);
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": protectedGallery
        ? "private, no-cache"
        : "public, max-age=31536000, immutable",
    },
  });
}
