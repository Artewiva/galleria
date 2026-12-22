import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries, photos } from "@/db/schema";
import { hasGalleryAccessFromRequest, lockedGalleryResponse } from "@/lib/galleryAuth";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

// Vercel Functions hanno un limite di 4.5 MB per il body: il margine
// copre multipart/form-data e le immagini vengono restituite da un'altra API.
const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const { id: raw } = await ctx.params;
  const galleryId = Number(raw);
  if (!Number.isInteger(galleryId) || galleryId < 1) {
    return Response.json({ error: "ID non valido" }, { status: 400 });
  }
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [exists] = await db
    .select({ id: galleries.id, title: galleries.title, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, galleryId))
    .limit(1);
  if (!exists) return Response.json({ error: "Galleria non trovata" }, { status: 404 });
  if (!hasGalleryAccessFromRequest(request, exists.id, exists.passwordHash)) {
    return lockedGalleryResponse({ id: exists.id, title: exists.title });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Richiesta non valida" }, { status: 400 });

  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return Response.json({ error: "Nessuna foto selezionata" }, { status: 400 });

  for (const f of files) {
    if (!ALLOWED.includes(f.type)) {
      return Response.json({ error: `Formato non supportato: ${f.name}` }, { status: 400 });
    }
    if (f.size > MAX_BYTES) {
      return Response.json({ error: `${f.name} supera 3 MB (limite per compatibilità con Vercel)` }, { status: 400 });
    }
  }

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${photos.position}), -1)::int` })
    .from(photos)
    .where(eq(photos.galleryId, galleryId));

  const rows = await Promise.all(
    files.map(async (f, i) => ({
      galleryId,
      caption: f.name.replace(/\.[^.]+$/, "").slice(0, 200),
      mime: f.type,
      data: Buffer.from(await f.arrayBuffer()),
      position: max + 1 + i,
    })),
  );

  const inserted = await db.insert(photos).values(rows).returning({ id: photos.id });
  return Response.json({ ids: inserted.map((r) => r.id) }, { status: 201 });
}
