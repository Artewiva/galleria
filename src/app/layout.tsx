import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Galleria — Le tue fotografie, in sequenza",
  description: "Pubblica gallerie fotografiche, sfogliale e crea slideshow con musica.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen bg-[#f6f3ee] text-[#1d1b18] antialiased">
        <header className="sticky top-0 z-40 border-b border-[#e4ddd0] bg-[#f6f3ee]/85 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <Link href="/" className="group flex items-baseline gap-2">
              <span className="font-serif text-2xl italic tracking-tight text-[#1d1b18]">Galleria</span>
              <span className="hidden text-xs uppercase tracking-[0.25em] text-[#9a7b4f] sm:inline">Atelier</span>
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
        <footer className="mt-24 border-t border-[#e4ddd0] py-8 text-center text-xs uppercase tracking-[0.2em] text-[#8a8378]">
          Galleria · Le tue immagini, con ritmo
        </footer>
      </body>
    </html>
  );
}
