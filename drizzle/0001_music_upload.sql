ALTER TABLE "galleries" ADD COLUMN "music_data" "bytea";--> statement-breakpoint
ALTER TABLE "galleries" ADD COLUMN "music_mime" text DEFAULT '' NOT NULL;