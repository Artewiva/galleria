"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryDetailDTO } from "@/lib/galleries";

const INTERVALS = [3, 5, 8, 12];

export default function SlideshowPlayer({ gallery }: { gallery: GalleryDetailDTO }) {
  const photos = gallery.photos;
  const total = photos.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(5);
  const [volume, setVolume] = useState(0.6);
  const [musicOn, setMusicOn] = useState(true);
  const [showUi, setShowUi] = useState(true);
  const [started, setStarted] = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  // `null` = nessun problema; gli altri valori descrivono perché la musica
  // non si sente, così il problema è visibile invece di uno slideshow muto.
  const [musicProblem, setMusicProblem] = useState<"blocked" | "unavailable" | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Sorgente riproducibile: URL esterno diretto oppure file caricato.
  const musicSrc = gallery.musicSrc;
  const hasMusic = Boolean(musicSrc);

  const next = useCallback(() => {
    setIndex((i) => (total ? (i + 1) % total : 0));
    setProgressKey((k) => k + 1);
  }, [total]);

  const prev = useCallback(() => {
    setIndex((i) => (total ? (i - 1 + total) % total : 0));
    setProgressKey((k) => k + 1);
  }, [total]);

  // Auto-avanzamento
  useEffect(() => {
    if (!playing || total < 2) return;
    const t = setTimeout(next, seconds * 1000);
    return () => clearTimeout(t);
  }, [playing, index, seconds, total, next]);

  // Precarica la foto successiva
  useEffect(() => {
    if (total < 2) return;
    const img = new Image();
    img.src = photos[(index + 1) % total].url;
  }, [index, photos, total]);

  // Audio sincronizzato con la riproduzione
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = volume;
  }, [volume]);

  // Avvia la musica. Va chiamato, quando possibile, dentro il gestore del
  // click/tasto: Safari (e i contesti con politiche di autoplay strette)
  // accettano `play()` solo se nasce direttamente dal gesto dell'utente,
  // mentre un `play()` lanciato in un effetto post-render viene bloccato e
  // lo slideshow resta muto. Gli errori non sono ingoiati: li mostriamo nei
  // controlli («Musica bloccata» / «Musica non disponibile»).
  const tryPlayMusic = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    a.play().catch((error: unknown) => {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "AbortError") return; // interrotto da pause()/un nuovo play(): normale
      setMusicProblem(name === "NotAllowedError" ? "blocked" : "unavailable");
    });
  }, []);

  const pauseMusic = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  // Rete di sicurezza: se cambia la sorgente mentre si suona, riparte; gli
  // avvii normali passano dai gestori (click/tasto) qui sotto.
  useEffect(() => {
    if (!hasMusic) return;
    if (playing && musicOn) tryPlayMusic();
    else pauseMusic();
  }, [playing, musicOn, hasMusic, musicSrc, tryPlayMusic, pauseMusic]);

  // Nascondi i controlli dopo inattività
  const wake = useCallback(() => {
    setShowUi(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      setShowUi(false);
    }, 2800);
  }, []);

  useEffect(() => {
    wake();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [wake]);

  // Play/pausa: la musica parte qui, nel gesto (click, tocco o spazio),
  // così anche Safari — che blocca i `play()` post-render — la fa partire.
  const togglePlay = useCallback(() => {
    if (!started) {
      setStarted(true);
      setPlaying(true);
      setProgressKey((k) => k + 1);
      if (musicOn) tryPlayMusic();
      return;
    }
    const nextPlaying = !playing;
    setPlaying(nextPlaying);
    if (nextPlaying) {
      if (musicOn) tryPlayMusic();
    } else {
      pauseMusic();
    }
  }, [started, playing, musicOn, tryPlayMusic, pauseMusic]);

  // Scorciatoie da tastiera
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      }
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "m" || e.key === "M") setMusicOn((m) => !m);
      if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
      }
      if (e.key === "Escape" && !document.fullscreenElement) window.location.href = `/galleries/${gallery.id}`;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, next, prev, gallery.id]);

  if (total === 0) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0f0e0c] text-white">
        <div className="text-center">
          <p className="font-serif text-3xl italic">Questa galleria non contiene ancora foto.</p>
          <Link href={`/galleries/${gallery.id}`} className="mt-6 inline-block text-[#c9a86a] underline">
            Torna alla galleria
          </Link>
        </div>
      </main>
    );
  }

  const photo = photos[index];

  return (
    <div
      className="fixed inset-0 z-[60] overflow-hidden bg-[#0a0909] text-white select-none"
      onMouseMove={wake}
      onTouchStart={wake}
      onClick={togglePlay}
      style={{ cursor: showUi ? "default" : "none" }}
    >
      {/* Sfondo sfocato */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={`bg-${photo.id}`}
        src={photo.url}
        alt=""
        aria-hidden
        className="animate-fade-in absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-3xl"
      />

      {/* Foto con effetto Ken Burns */}
      <div className="absolute inset-0 flex items-center justify-center p-6 md:p-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo.id}
          src={photo.url}
          alt={photo.caption || gallery.title}
          className="animate-fade-in max-h-full max-w-full rounded-sm object-contain shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
          style={{
            animation: playing ? `kenburns ${seconds + 2}s ease-out both` : undefined,
          }}
        />
      </div>

      {/* Titolo e didascalia */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/70 to-transparent p-6 transition-opacity duration-700 md:p-8 ${
          showUi ? "opacity-100" : "opacity-0"
        }`}
      >
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#c9a86a]">Slideshow</p>
          <h1 className="mt-1 font-serif text-2xl italic md:text-3xl">{gallery.title}</h1>
        </div>
        <p className="font-serif text-lg text-white/70">
          {index + 1} / {total}
        </p>
      </div>

      {photo.caption && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-28 text-center transition-opacity duration-700 ${
            showUi ? "opacity-100" : "opacity-0"
          }`}
        >
          <p className="inline-block rounded-full bg-black/40 px-5 py-2 font-serif text-lg italic text-white/90 backdrop-blur">
            {photo.caption}
          </p>
        </div>
      )}

      {/* Barra di avanzamento */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
        {playing && total > 1 && (
          <div
            key={`${progressKey}-${index}`}
            className="h-full origin-left bg-[#c9a86a]"
            style={{ animation: `progress ${seconds}s linear both` }}
          />
        )}
      </div>

      {/* Controlli */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-6 flex justify-center px-4 transition-all duration-700 ${
          showUi ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-2 text-sm shadow-2xl backdrop-blur-xl md:gap-4">
          <Btn onClick={prev} label="Precedente">‹</Btn>
          <button
            onClick={togglePlay}
            className="grid h-12 w-12 place-items-center rounded-full bg-[#c9a86a] text-xl text-[#0a0909] transition hover:scale-105"
            aria-label={playing ? "Pausa" : "Riproduci"}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <Btn onClick={next} label="Successiva">›</Btn>

          <span className="mx-1 hidden h-6 w-px bg-white/15 md:block" />

          <label className="flex items-center gap-2 text-white/70">
            <span className="hidden sm:inline">Ogni</span>
            <select
              value={seconds}
              onChange={(e) => {
                setSeconds(Number(e.target.value));
                setProgressKey((k) => k + 1);
              }}
              className="rounded-full bg-white/10 px-3 py-1.5 text-white outline-none"
            >
              {INTERVALS.map((s) => (
                <option key={s} value={s} className="bg-[#1d1b18]">
                  {s}s
                </option>
              ))}
            </select>
          </label>

          {hasMusic && (
            <>
              <span className="mx-1 hidden h-6 w-px bg-white/15 md:block" />
              {musicProblem && (
                <button
                  onClick={() => {
                    // Riprova da capo, dentro il click: ricarica la sorgente
                    // e tenta di nuovo (è un gesto utente, quindi ammesso).
                    setMusicProblem(null);
                    audioRef.current?.load();
                    tryPlayMusic();
                  }}
                  className="rounded-full bg-red-500/20 px-3 py-2 text-red-200 transition hover:bg-red-500/30"
                  title={
                    musicProblem === "blocked"
                      ? "Il browser ha bloccato l'avvio automatico della musica: premi qui (o ▶) per riprovare."
                      : "Il brano salvato non si carica: probabilmente è il link della pagina (es. Pixabay), non il file audio. Torna alla galleria e carica il file MP3 o incolla il link diretto (.mp3/.ogg)."
                  }
                >
                  ♪ {musicProblem === "blocked" ? "Musica bloccata" : "Musica non disponibile"}
                </button>
              )}
              <button
                onClick={() => {
                  const nextMusicOn = !musicOn;
                  setMusicOn(nextMusicOn);
                  // Anche qui: partenza dentro il click, non nell'effetto.
                  if (nextMusicOn && playing) tryPlayMusic();
                  else if (!nextMusicOn) pauseMusic();
                }}
                className={`rounded-full px-4 py-2 transition ${musicOn ? "bg-white/15" : "bg-white/5 text-white/50"}`}
                aria-label="Musica"
              >
                ♪ {musicOn ? "On" : "Off"}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-24 accent-[#c9a86a]"
                aria-label="Volume"
              />
              <audio
                key={musicSrc}
                ref={audioRef}
                src={musicSrc}
                loop
                preload="auto"
                onLoadedMetadata={() => setMusicProblem(null)}
                onCanPlay={(e) => {
                  setMusicProblem(null);
                  // Se la sorgente è (ri)caricata mentre lo slideshow gira,
                  // la musica deve ripartire da sola.
                  if (playing && musicOn && e.currentTarget.paused) tryPlayMusic();
                }}
                onError={() => setMusicProblem("unavailable")}
              />
            </>
          )}

          <span className="mx-1 hidden h-6 w-px bg-white/15 md:block" />

          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.().catch(() => {})
            }
            className="rounded-full px-3 py-2 text-white/80 transition hover:bg-white/10"
            aria-label="Schermo intero"
          >
            ⛶
          </button>
          <Link href={`/galleries/${gallery.id}`} className="rounded-full px-3 py-2 text-white/80 transition hover:bg-white/10">
            ✕ Esci
          </Link>
        </div>
      </div>

      {!started && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/30">
          <div className="animate-rise text-center">
            <p className="font-serif text-4xl italic">{gallery.title}</p>
            <p className="mt-4 text-sm uppercase tracking-[0.3em] text-white/60">
              Clicca o premi spazio per iniziare
              {hasMusic ? (musicProblem === "unavailable" ? " · musica non disponibile" : " · con musica") : ""}
            </p>
          </div>
        </div>
      )}

      <style>{`
        @keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes kenburns { from { transform: scale(1); } to { transform: scale(1.06); } }
      `}</style>
    </div>
  );
}

function Btn({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="grid h-10 w-10 place-items-center rounded-full text-2xl text-white/85 transition hover:bg-white/10"
    >
      {children}
    </button>
  );
}
