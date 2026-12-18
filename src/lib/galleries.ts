import { db, ensureSchema } from "@/db";
import { galleries, photos } from "@/db/schema";
import { asc, desc, eq, sql } from "drizzle-orm";

export type PhotoDTO = {
  id: number;
  galleryId: number;
  caption: string;
  url: string;
  position: number;
};

export type GalleryDTO = {
  id: number;
  title: string;
  description: string;
  musicUrl: string;
  musicTitle: string;
  createdAt: string;
  photoCount: number;
  coverId: number | null;
};

export type GalleryDetailDTO = Omit<GalleryDTO, "photoCount" | "coverId"> & {
  photos: PhotoDTO[];
};

export function photoUrl(id: number) {
  return `/api/photos/${id}/image`;
}

export async function listGalleries(): Promise<GalleryDTO[]> {
  await ensureSchema();
  const rows = await db
    .select({
      id: galleries.id,
      title: galleries.title,
      description: galleries.description,
      musicUrl: galleries.musicUrl,
      musicTitle: galleries.musicTitle,
      createdAt: galleries.createdAt,
      // Le colonne vanno qualificate a mano: nelle sottoquery correlate un
      // `"id"` non qualificato verrebbe risolto sulla tabella interna
      // (`photos`), non su `galleries`.
      photoCount: sql<number>`(select count(*)::int from "photos" where "photos"."gallery_id" = "galleries"."id")`,
      coverId: sql<number | null>`(select "p"."id" from "photos" "p" where "p"."gallery_id" = "galleries"."id" order by "p"."position" asc, "p"."id" asc limit 1)`,
    })
    .from(galleries)
    .orderBy(desc(galleries.createdAt));

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function getGalleryDetail(id: number): Promise<GalleryDetailDTO | null> {
  await ensureSchema();
  const [g] = await db.select().from(galleries).where(eq(galleries.id, id)).limit(1);
  if (!g) return null;

  const rows = await db
    .select({ id: photos.id, galleryId: photos.galleryId, caption: photos.caption, position: photos.position })
    .from(photos)
    .where(eq(photos.galleryId, id))
    .orderBy(asc(photos.position), asc(photos.id));

  return {
    id: g.id,
    title: g.title,
    description: g.description,
    musicUrl: g.musicUrl,
    musicTitle: g.musicTitle,
    createdAt: g.createdAt.toISOString(),
    photos: rows.map((p) => ({ ...p, url: photoUrl(p.id) })),
  };
}
