import { customType, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const galleries = pgTable("galleries", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  musicUrl: text("music_url").notNull().default(""),
  musicTitle: text("music_title").notNull().default(""),
  // File audio caricato direttamente (alternative all'URL esterno): quando
  // `musicData` è presente la colonna sonora viene servita da
  // `/api/galleries/[id]/music` e `musicUrl` resta vuoto.
  musicData: bytea("music_data"),
  musicMime: text("music_mime").notNull().default(""),
  // Hash scrypt della password di accesso (`scrypt$<salt>$<hash>`). Quando è
  // `null` o vuoto la galleria è pubblica.
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const photos = pgTable("photos", {
  id: serial("id").primaryKey(),
  galleryId: integer("gallery_id")
    .notNull()
    .references(() => galleries.id, { onDelete: "cascade" }),
  caption: text("caption").notNull().default(""),
  mime: text("mime").notNull().default("image/jpeg"),
  data: bytea("data").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
