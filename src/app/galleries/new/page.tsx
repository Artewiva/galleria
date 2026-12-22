"use client";

import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/Icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function NewGalleryPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length > 0 && password.length < 4) {
      setError("La password deve avere almeno 4 caratteri");
      return;
    }
    setSaving(true);
    const res = await fetch("/api/galleries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Errore durante la creazione");
      setSaving(false);
      return;
    }
    router.push(`/galleries/${data.id}`);
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/" className="text-sm text-[#8a8378] hover:text-[#1d1b18]">← Torna alle gallerie</Link>
      <div className="animate-rise mt-8 rounded-3xl bg-white p-10 shadow-[0_30px_70px_-30px_rgba(29,27,24,0.25)]">
        <p className="text-xs uppercase tracking-[0.3em] text-[#9a7b4f]">Nuova collezione</p>
        <h1 className="mt-3 font-serif text-4xl text-[#1d1b18]">Crea una galleria</h1>
        <p className="mt-3 text-[#5d5850]">Dai un titolo alla tua collezione. Potrai aggiungere foto subito dopo.</p>

        <form onSubmit={onSubmit} className="mt-10 space-y-7">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#3a3631]">Titolo</span>
            <input
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Estate in Toscana"
              className="w-full rounded-xl border border-[#e0d8c8] bg-[#fbfaf7] px-4 py-3 font-serif text-lg outline-none transition focus:border-[#9a7b4f] focus:ring-4 focus:ring-[#9a7b4f]/15"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#3a3631]">Descrizione</span>
            <textarea
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Racconta il contesto di questi scatti…"
              className="w-full resize-none rounded-xl border border-[#e0d8c8] bg-[#fbfaf7] px-4 py-3 outline-none transition focus:border-[#9a7b4f] focus:ring-4 focus:ring-[#9a7b4f]/15"
            />
          </label>

          <label className="block rounded-2xl border border-[#ebe4d6] bg-[#faf7f1] p-5">
            <span className="mb-2 flex items-center gap-2 text-sm font-medium text-[#3a3631]">
              <LockIcon className="h-4 w-4 text-[#9a7b4f]" />
              Password di accesso
              <span className="font-normal text-[#8a8378]">(opzionale)</span>
            </span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Lascia vuoto per una galleria pubblica"
                className="w-full rounded-xl border border-[#e0d8c8] bg-white px-4 py-3 pr-12 outline-none transition focus:border-[#9a7b4f] focus:ring-4 focus:ring-[#9a7b4f]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Nascondi password" : "Mostra password"}
                className="absolute inset-y-0 right-2 grid w-9 place-items-center rounded-lg text-[#8a8378] transition hover:text-[#1d1b18]"
              >
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
            <span className="mt-2 block text-xs leading-relaxed text-[#8a8378]">
              Se imposti una password (almeno 4 caratteri), solo chi la conosce potrà aprire questa galleria, le foto
              e lo slideshow. Potrai cambiarla o rimuoverla in qualsiasi momento.
            </span>
          </label>

          {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="w-full rounded-full bg-[#1d1b18] py-3.5 text-sm tracking-wide text-[#f6f3ee] transition hover:bg-[#9a7b4f] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Creazione in corso…" : "Crea galleria"}
          </button>
        </form>
      </div>
    </main>
  );
}
