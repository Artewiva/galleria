import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

type Database = ReturnType<typeof drizzle>;

type GlobalForDb = typeof globalThis & {
  __galleriaPostgresPool?: Pool;
  __galleriaDrizzleDatabase?: Database;
};

const globalForDb = globalThis as GlobalForDb;

function getDatabaseUrl() {
  const url = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || "";
  if (!url || process.env.VERCEL !== "1") return url;

  // Un indirizzo locale del file .env non è raggiungibile da una Function Vercel.
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname) || hostname.endsWith(".localhost")) {
      return "";
    }
  } catch {
    // Lascia che pg restituisca un errore chiaro per URL malformate non locali.
  }
  return url;
}

export function isDatabaseConfigured() {
  return Boolean(getDatabaseUrl());
}

export const databaseSetupMessage =
  "Database non configurato: collega un PostgreSQL ospitato a Vercel e imposta DATABASE_URL (oppure POSTGRES_URL).";

export function databaseUnavailableResponse() {
  return Response.json({ error: databaseSetupMessage }, { status: 503 });
}

function getDatabase(): Database {
  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    throw new Error(databaseSetupMessage);
  }

  if (globalForDb.__galleriaDrizzleDatabase) return globalForDb.__galleriaDrizzleDatabase;

  const isVercel = process.env.VERCEL === "1";
  const pool =
    globalForDb.__galleriaPostgresPool ??
    new Pool({
      connectionString,
      // Le funzioni Vercel sono effimere: un pool piccolo evita di esaurire
      // il numero di connessioni del database durante i picchi di traffico.
      max: isVercel ? 1 : 10,
      idleTimeoutMillis: isVercel ? 10_000 : 30_000,
      connectionTimeoutMillis: 10_000,
    });

  pool.on("error", (error) => {
    console.error("Errore nel pool PostgreSQL:", error.message);
  });

  if (isVercel && !globalForDb.__galleriaPostgresPool) {
    attachDatabasePool(pool);
  }

  globalForDb.__galleriaPostgresPool = pool;
  globalForDb.__galleriaDrizzleDatabase = drizzle(pool);
  return globalForDb.__galleriaDrizzleDatabase;
}

// Il proxy rimanda la creazione del pool alla prima query, non alla fase di
// compilazione di Next.js: Vercel può così buildare anche senza credenziali DB.
export const db = new Proxy({} as Database, {
  get(_target, property) {
    const database = getDatabase();
    const value = Reflect.get(database, property, database) as unknown;
    return typeof value === "function" ? value.bind(database) : value;
  },
});
