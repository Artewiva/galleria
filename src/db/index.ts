import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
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

/** Nome della variabile d'ambiente in uso, utile per la diagnostica (non espone l'URL). */
export function databaseEnvVarName() {
  if (process.env.DATABASE_URL?.trim()) return "DATABASE_URL";
  if (process.env.POSTGRES_URL?.trim()) return "POSTGRES_URL";
  return null;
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

// Schema iniziale, identico a `drizzle/0000_init.sql` (più le colonne della
// colonna sonora caricata) ma idempotente: così dopo aver collegato il
// database non serve eseguire `db:push` o incollare SQL a mano.
// `npm run db:push` resta il modo corretto per le modifiche successive.
const SCHEMA_STATEMENTS = [
  `create table if not exists "galleries" (
     "id" serial primary key not null,
     "title" text not null,
     "description" text default '' not null,
     "music_url" text default '' not null,
     "music_title" text default '' not null,
     "music_data" bytea,
     "music_mime" text default '' not null,
     "password_hash" text,
     "created_at" timestamp with time zone default now() not null
   )`,
  `create table if not exists "photos" (
     "id" serial primary key not null,
     "gallery_id" integer not null references "galleries"("id") on delete cascade,
     "caption" text default '' not null,
     "mime" text default 'image/jpeg' not null,
     "data" bytea not null,
     "position" integer default 0 not null,
     "created_at" timestamp with time zone default now() not null
   )`,
];

let schemaPromise: Promise<void> | null = null;

async function hasSchema() {
  const result = (await db.execute(
    sql`select to_regclass('public.galleries') is not null as present`,
  )) as unknown as { rows?: Array<{ present?: boolean }> };
  return result.rows?.[0]?.present === true;
}

// Colonne aggiunte dopo la 0000: su un database già esistente `hasSchema`
// trova le tabelle e le creazioni sopra non verrebbero eseguite, quindi vanno
// applicate a parte. `ADD COLUMN IF NOT EXISTS` è idempotente.
const ADDITIVE_STATEMENTS = [
  `alter table "galleries" add column if not exists "music_data" bytea`,
  `alter table "galleries" add column if not exists "music_mime" text default '' not null`,
  `alter table "galleries" add column if not exists "password_hash" text`,
];

async function createSchemaIfMissing() {
  // Una sola esecuzione per processo (vedi `schemaPromise`): se le tabelle
  // esistono già, creazione/scritture extra vengono saltate.
  if (!(await hasSchema())) {
    try {
      for (const statement of SCHEMA_STATEMENTS) {
        await db.execute(sql.raw(statement));
      }
      console.info("Schema iniziale creato (tabelle galleries e photos).");
    } catch (error) {
      // Se due istanze creano le tabelle insieme, una delle due può fallire: se
      // ora lo schema c'è, per noi è comunque un successo.
      if (!(await hasSchema().catch(() => false))) throw error;
    }
  }
  for (const statement of ADDITIVE_STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}

/**
 * Garantisce che le tabelle esistano. Idempotente, eseguito una volta per
 * processo. Disattivabile con `GALLERIA_AUTO_SCHEMA=0` se preferisci gestire
 * lo schema solo con Drizzle.
 */
export function ensureSchema(): Promise<void> {
  if (process.env.GALLERIA_AUTO_SCHEMA === "0") return Promise.resolve();
  schemaPromise ??= createSchemaIfMissing().catch((error: unknown) => {
    schemaPromise = null; // riprova alla richiesta successiva
    throw error;
  });
  return schemaPromise;
}

