CREATE TABLE "editorial_website_draft" (
	"scope" text PRIMARY KEY NOT NULL,
	"revision" integer NOT NULL,
	"data" jsonb,
	"actor_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_website_edition" (
	"scope" text NOT NULL,
	"version" integer NOT NULL,
	"data" jsonb NOT NULL,
	"actor_id" uuid,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_website_edition_scope_version_pk" PRIMARY KEY("scope","version")
);
--> statement-breakpoint
ALTER TABLE "editorial_site_settings" ADD COLUMN "presentation" jsonb;
--> statement-breakpoint
INSERT INTO editorial_website_edition (scope, version, data, published_at)
SELECT 'website', version, (config - 'pages') || jsonb_build_object('presentation',
  '{"schemaVersion":1,"logo":null,"favicon":null,"menu":null,"home":null,"knowledge":null,"highlights":{"teams":[],"competitions":[]},"listings":"inherit","related":"inherit","footer":null,"social":[]}'::jsonb), updated_at
FROM editorial_site_settings WHERE key='public'
ON CONFLICT DO NOTHING;
