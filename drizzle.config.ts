import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Consente di usare sia `vercel env pull .env.local` sia il .env locale.
config({ path: ".env.local" });
config({ path: ".env" });

const url =
  process.env.DATABASE_URL_UNPOOLED?.trim() ||
  process.env.POSTGRES_URL_UNPOOLED?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  process.env.POSTGRES_URL?.trim();

if (!url) {
  throw new Error("Imposta DATABASE_URL (o DATABASE_URL_UNPOOLED) prima di eseguire drizzle-kit.");
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url },
});
