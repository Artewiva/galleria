import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { hasGalleryAccessFromRequest, lockedGalleryResponse } from "@/lib/galleryAuth";
import { MAX_MUSIC_BYTES, detectAudioMime, parseByteRange, titleFromFileName } from "@/lib/music";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function parseId(ctx: Ctx) {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Upload del file audio della colonna sonora (multipart, campo `file`, più un
 * campo `title` opzionale). Il file sostituisce l'eventuale URL esterno: è la
 * via affidabile per i brani presi da siti come Pixabay, dove il link "diretto"
 * non è evidente e quello della pagina non è riproducibile.
 */
export async function POST(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [exists] = await db
    .select({ id: galleries.id, title: galleries.title, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!exists) return Response.json({ error: "Galleria non trovata" }, { status: 404 });
  if (!hasGalleryAccessFromRequest(request, exists.id, exists.passwordHash)) {
    return lockedGalleryResponse({ id: exists.id, title: exists.title });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Richiesta non valida" }, { status: 400 });

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Nessun file audio selezionato" }, { status: 400 });
  }
  const mime = detectAudioMime(file.name, file.type);
  if (!mime) {
    return Response.json(
      { error: `Formato non supportato: ${file.name}. Carica un file MP3, OGG, WAV o M4A.` },
      { status: 400 },
    );
  }
  if (file.size > MAX_MUSIC_BYTES) {
    return Response.json(
      {
        error: `${file.name} supera ${MAX_MUSIC_BYTES / (1024 * 1024)} MB: comprimi il file (es. MP3 a 128 kbps) oppure usa un URL diretto a un file audio ospitato altrove.`,
      },
      { status: 400 },
    );
  }

  const titleField = form.get("title");
  const requestedTitle = typeof titleField === "string" ? titleField.trim().slice(0, 200) : "";
  const musicTitle = requestedTitle || titleFromFileName(file.name);

  await db
    .update(galleries)
    .set({
      musicUrl: "",
      musicTitle,
      musicData: Buffer.from(await file.arrayBuffer()),
      musicMime: mime,
    })
    .where(eq(galleries.id, id));

  return Response.json({ ok: true, musicTitle, musicMime: mime });
}

/**
 * Serve il file audio caricato. Supporta le richieste `Range`, che alcuni
 * browser richiedono per caricare/riprodurre un `<audio>` (specie Safari) e
 * per poter cercare nel brano.
 */
export async function GET(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return new Response("Not found", { status: 404 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [row] = await db
    .select({
      id: galleries.id,
      title: galleries.title,
      passwordHash: galleries.passwordHash,
      data: galleries.musicData,
      mime: galleries.musicMime,
    })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  if (!hasGalleryAccessFromRequest(request, row.id, row.passwordHash)) {
    return lockedGalleryResponse({ id: row.id, title: row.title });
  }
  if (!row.data) return new Response("Nessuna musica caricata", { status: 404 });

  const data = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data as unknown as Uint8Array);
  const size = data.length;
  const headers: Record<string, string> = {
    "Content-Type": row.mime || "application/octet-stream",
    "Accept-Ranges": "bytes",
    // Il file può essere sostituito: niente cache lunga/immutabile.
    "Cache-Control": "private, no-cache",
  };

  const range = parseByteRange(request.headers.get("range"), size);
  if (range === false) {
    return new Response(null, {
      status: 416,
      headers: { ...headers, "Content-Range": `bytes */${size}` },
    });
  }
  if (range) {
    const body = data.subarray(range.start, range.end + 1);
    return new Response(new Uint8Array(body), {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
        "Content-Length": String(body.length),
      },
    });
  }

  return new Response(new Uint8Array(data), {
    headers: { ...headers, "Content-Length": String(size) },
  });
}
