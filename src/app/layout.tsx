import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gallerie Fotografiche — Le tue fotografie, in sequenza",
  description: "Pubblica gallerie fotografiche, sfogliale e crea slideshow con musica.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen bg-[#f6f3ee] text-[#1d1b18] antialiased">
        <header className="sticky top-0 z-40 border-b border-[#e4ddd0] bg-[#f6f3ee]/85 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
            <Link href="/" aria-label="Gallerie Fotografiche — pagina iniziale" className="group shrink-0">
              <Image
                src="/logo-gallerie-fotografiche.png"
                alt="Gallerie Fotografiche"
                width={475}
                height={524}
                priority
                className="h-14 w-auto transition duration-300 group-hover:opacity-85 sm:h-16"
              />
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/" className="rounded-full px-4 py-2 text-[#4a4640] transition hover:bg-[#ece6da]">
                Gallerie
              </Link>
              <Link
                href="/galleries/new"
                className="rounded-full bg-[#1d1b18] px-5 py-2 text-[#f6f3ee] transition hover:bg-[#9a7b4f]"
              >
                + Nuova galleria
              </Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="mt-24 border-t border-[#e4ddd0] px-6 py-10 text-center">
          <Image
            src="/logo-gallerie-fotografiche.png"
            alt="Gallerie Fotografiche"
            width={475}
            height={524}
            className="mx-auto h-24 w-auto"
          />
          <p className="mt-5 text-xs uppercase tracking-[0.2em] text-[#8a8378]">
            Gallerie Fotografiche · Le tue immagini, con ritmo
          </p>
        </footer>
      </body>
    </html>
  );
}
