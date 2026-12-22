import { buildClearUnlockCookieHeader } from "@/lib/galleryAuth";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId < 1) {
    return Response.json({ error: "ID non valido" }, { status: 400 });
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  headers.append("Set-Cookie", buildClearUnlockCookieHeader(request, numId));
  return Response.json({ ok: true }, { headers });
}
