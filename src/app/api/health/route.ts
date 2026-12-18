import {
  databaseEnvVarName,
  databaseUnavailableResponse,
  db,
  ensureSchema,
  isDatabaseConfigured,
} from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const variable = databaseEnvVarName();

  try {
    await db.execute(sql`select 1`);
  } catch {
    return Response.json(
      {
        ok: false,
        variable,
        error: "Connessione al database non riuscita: controlla che la stringa sia completa e includa ?sslmode=require.",
      },
      { status: 500 },
    );
  }

  // Le tabelle vengono create automaticamente al primo accesso; se il database
  // è raggiungibile ma non si possono creare, quasi sempre mancano i permessi.
  try {
    await ensureSchema();
  } catch {
    return Response.json(
      {
        ok: false,
        variable,
        error:
          "Database raggiungibile ma tabelle assenti e non creabili (permessi insufficienti): esegui `npm run db:push` o incolla drizzle/0000_init.sql nell'SQL editor del provider.",
      },
      { status: 500 },
    );
  }

  return Response.json({ ok: true, variable });
}
