import { db, ensureSchema } from "@/db";
import { galleries, photos } from "@/db/schema";
import { isGalleryProtected, verifyUnlockToken } from "@/lib/galleryAuth";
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
  /** URL esterno salvato (`''` se la musica è un file caricato, assente o nascosta). */
  musicUrl: string;
  musicTitle: string;
  /**
   * Sorgente effettivamente riproducibile dal player: l'URL esterno, oppure
   * l'endpoint interno quando è stato caricato un file audio (`''` se non
   * c'è musica o se la galleria è bloccata).
   */
  musicSrc: string;
  hasMusic: boolean;
  hasUploadedMusic: boolean;
  isProtected: boolean;
  isUnlocked: boolean;
  createdAt: string;
  photoCount: number;
  coverId: number | null;
};

export type GalleryDetailDTO = Omit<GalleryDTO, "photoCount" | "coverId" | "isUnlocked"> & {
  photos: PhotoDTO[];
};

export type GalleryAccessRow = {
  id: number;
  title: string;
  passwordHash: string | null;
  photoCount: number;
  hasMusic: boolean;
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

export async function listGalleries(
  getUnlockToken?: (galleryId: number) => string | undefined,
): Promise<GalleryDTO[]> {
  await ensureSchema();
  const rows = await db
    .select({
      id: galleries.id,
      title: galleries.title,
      description: galleries.description,
      musicUrl: galleries.musicUrl,
      musicTitle: galleries.musicTitle,
      passwordHash: galleries.passwordHash,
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

  return rows.map((r) => {
    const protectedGallery = isGalleryProtected(r.passwordHash);
    const unlocked = protectedGallery
      ? verifyUnlockToken(getUnlockToken?.(r.id), r.id, r.passwordHash)
      : true;

    // Se la galleria è protetta e non ancora sbloccata, non esponiamo
    // copertina, descrizione né dettagli della colonna sonora.
    if (protectedGallery && !unlocked) {
      return {
        id: r.id,
        title: r.title,
        description: "",
        musicUrl: "",
        musicTitle: "",
        musicSrc: "",
        hasMusic: r.hasUploadedMusic || Boolean(r.musicUrl),
        hasUploadedMusic: false,
        isProtected: true,
        isUnlocked: false,
        createdAt: r.createdAt.toISOString(),
        photoCount: r.photoCount,
        coverId: null,
      };
    }

    return {
      id: r.id,
      title: r.title,
      description: r.description,
      musicTitle: r.musicTitle,
      ...musicFields(r.id, r.musicUrl, r.hasUploadedMusic),
      isProtected: protectedGallery,
      isUnlocked: true,
      createdAt: r.createdAt.toISOString(),
      photoCount: r.photoCount,
      coverId: r.coverId,
    };
  });
}

export async function getGalleryAccessRow(id: number): Promise<GalleryAccessRow | null> {
  await ensureSchema();
  const [row] = await db
    .select({
      id: galleries.id,
      title: galleries.title,
      passwordHash: galleries.passwordHash,
      hasUploadedMusic: sql<boolean>`("galleries"."music_data" is not null)`,
      musicUrl: galleries.musicUrl,
      photoCount: sql<number>`(select count(*)::int from "photos" where "photos"."gallery_id" = "galleries"."id")`,
    })
    .from(galleries)
    .where(eq(galleries.id, id))
    .limit(1);
  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    passwordHash: row.passwordHash,
    photoCount: row.photoCount,
    hasMusic: row.hasUploadedMusic || Boolean(row.musicUrl),
  };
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
      passwordHash: galleries.passwordHash,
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
    isProtected: isGalleryProtected(g.passwordHash),
    createdAt: g.createdAt.toISOString(),
    photos: rows.map((p) => ({ ...p, url: photoUrl(p.id) })),
  };
}
