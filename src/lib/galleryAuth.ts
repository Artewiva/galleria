import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 128;

const SCRYPT_KEYLEN = 64;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 giorni
const COOKIE_PREFIX = "galleria_unlock_";

export function galleryUnlockCookieName(galleryId: number): string {
  return `${COOKIE_PREFIX}${galleryId}`;
}

export function isGalleryProtected(passwordHash: string | null | undefined): boolean {
  return Boolean(passwordHash && passwordHash.length > 0);
}

/**
 * Calcola un hash scrypt con salt casuale. Formato: `scrypt$<saltHex>$<hashHex>`.
 * La password in chiaro non viene mai salvata né restituita dalle API.
 */
export function hashGalleryPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/** Verifica in tempo costante la password contro l'hash scrypt salvato. */
export function verifyGalleryPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expected = Buffer.from(expectedHex, "hex");
    const derived = scryptSync(password, salt, expected.length);
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Chiave HMAC per firmare i cookie di sblocco. Usa `GALLERY_SESSION_SECRET`
 * se configurata; altrimenti ripiega sul segreto del database (già presente
 * su ogni deploy Vercel), così la protezione funziona subito senza richiedere
 * variabili d'ambiente aggiuntive.
 */
function signingSecret(): string {
  return (
    process.env.GALLERY_SESSION_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    "galleria-local-dev-secret"
  );
}

/**
 * Firma legata anche a `passwordHash`: se la password viene cambiata o rimossa,
 * tutti i cookie emessi con la vecchia password diventano subito non validi,
 * senza bisogno di una tabella sessioni sul database.
 */
function signTokenPayload(galleryId: number, passwordHash: string, exp: number): string {
  const payload = `v1:${galleryId}:${exp}:${passwordHash}`;
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

export function createUnlockToken(galleryId: number, passwordHash: string, now = Date.now()): string {
  const exp = now + TOKEN_TTL_MS;
  const sig = signTokenPayload(galleryId, passwordHash, exp);
  return `${exp}.${sig}`;
}

export function verifyUnlockToken(
  token: string | undefined | null,
  galleryId: number,
  passwordHash: string | null | undefined,
  now = Date.now(),
): boolean {
  if (!isGalleryProtected(passwordHash)) return true;
  if (!token || !passwordHash) return false;

  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expRaw = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(expRaw) || !sig) return false;

  const exp = Number(expRaw);
  if (!Number.isSafeInteger(exp) || exp <= now) return false;

  const expectedSig = signTokenPayload(galleryId, passwordHash, exp);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
}

/** Estrae un singolo cookie da un header `Cookie` grezzo. */
export function readCookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const target = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      const value = trimmed.slice(target.length);
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}

/**
 * Controlla l'accesso a una galleria dato un oggetto `Request`.
 * Le gallerie pubbliche (senza `passwordHash`) risultano sempre accessibili.
 */
export function hasGalleryAccessFromRequest(
  request: Request,
  galleryId: number,
  passwordHash: string | null | undefined,
): boolean {
  if (!isGalleryProtected(passwordHash)) return true;
  const token = readCookieFromHeader(request.headers.get("cookie"), galleryUnlockCookieName(galleryId));
  return verifyUnlockToken(token, galleryId, passwordHash);
}

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

/**
 * Controlla l'accesso a una galleria nei Server Component (`await cookies()`).
 */
export function hasGalleryAccessFromCookies(
  cookieStore: CookieReader,
  galleryId: number,
  passwordHash: string | null | undefined,
): boolean {
  if (!isGalleryProtected(passwordHash)) return true;
  const token = cookieStore.get(galleryUnlockCookieName(galleryId))?.value;
  return verifyUnlockToken(token, galleryId, passwordHash);
}

export function isRequestSecure(request: Request): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwardedProto) return forwardedProto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.VERCEL === "1";
  }
}

export function buildUnlockCookieHeader(request: Request, galleryId: number, passwordHash: string): string {
  const token = createUnlockToken(galleryId, passwordHash);
  const maxAge = Math.floor(TOKEN_TTL_MS / 1000);
  const parts = [
    `${galleryUnlockCookieName(galleryId)}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isRequestSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearUnlockCookieHeader(request: Request, galleryId: number): string {
  const parts = [
    `${galleryUnlockCookieName(galleryId)}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isRequestSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function lockedGalleryResponse(gallery?: { id: number; title?: string }) {
  return Response.json(
    {
      error: "Questa galleria è protetta da password.",
      locked: true,
      ...(gallery ? { id: gallery.id, title: gallery.title } : {}),
    },
    { status: 401, headers: { "Cache-Control": "private, no-store" } },
  );
}
