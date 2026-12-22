import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import {
  buildUnlockCookieHeader,
  hasGalleryAccessFromRequest,
  isGalleryProtected,
  verifyGalleryPassword,
} from "@/lib/galleryAuth";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const unlockSchema = z.object({
  password: z.string().min(1, "Inserisci la password").max(128),
});

async function parseId(ctx: Ctx) {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function POST(request: Request, ctx: Ctx) {
  const id = await parseId(ctx);
  if (!id) return Response.json({ error: "ID non valido" }, { status: 400 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();

  const [gallery] = await db
    .select({ id: galleries.id, passwordHash: galleries.passwordHash })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!gallery) return Response.json({ error: "Galleria non trovata" }, { status: 404 });

  if (!isGalleryProtected(gallery.passwordHash)) {
    return Response.json({ ok: true, isProtected: false });
  }

  const body = await request.json().catch(() => null);
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) {
    // Se il cookie è già valido non serve rimandare la password.
    if (hasGalleryAccessFromRequest(request, gallery.id, gallery.passwordHash)) {
      return Response.json({ ok: true, isProtected: true });
    }
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Inserisci la password" }, { status: 400 });
  }

  if (!verifyGalleryPassword(parsed.data.password, gallery.passwordHash)) {
    return Response.json(
      { error: "Password non corretta. Riprova." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  headers.append("Set-Cookie", buildUnlockCookieHeader(request, gallery.id, gallery.passwordHash!));
  return Response.json({ ok: true, isProtected: true }, { headers });
}
