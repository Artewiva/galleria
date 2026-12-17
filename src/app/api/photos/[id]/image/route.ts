import { databaseUnavailableResponse, db, isDatabaseConfigured } from "@/db";
import { photos } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) return new Response("Not found", { status: 404 });
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  const [photo] = await db
    .select({ data: photos.data, mime: photos.mime })
    .from(photos)
    .where(eq(photos.id, id))
    .limit(1);
  if (!photo) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
