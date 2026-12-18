import { databaseUnavailableResponse, db, isDatabaseConfigured } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();

  try {
    await db.execute(sql`select 1`);
  } catch {
    return Response.json(
      { ok: false, error: "Connessione al database non riuscita: controlla DATABASE_URL." },
      { status: 500 },
    );
  }

  // Un database raggiungibile ma senza tabelle lascerebbe /api/health verde
  // mentre tutte le pagine rispondono 500: verifichiamo anche lo schema.
  try {
    const result = (await db.execute(
      sql`select to_regclass('public.galleries') is not null as present`,
    )) as unknown as { rows?: Array<{ present?: boolean }> };
    if (result.rows?.[0]?.present !== true) {
      return Response.json(
        {
          ok: false,
          error:
            "Database collegato ma schema assente: esegui `npm run db:push` oppure incolla drizzle/0000_init.sql nell'SQL editor del provider.",
        },
        { status: 500 },
      );
    }
  } catch {
    // Alcuni provider (o un utente senza permessi su catalogo) non permettono
    // to_regclass: consideriamo comunque valida la connessione.
  }

  return Response.json({ ok: true });
}
