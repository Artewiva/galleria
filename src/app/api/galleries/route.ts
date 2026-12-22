import { databaseUnavailableResponse, db, ensureSchema, isDatabaseConfigured } from "@/db";
import { galleries } from "@/db/schema";
import { listGalleries } from "@/lib/galleries";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  buildUnlockCookieHeader,
  galleryUnlockCookieName,
  hashGalleryPassword,
  readCookieFromHeader,
} from "@/lib/galleryAuth";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Il titolo è obbligatorio").max(120),
  description: z.string().trim().max(2000).optional().default(""),
  password: z
    .string()
    .max(MAX_PASSWORD_LENGTH, `La password non può superare ${MAX_PASSWORD_LENGTH} caratteri`)
    .optional()
    .default(""),
});

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const cookieHeader = request.headers.get("cookie");
  const list = await listGalleries((id) =>
    readCookieFromHeader(cookieHeader, galleryUnlockCookieName(id)),
  );
  return Response.json(
    { galleries: list },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  await ensureSchema();
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Dati non validi" }, { status: 400 });
  }

  const rawPassword = parsed.data.password;
  if (rawPassword.length > 0 && rawPassword.length < MIN_PASSWORD_LENGTH) {
    return Response.json(
      { error: `La password deve avere almeno ${MIN_PASSWORD_LENGTH} caratteri` },
      { status: 400 },
    );
  }

  const passwordHash = rawPassword.length > 0 ? hashGalleryPassword(rawPassword) : null;
  const [created] = await db
    .insert(galleries)
    .values({
      title: parsed.data.title,
      description: parsed.data.description,
      passwordHash,
    })
    .returning({ id: galleries.id });

  const headers = new Headers();
  if (passwordHash) {
    headers.append("Set-Cookie", buildUnlockCookieHeader(request, created.id, passwordHash));
  }
  return Response.json({ id: created.id, isProtected: Boolean(passwordHash) }, { status: 201, headers });
}
