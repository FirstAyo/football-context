CREATE TABLE "football_alias_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"alias_id" uuid NOT NULL,
	"previous_fixture_id" uuid,
	"fixture_id" uuid NOT NULL,
	"state" text NOT NULL,
	"actor_id" text NOT NULL,
	"verification" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "football_article_fixture" (
	"article_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"type" text NOT NULL,
	"primary_analysis" boolean DEFAULT false NOT NULL,
	CONSTRAINT "football_article_fixture_article_id_fixture_id_pk" PRIMARY KEY("article_id","fixture_id"),
	CONSTRAINT "football_article_fixture_primary" CHECK (NOT "football_article_fixture"."primary_analysis" OR "football_article_fixture"."type"='pre-match-analysis')
);
--> statement-breakpoint
CREATE TABLE "football_article_hub" (
	"article_id" uuid NOT NULL,
	"hub_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"primary_about" boolean DEFAULT false NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	CONSTRAINT "football_article_hub_article_id_hub_id_pk" PRIMARY KEY("article_id","hub_id"),
	CONSTRAINT "football_association_mode" CHECK ("football_article_hub"."mode" IN ('manual','confirmed-suggestion'))
);
--> statement-breakpoint
CREATE TABLE "football_article_section" (
	"article_id" uuid NOT NULL,
	"hub_id" uuid NOT NULL,
	"section_key" text NOT NULL,
	CONSTRAINT "football_article_section_article_id_hub_id_section_key_pk" PRIMARY KEY("article_id","hub_id","section_key")
);
--> statement-breakpoint
CREATE TABLE "football_category_suggestion" (
	"category_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"section_key" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "football_category_suggestion_category_id_kind_section_key_pk" PRIMARY KEY("category_id","kind","section_key")
);
--> statement-breakpoint
CREATE TABLE "football_classification" (
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "football_classification_kind_key_pk" PRIMARY KEY("kind","key"),
	CONSTRAINT "football_classification_kind" CHECK ("football_classification"."kind" IN ('competition','team'))
);
--> statement-breakpoint
CREATE TABLE "football_featured" (
	"id" uuid PRIMARY KEY NOT NULL,
	"hub_id" uuid NOT NULL,
	"article_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_feature_position" CHECK ("football_featured"."position" BETWEEN 0 AND 10000)
);
--> statement-breakpoint
CREATE TABLE "football_fixture" (
	"id" uuid PRIMARY KEY NOT NULL,
	"competition_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"home_id" uuid NOT NULL,
	"away_id" uuid NOT NULL,
	"team_kind" text DEFAULT 'team' NOT NULL,
	"kickoff" timestamp with time zone NOT NULL,
	"time_zone" text NOT NULL,
	"venue" text DEFAULT '' NOT NULL,
	"round" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"previous_status" text,
	"membership_policy" text DEFAULT 'strict' NOT NULL,
	"membership_reason" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_fixture_teams" CHECK ("football_fixture"."home_id"<>"football_fixture"."away_id" AND "football_fixture"."team_kind"='team'),
	CONSTRAINT "football_fixture_status" CHECK ("football_fixture"."status" IN ('upcoming','live','completed','postponed','cancelled','archived')),
	CONSTRAINT "football_fixture_membership_policy" CHECK ("football_fixture"."membership_policy"='strict' OR ("football_fixture"."membership_policy"='verified-exception' AND length(trim("football_fixture"."membership_reason"))>=15))
);
--> statement-breakpoint
CREATE TABLE "football_fixture_alias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"fixture_id" uuid NOT NULL,
	"namespace" text NOT NULL,
	"external_id" text NOT NULL,
	"state" text DEFAULT 'active' NOT NULL,
	"verification" text NOT NULL,
	"verified_by" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_alias_state" CHECK ("football_fixture_alias"."state" IN ('active','retired'))
);
--> statement-breakpoint
CREATE TABLE "football_hub" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text DEFAULT '' NOT NULL,
	"slug" text NOT NULL,
	"alternative_names" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"classification" text NOT NULL,
	"governing_organization" text DEFAULT '' NOT NULL,
	"region" text DEFAULT '' NOT NULL,
	"founded" text DEFAULT '' NOT NULL,
	"stadium" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"overview" text DEFAULT '' NOT NULL,
	"seo_title" text DEFAULT '' NOT NULL,
	"seo_description" text DEFAULT '' NOT NULL,
	"logo_id" uuid,
	"cover_id" uuid,
	"visible" boolean DEFAULT false NOT NULL,
	"ready" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_hub_identity_kind" UNIQUE("id","kind"),
	CONSTRAINT "football_hub_ready" CHECK (NOT "football_hub"."ready" OR length(trim("football_hub"."overview"))>0),
	CONSTRAINT "football_hub_version" CHECK ("football_hub"."version">0)
);
--> statement-breakpoint
CREATE TABLE "football_hub_section" (
	"hub_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "football_hub_section_hub_id_key_pk" PRIMARY KEY("hub_id","key"),
	CONSTRAINT "football_section_position" CHECK ("football_hub_section"."position" BETWEEN 0 AND 10000)
);
--> statement-breakpoint
CREATE TABLE "football_hub_slug" (
	"kind" text NOT NULL,
	"slug" text NOT NULL,
	"hub_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_hub_slug_kind_slug_pk" PRIMARY KEY("kind","slug")
);
--> statement-breakpoint
CREATE TABLE "football_membership" (
	"season_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"team_kind" text DEFAULT 'team' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_membership_season_id_team_id_pk" PRIMARY KEY("season_id","team_id"),
	CONSTRAINT "football_membership_team_kind" CHECK ("football_membership"."team_kind"='team')
);
--> statement-breakpoint
CREATE TABLE "football_primary" (
	"id" uuid PRIMARY KEY NOT NULL,
	"hub_id" uuid,
	"fixture_id" uuid,
	"article_id" uuid,
	"pending_article_id" uuid,
	"pending_version" integer,
	"pending_by" text,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_primary_target" CHECK (("football_primary"."hub_id" IS NOT NULL) <> ("football_primary"."fixture_id" IS NOT NULL)),
	CONSTRAINT "football_primary_pending" CHECK (("football_primary"."pending_article_id" IS NULL AND "football_primary"."pending_version" IS NULL AND "football_primary"."pending_by" IS NULL) OR ("football_primary"."pending_article_id" IS NOT NULL AND "football_primary"."pending_version">0 AND "football_primary"."pending_by" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "football_publication_fixture" (
	"publication_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	"type" text NOT NULL,
	CONSTRAINT "football_publication_fixture_publication_id_fixture_id_pk" PRIMARY KEY("publication_id","fixture_id")
);
--> statement-breakpoint
CREATE TABLE "football_publication_hub" (
	"publication_id" uuid NOT NULL,
	"hub_id" uuid NOT NULL,
	CONSTRAINT "football_publication_hub_publication_id_hub_id_pk" PRIMARY KEY("publication_id","hub_id")
);
--> statement-breakpoint
CREATE TABLE "football_publication_section" (
	"publication_id" uuid NOT NULL,
	"hub_id" uuid NOT NULL,
	"section_key" text NOT NULL,
	CONSTRAINT "football_publication_section_publication_id_hub_id_section_key_pk" PRIMARY KEY("publication_id","hub_id","section_key")
);
--> statement-breakpoint
CREATE TABLE "football_revision_fixture" (
	"revision_id" uuid NOT NULL,
	"fixture_id" uuid NOT NULL,
	CONSTRAINT "football_revision_fixture_revision_id_fixture_id_pk" PRIMARY KEY("revision_id","fixture_id")
);
--> statement-breakpoint
CREATE TABLE "football_revision_hub" (
	"revision_id" uuid NOT NULL,
	"hub_id" uuid NOT NULL,
	CONSTRAINT "football_revision_hub_revision_id_hub_id_pk" PRIMARY KEY("revision_id","hub_id")
);
--> statement-breakpoint
CREATE TABLE "football_season" (
	"id" uuid PRIMARY KEY NOT NULL,
	"competition_id" uuid NOT NULL,
	"competition_kind" text DEFAULT 'competition' NOT NULL,
	"name" text NOT NULL,
	"key" text NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"current" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "football_season_comp_identity" UNIQUE("id","competition_id"),
	CONSTRAINT "football_season_comp_kind" CHECK ("football_season"."competition_kind"='competition'),
	CONSTRAINT "football_season_status" CHECK ("football_season"."status" IN ('upcoming','active','completed','archived')),
	CONSTRAINT "football_season_dates" CHECK ("football_season"."starts_on" IS NULL OR "football_season"."ends_on" IS NULL OR "football_season"."starts_on"<="football_season"."ends_on"),
	CONSTRAINT "football_season_current" CHECK (NOT ("football_season"."current" AND "football_season"."status"='archived'))
);
--> statement-breakpoint
CREATE TABLE "football_section_definition" (
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "football_section_definition_kind_key_pk" PRIMARY KEY("kind","key"),
	CONSTRAINT "football_definition_kind" CHECK ("football_section_definition"."kind" IN ('competition','team'))
);
--> statement-breakpoint
ALTER TABLE "football_alias_event" ADD CONSTRAINT "football_alias_event_alias_id_football_fixture_alias_id_fk" FOREIGN KEY ("alias_id") REFERENCES "public"."football_fixture_alias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_alias_event" ADD CONSTRAINT "football_alias_event_previous_fixture_id_football_fixture_id_fk" FOREIGN KEY ("previous_fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_alias_event" ADD CONSTRAINT "football_alias_event_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_alias_event" ADD CONSTRAINT "football_alias_event_actor_id_staff_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_fixture" ADD CONSTRAINT "football_article_fixture_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_fixture" ADD CONSTRAINT "football_article_fixture_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_hub" ADD CONSTRAINT "football_article_hub_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_hub" ADD CONSTRAINT "football_article_hub_hub_id_football_hub_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."football_hub"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_section" ADD CONSTRAINT "football_article_section_article_id_hub_id_football_article_hub_article_id_hub_id_fk" FOREIGN KEY ("article_id","hub_id") REFERENCES "public"."football_article_hub"("article_id","hub_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_article_section" ADD CONSTRAINT "football_article_section_hub_id_section_key_football_hub_section_hub_id_key_fk" FOREIGN KEY ("hub_id","section_key") REFERENCES "public"."football_hub_section"("hub_id","key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_category_suggestion" ADD CONSTRAINT "football_category_suggestion_category_id_editorial_collection_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."editorial_collection"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_category_suggestion" ADD CONSTRAINT "football_category_suggestion_kind_section_key_football_section_definition_kind_key_fk" FOREIGN KEY ("kind","section_key") REFERENCES "public"."football_section_definition"("kind","key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_featured" ADD CONSTRAINT "football_featured_hub_id_football_hub_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."football_hub"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_featured" ADD CONSTRAINT "football_featured_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_fixture" ADD CONSTRAINT "football_fixture_season_id_competition_id_football_season_id_competition_id_fk" FOREIGN KEY ("season_id","competition_id") REFERENCES "public"."football_season"("id","competition_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_fixture" ADD CONSTRAINT "football_fixture_home_id_team_kind_football_hub_id_kind_fk" FOREIGN KEY ("home_id","team_kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_fixture" ADD CONSTRAINT "football_fixture_away_id_team_kind_football_hub_id_kind_fk" FOREIGN KEY ("away_id","team_kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_fixture_alias" ADD CONSTRAINT "football_fixture_alias_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_fixture_alias" ADD CONSTRAINT "football_fixture_alias_verified_by_staff_user_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub" ADD CONSTRAINT "football_hub_logo_id_editorial_media_asset_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub" ADD CONSTRAINT "football_hub_cover_id_editorial_media_asset_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub" ADD CONSTRAINT "football_hub_kind_classification_football_classification_kind_key_fk" FOREIGN KEY ("kind","classification") REFERENCES "public"."football_classification"("kind","key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub_section" ADD CONSTRAINT "football_hub_section_hub_id_kind_football_hub_id_kind_fk" FOREIGN KEY ("hub_id","kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub_section" ADD CONSTRAINT "football_hub_section_kind_key_football_section_definition_kind_key_fk" FOREIGN KEY ("kind","key") REFERENCES "public"."football_section_definition"("kind","key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_hub_slug" ADD CONSTRAINT "football_hub_slug_hub_id_kind_football_hub_id_kind_fk" FOREIGN KEY ("hub_id","kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_membership" ADD CONSTRAINT "football_membership_season_id_football_season_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."football_season"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_membership" ADD CONSTRAINT "football_membership_team_id_team_kind_football_hub_id_kind_fk" FOREIGN KEY ("team_id","team_kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_primary" ADD CONSTRAINT "football_primary_hub_id_football_hub_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."football_hub"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_primary" ADD CONSTRAINT "football_primary_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_primary" ADD CONSTRAINT "football_primary_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_primary" ADD CONSTRAINT "football_primary_pending_article_id_editorial_article_id_fk" FOREIGN KEY ("pending_article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_primary" ADD CONSTRAINT "football_primary_pending_by_staff_user_id_fk" FOREIGN KEY ("pending_by") REFERENCES "public"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_fixture" ADD CONSTRAINT "football_publication_fixture_publication_id_editorial_publication_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."editorial_publication"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_fixture" ADD CONSTRAINT "football_publication_fixture_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_hub" ADD CONSTRAINT "football_publication_hub_publication_id_editorial_publication_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."editorial_publication"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_hub" ADD CONSTRAINT "football_publication_hub_hub_id_football_hub_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."football_hub"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_section" ADD CONSTRAINT "football_publication_section_publication_id_hub_id_football_publication_hub_publication_id_hub_id_fk" FOREIGN KEY ("publication_id","hub_id") REFERENCES "public"."football_publication_hub"("publication_id","hub_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_publication_section" ADD CONSTRAINT "football_publication_section_hub_id_section_key_football_hub_section_hub_id_key_fk" FOREIGN KEY ("hub_id","section_key") REFERENCES "public"."football_hub_section"("hub_id","key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_revision_fixture" ADD CONSTRAINT "football_revision_fixture_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_revision_fixture" ADD CONSTRAINT "football_revision_fixture_fixture_id_football_fixture_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."football_fixture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_revision_hub" ADD CONSTRAINT "football_revision_hub_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_revision_hub" ADD CONSTRAINT "football_revision_hub_hub_id_football_hub_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."football_hub"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "football_season" ADD CONSTRAINT "football_season_competition_id_competition_kind_football_hub_id_kind_fk" FOREIGN KEY ("competition_id","competition_kind") REFERENCES "public"."football_hub"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "football_alias_history_idx" ON "football_alias_event" USING btree ("alias_id","created_at");--> statement-breakpoint
CREATE INDEX "football_article_fixture_reverse" ON "football_article_fixture" USING btree ("fixture_id");--> statement-breakpoint
CREATE INDEX "football_article_hub_reverse" ON "football_article_hub" USING btree ("hub_id","article_id");--> statement-breakpoint
CREATE INDEX "football_article_section_reverse" ON "football_article_section" USING btree ("hub_id","section_key");--> statement-breakpoint
CREATE UNIQUE INDEX "football_feature_article_unique" ON "football_featured" USING btree ("hub_id","article_id");--> statement-breakpoint
CREATE UNIQUE INDEX "football_feature_order_unique" ON "football_featured" USING btree ("hub_id","position");--> statement-breakpoint
CREATE INDEX "football_fixture_calendar_idx" ON "football_fixture" USING btree ("status","kickoff","id");--> statement-breakpoint
CREATE INDEX "football_fixture_season_idx" ON "football_fixture" USING btree ("season_id","kickoff");--> statement-breakpoint
CREATE INDEX "football_fixture_home_idx" ON "football_fixture" USING btree ("home_id");--> statement-breakpoint
CREATE INDEX "football_fixture_away_idx" ON "football_fixture" USING btree ("away_id");--> statement-breakpoint
CREATE UNIQUE INDEX "football_alias_namespace_unique" ON "football_fixture_alias" USING btree ("namespace","external_id");--> statement-breakpoint
CREATE INDEX "football_alias_fixture_idx" ON "football_fixture_alias" USING btree ("fixture_id","state");--> statement-breakpoint
CREATE UNIQUE INDEX "football_hub_slug_unique" ON "football_hub" USING btree ("kind","slug");--> statement-breakpoint
CREATE INDEX "football_hub_directory_idx" ON "football_hub" USING btree ("kind","archived_at","classification","name");--> statement-breakpoint
CREATE UNIQUE INDEX "football_section_order_unique" ON "football_hub_section" USING btree ("hub_id","position");--> statement-breakpoint
CREATE INDEX "football_membership_team_idx" ON "football_membership" USING btree ("team_id","season_id");--> statement-breakpoint
CREATE UNIQUE INDEX "football_primary_hub_unique" ON "football_primary" USING btree ("hub_id") WHERE "football_primary"."hub_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "football_primary_fixture_unique" ON "football_primary" USING btree ("fixture_id") WHERE "football_primary"."fixture_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "football_primary_pending_idx" ON "football_primary" USING btree ("pending_article_id");--> statement-breakpoint
CREATE INDEX "football_publication_fixture_reverse" ON "football_publication_fixture" USING btree ("fixture_id","type","publication_id");--> statement-breakpoint
CREATE INDEX "football_publication_hub_reverse" ON "football_publication_hub" USING btree ("hub_id","publication_id");--> statement-breakpoint
CREATE INDEX "football_publication_section_reverse" ON "football_publication_section" USING btree ("hub_id","section_key","publication_id");--> statement-breakpoint
CREATE INDEX "football_revision_fixture_reverse" ON "football_revision_fixture" USING btree ("fixture_id");--> statement-breakpoint
CREATE INDEX "football_revision_hub_reverse" ON "football_revision_hub" USING btree ("hub_id");--> statement-breakpoint
CREATE UNIQUE INDEX "football_season_key_unique" ON "football_season" USING btree ("competition_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "football_season_current_unique" ON "football_season" USING btree ("competition_id") WHERE "football_season"."current";--> statement-breakpoint
CREATE INDEX "football_season_status_idx" ON "football_season" USING btree ("status","competition_id");