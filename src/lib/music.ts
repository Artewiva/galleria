/**
 * Logica condivisa della colonna sonora: validazione degli URL esterni,
 * riconoscimento dei file audio caricabili e parsing delle richieste Range.
 *
 * Il problema più frequente: viene incollato l'indirizzo della *pagina* del
 * brano (es. `https://pixabay.com/it/music/...`, YouTube, Spotify) invece del
 * link diretto al file. Una pagina HTML non è riproducibile da un `<audio>`:
 * il player resta a 0:00 e non suona nulla. Qui lo intercettiamo subito, con
 * un messaggio che spiega cosa fare (scaricare il file e caricarlo, oppure
 * incollare un link che finisce con `.mp3`/`.ogg`).
 */

/** Estensioni audio che i browser sanno riprodurre in un `<audio>`. */
export const AUDIO_EXTENSIONS = [
  "mp3",
  "ogg",
  "oga",
  "wav",
  "m4a",
  "aac",
  "flac",
  "opus",
  "webm",
] as const;

/**
 * Limite per l'upload diretto del file: le Function di Vercel accettano body
 * fino a ~4,5 MB. 4 MB ≈ 5 minuti di MP3 a 128 kbps: per brani più lunghi
 * resta disponibile l'URL diretto a un file esterno.
 */
export const MAX_MUSIC_BYTES = 4 * 1024 * 1024;

const EXTENSION_TO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  opus: "audio/opus",
  webm: "audio/webm",
};

/**
 * Siti le cui pagine non sono mai il file audio: gli indirizzi qui puntano a
 * una pagina web (a volte con della pubblicità), non a un `.mp3`. Fanno
 * eccezione i sottodomini che servono i file veri (es. `cdn.pixabay.com`),
 * che vengono verificati dall'estensione.
 */
const PAGE_HOSTS = new Set([
  "pixabay.com",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "open.spotify.com",
  "spotify.com",
  "soundcloud.com",
  "music.apple.com",
  "deezer.com",
  "tidal.com",
  "music.amazon.com",
  "amazon.com",
]);

const PAGE_ERROR =
  "Questo è l'indirizzo della pagina del brano, non del file audio: il player non può riprodurlo. " +
  "Scarica il file MP3 dalla pagina e caricalo qui con il pulsante di upload, oppure incolla il link diretto al file (deve finire con .mp3 o .ogg).";

const NOT_AUDIO_FILE_ERROR =
  "L'indirizzo non punta direttamente a un file audio: deve finire con .mp3, .ogg, .wav o .m4a. " +
  "Se hai copiato l'indirizzo della pagina del brano, scarica il file MP3 e caricalo qui con il pulsante di upload.";

function hostOf(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

function audioExtensionOf(url: URL): string | null {
  const match = url.pathname.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!match) return null;
  return (AUDIO_EXTENSIONS as readonly string[]).includes(match[1]) ? match[1] : null;
}

/**
 * Restituisce un messaggio in italiano se l'URL non è utilizzabile come
 * sorgente audio esterna, `null` se è valido (o vuoto, cioè "nessuna musica").
 * Usata sia dal pannello (feedback immediato) sia dall'API (ultima barriera).
 */
export function musicUrlError(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Incolla un indirizzo web valido, che inizia con https://";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "L'indirizzo della musica deve iniziare con http:// o https://";
  }

  const host = hostOf(url);
  const isCdnSubdomain = host.startsWith("cdn.");
  if (!isCdnSubdomain && PAGE_HOSTS.has(host)) return PAGE_ERROR;

  if (!audioExtensionOf(url)) return NOT_AUDIO_FILE_ERROR;
  return null;
}

/**
 * Riconosce un file audio da caricare e ne restituisce il MIME canonico.
 * L'estensione del nome vince sul `type` dichiarato dal browser, che su alcuni
 * sistemi è vuoto o generico (`application/octet-stream`).
 */
export function detectAudioMime(fileName: string, declaredType: string): string | null {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const byExtension = match ? EXTENSION_TO_MIME[match[1]] : undefined;
  if (byExtension) return byExtension;

  const type = declaredType.toLowerCase().split(";")[0].trim();
  if (type.startsWith("audio/")) {
    // Normalizza qualche variante storica del tipo MP3.
    if (type === "audio/mp3" || type === "audio/x-mp3") return "audio/mpeg";
    if (type === "audio/x-wav" || type === "audio/wave") return "audio/wav";
    if (type === "audio/x-m4a") return "audio/mp4";
    return type;
  }
  return null;
}

/** Nome del brano suggerito a partire dal file («piano.mp3» → «piano»). */
export function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 200);
}

/**
 * Analizza un header `Range: bytes=…` per un singolo intervallo.
 * Restituisce `null` se non c'è un Range interpretabile (va servito tutto il
 * file) e `false` se l'intervallo è fuori dai limiti (→ 416).
 */
export function parseByteRange(
  header: string | null,
  size: number,
): { start: number; end: number } | null | false {
  if (!header || size <= 0) return null;
  const match = header.match(/^bytes=(\d*)-(\d*)\s*$/);
  if (!match || (!match[1] && !match[2])) return null;

  let start: number;
  let end: number;
  if (!match[1]) {
    // Forma suffisso: gli ultimi N byte.
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return false;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
    return false;
  }
  return { start, end: Math.min(end, size - 1) };
}

/** Formatta i secondi in `m:ss` (per feedback e didascalie). */
export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
