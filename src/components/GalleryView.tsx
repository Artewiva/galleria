"use client";

import { EyeIcon, EyeOffIcon, LockIcon, UnlockIcon } from "@/components/Icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { GalleryDetailDTO, PhotoDTO } from "@/lib/galleries";
import {
  MAX_MUSIC_BYTES,
  detectAudioMime,
  formatAudioTime,
  musicUrlError,
  titleFromFileName,
} from "@/lib/music";

export default function GalleryView({ gallery }: { gallery: GalleryDetailDTO }) {
  const router = useRouter();
  const photos = gallery.photos;
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const flash = (type: "ok" | "err", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  async function uploadFiles(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) return flash("err", "Seleziona file immagine (JPG, PNG, WebP, GIF, AVIF).");
    const tooLarge = list.find((file) => file.size > 3 * 1024 * 1024);
    if (tooLarge) return flash("err", `${tooLarge.name} supera 3 MB: comprimi la foto prima di caricarla.`);

    setUploading(true);
    let uploaded = 0;
    for (const file of list) {
      const form = new FormData();
      form.append("files", file);
      const res = await fetch(`/api/galleries/${gallery.id}/photos`, { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploading(false);
        if (uploaded) router.refresh();
        return flash("err", data.error ?? `Caricate ${uploaded} foto; errore su ${file.name}.`);
      }
      uploaded += 1;
    }

    setUploading(false);
    flash("ok", `${uploaded} ${uploaded === 1 ? "foto aggiunta" : "foto aggiunte"}`);
    router.refresh();
  }

  async function deleteGallery() {
    if (!confirm(`Eliminare la galleria "${gallery.title}" e tutte le sue foto?`)) return;
    await fetch(`/api/galleries/${gallery.id}`, { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  async function lockGallery() {
    await fetch(`/api/galleries/${gallery.id}/lock`, { method: "POST" });
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <Link href="/" className="text-sm text-[#8a8378] hover:text-[#1d1b18]">← Tutte le gallerie</Link>

      {/* Intestazione */}
      <section className="animate-rise mt-8 flex flex-col gap-8 border-b border-[#e4ddd0] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <EditableInfo gallery={gallery} onSaved={() => router.refresh()} />
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/galleries/${gallery.id}/slideshow`}
            aria-disabled={photos.length === 0}
            className={`rounded-full bg-[#1d1b18] px-6 py-3 text-sm tracking-wide text-[#f6f3ee] transition hover:bg-[#9a7b4f] ${
              photos.length === 0 ? "pointer-events-none opacity-40" : ""
            }`}
          >
            ▶ Avvia slideshow
          </Link>
          {gallery.isProtected && (
            <button
              onClick={lockGallery}
              className="inline-flex items-center gap-2 rounded-full border border-[#e0d8c8] px-5 py-3 text-sm text-[#4a4640] transition hover:border-[#9a7b4f] hover:bg-[#f1e9da]"
            >
              <LockIcon className="h-4 w-4 text-[#9a7b4f]" />
              Blocca
            </button>
          )}
          <button
            onClick={deleteGallery}
            className="rounded-full border border-[#e0d8c8] px-5 py-3 text-sm text-[#8a3b2e] transition hover:bg-red-50"
          >
            Elimina
          </button>
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          {/* Upload */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (!uploading) uploadFiles(e.dataTransfer.files);
            }}
            onClick={() => !uploading && fileRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragOver ? "border-[#9a7b4f] bg-[#f1e9da]" : "border-[#d6cbb6] bg-white/60 hover:border-[#9a7b4f]"
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) uploadFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <span className="font-serif text-2xl italic text-[#5d5850]">
              {uploading ? "Caricamento in corso…" : "Trascina qui le tue foto"}
            </span>
            <span className="mt-2 text-sm text-[#8a8378]">oppure clicca per sceglierle · max 3 MB per foto, inviate singolarmente</span>
          </div>

          {message && (
            <p
              className={`animate-rise mt-4 rounded-lg px-4 py-3 text-sm ${
                message.type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
              }`}
            >
              {message.text}
            </p>
          )}

          {/* Griglia */}
          {photos.length === 0 ? (
            <p className="mt-16 text-center font-serif text-xl italic text-[#8a8378]">
              Questa galleria è ancora vuota.
            </p>
          ) : (
            <div className="mt-10 columns-2 gap-4 md:columns-3">
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => setOpenIndex(i)}
                  className="group relative mb-4 block w-full break-inside-avoid overflow-hidden rounded-xl bg-[#e9e2d5] text-left shadow-sm"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.url}
                    alt={p.caption || gallery.title}
                    loading="lazy"
                    className="w-full transition duration-700 group-hover:scale-[1.03]"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                  {p.caption && (
                    <span className="absolute inset-x-0 bottom-0 translate-y-2 px-3 pb-3 text-sm text-white opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
                      {p.caption}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <MusicPanel
            key={`${gallery.musicUrl}|${gallery.musicTitle}|${gallery.hasUploadedMusic}`}
            gallery={gallery}
            onSaved={() => router.refresh()}
          />
          <AccessPanel
            gallery={gallery}
            onSaved={() => router.refresh()}
            onLock={lockGallery}
          />
        </aside>
      </div>

      {openIndex !== null && photos[openIndex] && (
        <Lightbox
          photos={photos}
          index={openIndex}
          title={gallery.title}
          onIndex={setOpenIndex}
          onClose={() => setOpenIndex(null)}
          onChanged={() => router.refresh()}
        />
      )}
    </main>
  );
}

function EditableInfo({ gallery, onSaved }: { gallery: GalleryDetailDTO; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(gallery.title);
  const [description, setDescription] = useState(gallery.description);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await fetch(`/api/galleries/${gallery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim() || gallery.title, description }),
    });
    setSaving(false);
    setEditing(false);
    onSaved();
  }

  if (editing) {
    return (
      <div className="w-full max-w-2xl space-y-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          className="w-full rounded-xl border border-[#e0d8c8] bg-white px-4 py-2 font-serif text-3xl outline-none focus:border-[#9a7b4f]"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={2000}
          className="w-full resize-none rounded-xl border border-[#e0d8c8] bg-white px-4 py-2 outline-none focus:border-[#9a7b4f]"
        />
        <div className="flex gap-2">
          <button onClick={save} disabled={saving} className="rounded-full bg-[#1d1b18] px-5 py-2 text-sm text-white hover:bg-[#9a7b4f]">
            Salva
          </button>
          <button onClick={() => setEditing(false)} className="rounded-full px-5 py-2 text-sm text-[#5d5850] hover:bg-[#ece6da]">
            Annulla
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs uppercase tracking-[0.3em] text-[#9a7b4f]">
          {gallery.photos.length} {gallery.photos.length === 1 ? "fotografia" : "fotografie"}
        </p>
        {gallery.isProtected && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f1e9da] px-2.5 py-0.5 text-[11px] font-medium text-[#7e6239]">
            <LockIcon className="h-3 w-3" /> Protetta da password
          </span>
        )}
      </div>
      <h1 className="mt-3 font-serif text-5xl leading-tight text-[#1d1b18]">{gallery.title}</h1>
      {gallery.description && <p className="mt-4 text-lg leading-relaxed text-[#5d5850]">{gallery.description}</p>}
      <button onClick={() => setEditing(true)} className="mt-4 text-sm text-[#9a7b4f] underline-offset-4 hover:underline">
        Modifica titolo e descrizione
      </button>
    </div>
  );
}

function MusicPanel({ gallery, onSaved }: { gallery: GalleryDetailDTO; onSaved: () => void }) {
  const [url, setUrl] = useState(gallery.musicUrl);
  const [name, setName] = useState(gallery.musicTitle);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const audioFileRef = useRef<HTMLInputElement>(null);

  // I campi si risincronizzano da soli dopo salvataggio/upload: il pannello è
  // montato con una `key` sui valori salvati (vedi sotto), quindi dopo il
  // refresh si rimonta con lo stato nuovo.

  // Avviso immediato mentre si incolla l'indirizzo: se è la pagina del brano
  // (es. Pixabay) lo diciamo subito, invece di salvare un player muto.
  const urlHint = url.trim() ? musicUrlError(url) : null;

  async function save(nextUrl: string, nextName: string, remove = false) {
    const validationError = musicUrlError(nextUrl);
    if (validationError) return setError(validationError);
    setError(null);
    setSaving(true);
    // Inviano `musicUrl` solo quando l'utente vuole davvero impostare (o, con
    // Rimuovi, azzerare) la sorgente esterna. Se il campo URL è vuoto e si
    // preme Salva — magari subito dopo aver caricato un file — va salvato
    // solo il titolo: altrimenti il salvataggio cancellerebbe il file appena
    // caricato, lasciando lo slideshow senza musica.
    const payload: { musicUrl?: string; musicTitle: string } =
      remove || nextUrl ? { musicUrl: nextUrl, musicTitle: nextName } : { musicTitle: nextName };
    const res = await fetch(`/api/galleries/${gallery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error ?? "Errore nel salvataggio");
    onSaved();
  }

  async function uploadAudio(file: File) {
    setError(null);
    if (!detectAudioMime(file.name, file.type)) {
      return setError("Carica un file audio MP3, OGG, WAV o M4A (non un link alla pagina del brano).");
    }
    if (file.size > MAX_MUSIC_BYTES) {
      return setError(
        `${file.name} supera ${MAX_MUSIC_BYTES / (1024 * 1024)} MB: comprimilo (es. MP3 a 128 kbps) oppure usa un URL diretto a un file ospitato altrove.`,
      );
    }
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("title", name.trim() || titleFromFileName(file.name));
    const res = await fetch(`/api/galleries/${gallery.id}/music`, { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) return setError(data.error ?? "Errore nel caricamento del file audio");
    onSaved();
  }

  return (
    <div className="animate-rise rounded-2xl bg-white p-6 shadow-[0_18px_40px_-24px_rgba(29,27,24,0.3)]">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#f1e9da] text-[#9a7b4f]">♪</span>
        <div>
          <h2 className="font-serif text-xl text-[#1d1b18]">Colonna sonora</h2>
          <p className="text-xs text-[#8a8378]">Usata nello slideshow</p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#5d5850]">Nome brano</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Es. Sunset Dreams"
            className="w-full rounded-lg border border-[#e0d8c8] bg-[#fbfaf7] px-3 py-2 text-sm outline-none focus:border-[#9a7b4f]"
          />
        </label>

        {/* Upload diretto: è il modo affidabile per i brani scaricati da siti
            come Pixabay, dove il link alla pagina non è riproducibile. */}
        <div>
          <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#5d5850]">
            File audio (consigliato)
          </span>
          <input
            ref={audioFileRef}
            type="file"
            accept="audio/*,.mp3,.ogg,.oga,.wav,.m4a,.aac,.flac,.opus"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && !uploading) uploadAudio(file);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => audioFileRef.current?.click()}
            disabled={uploading}
            className="w-full rounded-lg border-2 border-dashed border-[#d6cbb6] px-3 py-3 text-sm text-[#5d5850] transition hover:border-[#9a7b4f] hover:bg-[#fbf7ee] disabled:opacity-50"
          >
            {uploading ? "Caricamento del brano…" : "⇪ Carica un file MP3 / OGG dal tuo dispositivo"}
          </button>
          <p className="mt-1 text-xs text-[#8a8378]">
            Scarica l&apos;MP3 dalla pagina del brano (es. pulsante Download su Pixabay) e caricalo qui · max{" "}
            {MAX_MUSIC_BYTES / (1024 * 1024)} MB
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#5d5850]">
            …oppure URL diretto al file (MP3 / OGG)
          </span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…/brano.mp3"
            className={`w-full rounded-lg border bg-[#fbfaf7] px-3 py-2 text-sm outline-none focus:border-[#9a7b4f] ${
              urlHint ? "border-red-300" : "border-[#e0d8c8]"
            }`}
          />
          {urlHint && <span className="mt-1 block text-xs leading-relaxed text-red-700">{urlHint}</span>}
          {!urlHint && (
            <span className="mt-1 block text-xs text-[#8a8378]">
              Deve finire con .mp3/.ogg: il link della pagina (Pixabay, YouTube, Spotify) non funziona.
            </span>
          )}
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button
            onClick={() => save(url.trim(), name.trim())}
            disabled={saving || uploading}
            className="flex-1 rounded-full bg-[#1d1b18] py-2 text-sm text-white transition hover:bg-[#9a7b4f] disabled:opacity-50"
          >
            {saving ? "Salvataggio…" : "Salva musica"}
          </button>
          {gallery.hasMusic && (
            <button
              onClick={() => {
                setUrl("");
                setName("");
                save("", "", true);
              }}
              className="rounded-full border border-[#e0d8c8] px-4 py-2 text-sm text-[#8a3b2e] hover:bg-red-50"
            >
              Rimuovi
            </button>
          )}
        </div>
        {gallery.hasUploadedMusic && !url.trim() && (
          <p className="text-xs leading-relaxed text-[#8a8378]">
            Il file caricato è la colonna sonora dello slideshow: “Salva musica” aggiorna solo il titolo. Per toglierlo
            usa <strong>Rimuovi</strong>; per sostituirlo con un link, incolla l&apos;URL qui sopra e salva.
          </p>
        )}
      </div>

      {gallery.hasMusic && (
        <SavedMusicPreview gallery={gallery} key={gallery.musicSrc} />
      )}

      <details className="mt-5 rounded-lg bg-[#f7f3ea] p-4 text-xs leading-relaxed text-[#5d5850]">
        <summary className="cursor-pointer font-medium text-[#3a3631]">Come faccio a far funzionare la musica?</summary>
        <p className="mt-2">
          Il link della pagina del brano <strong>non</strong> funziona: per esempio{" "}
          <code>pixabay.com/it/music/…</code> è una pagina web, non un file, e il player resta muto a 0:00. Hai due
          strade:
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>
            <strong>Carica il file (più semplice):</strong> sulla pagina del brano scarica l&apos;MP3 (su Pixabay:
            pulsante <em>Download</em>), poi caricalo qui con il pulsante in alto.
          </li>
          <li>
            <strong>Link diretto:</strong> incolla un indirizzo che termina con .mp3/.ogg, come{" "}
            <code>cdn.pixabay.com/audio/…/brano.mp3</code>.
          </li>
        </ol>
        <p className="mt-2">I link di YouTube e Spotify non possono essere usati come colonna sonora.</p>
      </details>
    </div>
  );
}

/**
 * Anteprima del brano salvato, con verifica reale: carica i metadati e dice se
 * il brano è riproducibile (con la durata) o se l'indirizzo salvato non porta
 * a un file audio. Prima il player restava silenziosamente a 0:00 / 0:00.
 */
function SavedMusicPreview({ gallery }: { gallery: GalleryDetailDTO }) {
  const [status, setStatus] = useState<"checking" | "ok" | "error">("checking");
  const [duration, setDuration] = useState<number | null>(null);

  return (
    <div className="mt-5 border-t border-[#efe9dd] pt-5">
      <p className="mb-2 truncate text-sm font-medium text-[#3a3631]">
        ♪ {gallery.musicTitle || "Brano"}{" "}
        <span className="ml-1 rounded-full bg-[#f1e9da] px-2 py-0.5 text-[11px] font-normal text-[#9a7b4f]">
          {gallery.hasUploadedMusic ? "File caricato" : "Link esterno"}
        </span>
      </p>
      <audio
        controls
        preload="metadata"
        src={gallery.musicSrc}
        className="w-full"
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          setStatus("ok");
        }}
        onError={() => {
          setDuration(null);
          setStatus("error");
        }}
      />
      {status === "checking" && <p className="mt-2 text-xs text-[#8a8378]">Verifica del brano in corso…</p>}
      {status === "ok" && (
        <p className="mt-2 text-xs text-emerald-800">
          ✓ Il brano si carica correttamente{duration !== null && Number.isFinite(duration)
            ? ` (durata ${formatAudioTime(duration)})`
            : ""}
          .
        </p>
      )}
      {status === "error" && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
          ✕ Questo brano non si carica: l&apos;indirizzo salvato non porta a un file audio riproducibile (probabilmente
          è il link della pagina, es. Pixabay). Scarica il file MP3 dalla pagina del brano e caricalo qui, oppure
          incolla il link diretto che finisce con .mp3/.ogg e salva di nuovo.
        </p>
      )}
    </div>
  );
}

function AccessPanel({
  gallery,
  onSaved,
  onLock,
}: {
  gallery: GalleryDetailDTO;
  onSaved: () => void;
  onLock: () => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (password.length < 4) {
      setError("La password deve avere almeno 4 caratteri.");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/galleries/${gallery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Errore nel salvataggio della password.");
      return;
    }
    setPassword("");
    setFeedback(gallery.isProtected ? "Password aggiornata." : "Galleria protetta da password.");
    onSaved();
  }

  async function removePassword() {
    if (!confirm("Rimuovere la password? La galleria tornerà visibile a chiunque.")) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    const res = await fetch(`/api/galleries/${gallery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: null }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Errore nella rimozione della password.");
      return;
    }
    setFeedback("Password rimossa.");
    onSaved();
  }

  return (
    <div className="animate-rise rounded-2xl bg-white p-6 shadow-[0_18px_40px_-24px_rgba(29,27,24,0.3)]">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#f1e9da] text-[#9a7b4f]">
          {gallery.isProtected ? <LockIcon className="h-4 w-4" /> : <UnlockIcon className="h-4 w-4" />}
        </span>
        <div>
          <h2 className="font-serif text-xl text-[#1d1b18]">Accesso</h2>
          <p className="text-xs text-[#8a8378]">
            {gallery.isProtected ? "Protetta da password" : "Pubblica (nessuna password)"}
          </p>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#5d5850]">
        {gallery.isProtected
          ? "Solo chi conosce la password può aprire questa galleria, vedere le foto e avviare lo slideshow."
          : "Al momento chiunque può aprire questa galleria. Imposta una password per renderla privata."}
      </p>

      <form onSubmit={submitPassword} className="mt-4 space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#5d5850]">
            {gallery.isProtected ? "Nuova password" : "Imposta password"}
          </span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Almeno 4 caratteri"
              className="w-full rounded-lg border border-[#e0d8c8] bg-[#fbfaf7] px-3 py-2 pr-10 text-sm outline-none focus:border-[#9a7b4f]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Nascondi password" : "Mostra password"}
              className="absolute inset-y-0 right-1.5 grid w-8 place-items-center rounded text-[#8a8378] hover:text-[#1d1b18]"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {error && <p className="text-xs text-red-700">{error}</p>}
        {feedback && <p className="text-xs text-emerald-800">✓ {feedback}</p>}

        <button
          type="submit"
          disabled={saving || !password}
          className="w-full rounded-full bg-[#1d1b18] py-2 text-sm text-white transition hover:bg-[#9a7b4f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Salvataggio…"
            : gallery.isProtected
              ? "Cambia password"
              : "Proteggi con password"}
        </button>
      </form>

      {gallery.isProtected && (
        <div className="mt-3 flex gap-2 border-t border-[#efe9dd] pt-3">
          <button
            type="button"
            onClick={onLock}
            className="flex-1 rounded-full border border-[#e0d8c8] px-3 py-2 text-xs text-[#4a4640] transition hover:border-[#9a7b4f] hover:bg-[#f1e9da]"
          >
            Blocca ora
          </button>
          <button
            type="button"
            onClick={removePassword}
            disabled={saving}
            className="flex-1 rounded-full border border-[#e0d8c8] px-3 py-2 text-xs text-[#8a3b2e] transition hover:bg-red-50 disabled:opacity-50"
          >
            Rimuovi password
          </button>
        </div>
      )}

      {gallery.isProtected && (
        <p className="mt-3 text-[11px] leading-relaxed text-[#8a8378]">
          Cambiando password, chi aveva sbloccato la galleria dovrà inserirla di nuovo.
        </p>
      )}
    </div>
  );
}

function Lightbox({
  photos,
  index,
  title,
  onIndex,
  onClose,
  onChanged,
}: {
  photos: PhotoDTO[];
  index: number;
  title: string;
  onIndex: (i: number) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const photo = photos[index];
  const [caption, setCaption] = useState(photo.caption);
  const total = photos.length;

  const prev = useCallback(() => onIndex((index - 1 + total) % total), [index, total, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % total), [index, total, onIndex]);

  useEffect(() => setCaption(photo.caption), [photo.id, photo.caption]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [prev, next, onClose]);

  async function saveCaption() {
    if (caption === photo.caption) return;
    await fetch(`/api/photos/${photo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption }),
    });
    onChanged();
  }

  async function removePhoto() {
    if (!confirm("Eliminare questa foto?")) return;
    await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });
    if (total <= 1) onClose();
    else onIndex(index >= total - 1 ? index - 1 : index);
    onChanged();
  }

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-[#0f0e0c]/95 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between px-6 py-4 text-sm text-white/70">
        <span className="font-serif italic">{title}</span>
        <span>
          {index + 1} / {total}
        </span>
        <div className="flex gap-2">
          <button onClick={removePhoto} className="rounded-full px-4 py-2 hover:bg-white/10">
            Elimina
          </button>
          <button onClick={onClose} className="rounded-full px-4 py-2 hover:bg-white/10" aria-label="Chiudi">
            ✕ Chiudi
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-16">
        <button
          onClick={prev}
          aria-label="Precedente"
          className="absolute left-4 grid h-12 w-12 place-items-center rounded-full bg-white/10 text-2xl transition hover:bg-white/20"
        >
          ‹
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.id} src={photo.url} alt={photo.caption} className="animate-fade-in max-h-full max-w-full object-contain" />
        <button
          onClick={next}
          aria-label="Successiva"
          className="absolute right-4 grid h-12 w-12 place-items-center rounded-full bg-white/10 text-2xl transition hover:bg-white/20"
        >
          ›
        </button>
      </div>

      <div className="px-6 py-5">
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={saveCaption}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          placeholder="Aggiungi una didascalia…"
          maxLength={200}
          className="mx-auto block w-full max-w-xl bg-transparent text-center font-serif text-lg text-white/90 placeholder:text-white/30 outline-none"
        />
      </div>
    </div>
  );
}
