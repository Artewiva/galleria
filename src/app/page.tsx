import DatabaseSetupNotice from "@/components/DatabaseSetupNotice";
import { LockIcon, UnlockIcon } from "@/components/Icons";
import { isDatabaseConfigured } from "@/db";
import { deploymentInfo } from "@/lib/diagnostics";
import { listGalleries, photoUrl } from "@/lib/galleries";
import { galleryUnlockCookieName } from "@/lib/galleryAuth";
import { cookies } from "next/headers";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const databaseReady = isDatabaseConfigured();
  const cookieStore = await cookies();

  // Un DATABASE_URL impostato ma non raggiungibile non deve produrre un 500
  // secco: meglio mostrare un avviso con le istruzioni.
  let galleries: Awaited<ReturnType<typeof listGalleries>> = [];
  let databaseError = false;
  if (databaseReady) {
    try {
      galleries = await listGalleries((id) => cookieStore.get(galleryUnlockCookieName(id))?.value);
    } catch {
      databaseError = true;
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-14">
      <section className="animate-rise mb-14 flex flex-col gap-6 border-b border-[#e4ddd0] pb-12 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-[#9a7b4f]">Collezioni fotografiche</p>
          <h1 className="font-serif text-5xl leading-[1.05] text-[#1d1b18] md:text-6xl">
            Ogni scatto merita <em className="text-[#9a7b4f]">una storia</em>.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#5d5850]">
            Crea gallerie con titolo e descrizione, sfogliale con eleganza e trasformale in uno slideshow
            accompagnato dalla tua colonna sonora.
          </p>
        </div>
        <Link
          href="/galleries/new"
          className="self-start rounded-full border border-[#1d1b18] px-7 py-3 text-sm tracking-wide transition hover:bg-[#1d1b18] hover:text-[#f6f3ee] md:self-auto"
        >
          Pubblica una galleria →
        </Link>
      </section>

      {databaseError ? (
        <DatabaseSetupNotice variant="unreachable" info={deploymentInfo()} />
      ) : !databaseReady ? (
        <DatabaseSetupNotice info={deploymentInfo()} />
      ) : galleries.length === 0 ? (
        <div className="animate-rise rounded-3xl border border-dashed border-[#cfc5b4] bg-white/50 px-8 py-24 text-center">
          <p className="font-serif text-3xl italic text-[#5d5850]">Nessuna galleria ancora.</p>
          <p className="mt-3 text-[#8a8378]">Inizia creando la tua prima collezione di fotografie.</p>
          <Link
            href="/galleries/new"
            className="mt-8 inline-block rounded-full bg-[#1d1b18] px-6 py-3 text-sm text-[#f6f3ee] hover:bg-[#9a7b4f]"
          >
            Crea la prima galleria
          </Link>
        </div>
      ) : (
        <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {galleries.map((g, i) => {
            const isLocked = g.isProtected && !g.isUnlocked;
            return (
              <Link
                key={g.id}
                href={`/galleries/${g.id}`}
                className="animate-rise group block"
                style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}
              >
                <div
                  className={`relative aspect-[4/5] overflow-hidden rounded-2xl shadow-[0_18px_40px_-20px_rgba(29,27,24,0.35)] ${
                    isLocked ? "bg-gradient-to-br from-[#2a2621] via-[#1d1b18] to-[#13110f]" : "bg-[#e9e2d5]"
                  }`}
                >
                  {isLocked ? (
                    <div className="grid h-full place-items-center p-8 text-center">
                      <div className="flex flex-col items-center gap-4 transition duration-500 group-hover:scale-105">
                        <span className="grid h-16 w-16 place-items-center rounded-full border border-[#c9a86a]/40 bg-[#c9a86a]/10 text-[#c9a86a]">
                          <LockIcon className="h-7 w-7" />
                        </span>
                        <span className="font-serif text-xl italic text-[#f6f3ee]/85">Galleria privata</span>
                      </div>
                    </div>
                  ) : g.coverId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl(g.coverId)}
                      alt={g.title}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid h-full place-items-center font-serif text-6xl italic text-[#b9ab92]">
                      {g.title.charAt(0).toUpperCase()}
                    </div>
                  )}

                  {g.isProtected && (
                    <span
                      className={`absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.16em] backdrop-blur ${
                        isLocked
                          ? "border border-[#c9a86a]/30 bg-black/45 text-[#e6cfa2]"
                          : "border border-white/25 bg-black/40 text-white/90"
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <LockIcon className="h-3 w-3" /> Protetta
                        </>
                      ) : (
                        <>
                          <UnlockIcon className="h-3 w-3" /> Sbloccata
                        </>
                      )}
                    </span>
                  )}

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-5 pt-16 text-white">
                    <span className="text-xs uppercase tracking-[0.2em] text-white/80">
                      {g.photoCount} foto
                      {g.hasMusic ? " · ♪ con musica" : ""}
                    </span>
                  </div>
                </div>
                <h2 className="mt-5 font-serif text-2xl text-[#1d1b18] transition group-hover:text-[#9a7b4f]">{g.title}</h2>
                {isLocked ? (
                  <p className="mt-2 text-sm italic text-[#8a8378]">Inserisci la password per accedere</p>
                ) : (
                  g.description && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#5d5850]">{g.description}</p>
                  )
                )}
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
