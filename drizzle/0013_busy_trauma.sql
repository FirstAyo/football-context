CREATE TABLE "editorial_media_variants" (
	"asset_id" uuid PRIMARY KEY NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_media_variants_state_check" CHECK ("editorial_media_variants"."state" IN ('queued','ready','failed')),
	CONSTRAINT "editorial_media_variants_attempts_check" CHECK ("editorial_media_variants"."attempts" BETWEEN 0 AND 3)
);
--> statement-breakpoint
ALTER TABLE "editorial_media_variants" ADD CONSTRAINT "editorial_media_variants_asset_id_editorial_media_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editorial_media_variants_queue_idx" ON "editorial_media_variants" USING btree ("state","updated_at");