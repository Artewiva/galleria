import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { getGalleryDetail } from "@/lib/galleries";
import { musicUrlError } from "@/lib/music";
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
  // Oltre a `http(s)://`, l'URL deve puntare al file audio vero e proprio:
  // gli indirizzi delle pagine (Pixabay, YouTube, Spotify…) non suonano.
  const urlError = parsed.data.musicUrl ? musicUrlError(parsed.data.musicUrl) : null;
  if (urlError) return Response.json({ error: urlError }, { status: 400 });

  await ensureSchema();

  // Solo i campi davvero presenti nel payload: un `musicUrl` esplicito (anche
  // vuoto, cioè "rimuovi musica") sostituisce il file caricato, e inviare la
  // stringa vuota azzera entrambe le sorgenti. Modifiche a titolo/descrizione
  // non toccano la colonna sonora.
  const updates: Partial<typeof galleries.$inferInsert> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.musicTitle !== undefined) updates.musicTitle = parsed.data.musicTitle;
  if (parsed.data.musicUrl !== undefined) {
    updates.musicUrl = parsed.data.musicUrl;
    updates.musicData = null;
    updates.musicMime = "";
  }

  if (Object.keys(updates).length > 0) {
    await db.update(galleries).set(updates).where(eq(galleries.id, id));
  }
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await db.delete(galleries).where(eq(galleries.id, id));
  return Response.json({ ok: true });
}
