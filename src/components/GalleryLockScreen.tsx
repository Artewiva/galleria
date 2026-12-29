"use client";

import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/Icons";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Props = {
  galleryId: number;
  title: string;
  photoCount: number;
  variant?: "light" | "dark";
};

export default function GalleryLockScreen({
  galleryId,
  title,
  photoCount,
  variant = "light",
}: Props) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isDark = variant === "dark";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/galleries/${galleryId}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Password non corretta. Riprova.");
        setSubmitting(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Errore di connessione. Riprova tra qualche istante.");
      setSubmitting(false);
    }
  }

  return (
    <main
      className={
        isDark
          ? "fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#0f0e0c] px-6 py-12 text-white"
          : "mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6 py-16"
      }
    >
      <div className={isDark ? "w-full max-w-md" : "w-full"}>
        <Link
          href="/"
          className={
            isDark
              ? "text-sm text-white/60 transition hover:text-white"
              : "text-sm text-[#8a8378] transition hover:text-[#1d1b18]"
          }
        >
          ← Tutte le gallerie
        </Link>

        <div
          className={`animate-rise mt-8 rounded-3xl p-9 sm:p-10 ${
            isDark
              ? "border border-white/10 bg-[#181613] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
              : "bg-white shadow-[0_30px_70px_-30px_rgba(29,27,24,0.25)]"
          }`}
        >
          {/* Logo del sito: completo su fondo chiaro, solo il simbolo dorato su fondo scuro */}
          <div className="mb-7 flex justify-center">
            {isDark ? (
              <Image
                src="/logo-emblem.png"
                alt="Gallerie Fotografiche"
                width={512}
                height={512}
                priority
                className="h-20 w-auto"
              />
            ) : (
              <Image
                src="/logo-gallerie-fotografiche.png"
                alt="Gallerie Fotografiche"
                width={475}
                height={524}
                priority
                className="h-28 w-auto"
              />
            )}
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`grid h-11 w-11 place-items-center rounded-full ${
                isDark ? "bg-[#c9a86a]/15 text-[#c9a86a]" : "bg-[#f1e9da] text-[#9a7b4f]"
              }`}
            >
              <LockIcon className="h-5 w-5" />
            </span>
            <p
              className={`text-xs uppercase tracking-[0.28em] ${
                isDark ? "text-[#c9a86a]" : "text-[#9a7b4f]"
              }`}
            >
              Galleria protetta
            </p>
          </div>

          <h1
            className={`mt-5 font-serif text-3xl leading-tight sm:text-4xl ${
              isDark ? "text-white" : "text-[#1d1b18]"
            }`}
          >
            {title}
          </h1>
          <p className={`mt-3 text-sm leading-relaxed ${isDark ? "text-white/65" : "text-[#5d5850]"}`}>
            {isDark
              ? "Inserisci la password per avviare lo slideshow."
              : "Inserisci la password per visualizzare le fotografie e lo slideshow."}
            {photoCount > 0 && (
              <span className={isDark ? " text-white/45" : " text-[#8a8378]"}>
                {" "}
                ({photoCount} foto)
              </span>
            )}
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <label className="block">
              <span
                className={`mb-2 block text-sm font-medium ${
                  isDark ? "text-white/80" : "text-[#3a3631]"
                }`}
              >
                Password
              </span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Inserisci la password"
                  className={`w-full rounded-xl border px-4 py-3 pr-12 outline-none transition ${
                    isDark
                      ? "border-white/15 bg-black/40 text-white placeholder:text-white/30 focus:border-[#c9a86a] focus:ring-4 focus:ring-[#c9a86a]/20"
                      : "border-[#e0d8c8] bg-[#fbfaf7] text-[#1d1b18] placeholder:text-[#a89f90] focus:border-[#9a7b4f] focus:ring-4 focus:ring-[#9a7b4f]/15"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Nascondi password" : "Mostra password"}
                  className={`absolute inset-y-0 right-2 grid w-9 place-items-center rounded-lg transition ${
                    isDark ? "text-white/50 hover:text-white" : "text-[#8a8378] hover:text-[#1d1b18]"
                  }`}
                >
                  {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {error && (
              <p
                role="alert"
                className={`rounded-lg px-4 py-3 text-sm ${
                  isDark ? "bg-red-500/15 text-red-200" : "bg-red-50 text-red-700"
                }`}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !password}
              className={`w-full rounded-full py-3.5 text-sm tracking-wide transition disabled:cursor-not-allowed disabled:opacity-40 ${
                isDark
                  ? "bg-[#c9a86a] font-medium text-[#0f0e0c] hover:bg-[#d8bb83]"
                  : "bg-[#1d1b18] text-[#f6f3ee] hover:bg-[#9a7b4f]"
              }`}
            >
              {submitting
                ? "Verifica in corso…"
                : isDark
                  ? "Entra nello slideshow →"
                  : "Entra nella galleria →"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
