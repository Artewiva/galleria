import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { getGalleryDetail } from "@/lib/galleries";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  buildClearUnlockCookieHeader,
  buildUnlockCookieHeader,
  hasGalleryAccessFromRequest,
  hashGalleryPassword,
  lockedGalleryResponse,
} from "@/lib/galleryAuth";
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

export async function GET(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [access] = await db
    .select({ id: galleries.id, title: galleries.title, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!access) return Response.json({ error: "Galleria non trovata" }, { status: 404 });

  if (!hasGalleryAccessFromRequest(request, access.id, access.passwordHash)) {
    return lockedGalleryResponse({ id: access.id, title: access.title });
  }

  const gallery = await getGalleryDetail(id);
  if (!gallery) return Response.json({ error: "Galleria non trovata" }, { status: 404 });
  return Response.json({ gallery }, { headers: { "Cache-Control": "private, no-store" } });
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  musicUrl: z.string().trim().max(2000).optional(),
  musicTitle: z.string().trim().max(200).optional(),
  // `null` o `""` rimuove la password; una stringa non vuota la imposta/cambia.
  password: z
    .union([
      z.string().max(MAX_PASSWORD_LENGTH, `La password non può superare ${MAX_PASSWORD_LENGTH} caratteri`),
      z.null(),
    ])
    .optional(),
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

  if (
    typeof parsed.data.password === "string" &&
    parsed.data.password.length > 0 &&
    parsed.data.password.length < MIN_PASSWORD_LENGTH
  ) {
    return Response.json(
      { error: `La password deve avere almeno ${MIN_PASSWORD_LENGTH} caratteri` },
      { status: 400 },
    );
  }

  await ensureSchema();

  const [existing] = await db
    .select({ id: galleries.id, title: galleries.title, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!existing) return Response.json({ error: "Galleria non trovata" }, { status: 404 });

  if (!hasGalleryAccessFromRequest(request, existing.id, existing.passwordHash)) {
    return lockedGalleryResponse({ id: existing.id, title: existing.title });
  }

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

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  let nextPasswordHash: string | null | undefined;
  if (parsed.data.password !== undefined) {
    if (parsed.data.password === null || parsed.data.password === "") {
      updates.passwordHash = null;
      nextPasswordHash = null;
    } else {
      const hashed = hashGalleryPassword(parsed.data.password);
      updates.passwordHash = hashed;
      nextPasswordHash = hashed;
    }
  }

  if (Object.keys(updates).length > 0) {
    await db.update(galleries).set(updates).where(eq(galleries.id, id));
  }

  // Aggiorna il cookie di sblocco in modo che chi ha appena impostato o
  // cambiato la password non resti chiuso fuori immediatamente.
  if (nextPasswordHash === null) {
    headers.append("Set-Cookie", buildClearUnlockCookieHeader(request, id));
  } else if (typeof nextPasswordHash === "string") {
    headers.append("Set-Cookie", buildUnlockCookieHeader(request, id, nextPasswordHash));
  }

  return Response.json(
    {
      ok: true,
      ...(nextPasswordHash !== undefined ? { isProtected: Boolean(nextPasswordHash) } : {}),
    },
    { headers },
  );
}

export async function DELETE(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [existing] = await db
    .select({ id: galleries.id, title: galleries.title, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!existing) return Response.json({ error: "Galleria non trovata" }, { status: 404 });

  if (!hasGalleryAccessFromRequest(request, existing.id, existing.passwordHash)) {
    return lockedGalleryResponse({ id: existing.id, title: existing.title });
  }

  await db.delete(galleries).where(eq(galleries.id, id));
  const headers = new Headers();
  headers.append("Set-Cookie", buildClearUnlockCookieHeader(request, id));
  return Response.json({ ok: true }, { headers });
}
