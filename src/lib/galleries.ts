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
  /** URL esterno salvato (`''` se la musica è un file caricato, o assente). */
  musicUrl: string;
  musicTitle: string;
  /**
   * Sorgente effettivamente riproducibile dal player: l'URL esterno, oppure
   * l'endpoint interno quando è stato caricato un file audio (`''` se non
   * c'è musica).
   */
  musicSrc: string;
  hasMusic: boolean;
  hasUploadedMusic: boolean;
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

/** Endpoint che serve il file audio caricato per questa galleria. */
export function musicStreamUrl(galleryId: number) {
  return `/api/galleries/${galleryId}/music`;
}

function musicFields(id: number, musicUrl: string, hasUploadedMusic: boolean) {
  return {
    musicUrl,
    musicSrc: hasUploadedMusic ? musicStreamUrl(id) : musicUrl,
    hasMusic: hasUploadedMusic || Boolean(musicUrl),
    hasUploadedMusic,
  };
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
      // Solo la presenza del blob: in elenco non vanno caricati i file audio.
      hasUploadedMusic: sql<boolean>`("galleries"."music_data" is not null)`,
      createdAt: galleries.createdAt,
      // Le colonne vanno qualificate a mano: nelle sottoquery correlate un
      // `"id"` non qualificato verrebbe risolto sulla tabella interna
      // (`photos`), non su `galleries`.
      photoCount: sql<number>`(select count(*)::int from "photos" where "photos"."gallery_id" = "galleries"."id")`,
      coverId: sql<number | null>`(select "p"."id" from "photos" "p" where "p"."gallery_id" = "galleries"."id" order by "p"."position" asc, "p"."id" asc limit 1)`,
    })
    .from(galleries)
    .orderBy(desc(galleries.createdAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    musicTitle: r.musicTitle,
    ...musicFields(r.id, r.musicUrl, r.hasUploadedMusic),
    createdAt: r.createdAt.toISOString(),
    photoCount: r.photoCount,
    coverId: r.coverId,
  }));
}

export async function getGalleryDetail(id: number): Promise<GalleryDetailDTO | null> {
  await ensureSchema();
  // Niente `music_data` nella select: basterebbe caricare fino a 4 MB di audio
  // a ogni visita della pagina; qui serve solo sapere se il file esiste.
  const [g] = await db
    .select({
      id: galleries.id,
      title: galleries.title,
      description: galleries.description,
      musicUrl: galleries.musicUrl,
      musicTitle: galleries.musicTitle,
      hasUploadedMusic: sql<boolean>`("music_data" is not null)`,
      createdAt: galleries.createdAt,
    })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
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
    musicTitle: g.musicTitle,
    ...musicFields(g.id, g.musicUrl, g.hasUploadedMusic),
    createdAt: g.createdAt.toISOString(),
    photos: rows.map((p) => ({ ...p, url: photoUrl(p.id) })),
  };
}
