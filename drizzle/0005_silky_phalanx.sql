CREATE TABLE "editorial_article" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"title" text NOT NULL,
	"subtitle" text DEFAULT '' NOT NULL,
	"excerpt" text DEFAULT '' NOT NULL,
	"slug" text NOT NULL,
	"content_type" text DEFAULT 'article' NOT NULL,
	"category_id" uuid NOT NULL,
	"category_kind" text DEFAULT 'category' NOT NULL,
	"body" jsonb NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"plain_text" text NOT NULL,
	"word_count" integer NOT NULL,
	"reading_minutes" integer NOT NULL,
	"headings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_mutation_id" uuid,
	"last_mutation_hash" text,
	"featured_image_id" uuid,
	"featured_alt" text DEFAULT '' NOT NULL,
	"social_image_id" uuid,
	"seo_title" text DEFAULT '' NOT NULL,
	"seo_description" text DEFAULT '' NOT NULL,
	"social_title" text DEFAULT '' NOT NULL,
	"social_description" text DEFAULT '' NOT NULL,
	"canonical_override" text DEFAULT '' NOT NULL,
	"canonical_reason" text DEFAULT '' NOT NULL,
	"intended_indexing" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_article_slug_unique" UNIQUE("slug"),
	CONSTRAINT "editorial_article_last_mutation_id_unique" UNIQUE("last_mutation_id"),
	CONSTRAINT "editorial_article_category_check" CHECK ("editorial_article"."category_kind"='category'),
	CONSTRAINT "editorial_article_version_check" CHECK ("editorial_article"."version">0 AND "editorial_article"."schema_version"=1)
);
--> statement-breakpoint
CREATE TABLE "editorial_article_author" (
	"article_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"contribution" text DEFAULT 'Author' NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "editorial_article_author_article_id_author_id_pk" PRIMARY KEY("article_id","author_id")
);
--> statement-breakpoint
CREATE TABLE "editorial_article_collection" (
	"article_id" uuid NOT NULL,
	"collection_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"position" integer,
	CONSTRAINT "editorial_article_collection_article_id_collection_id_pk" PRIMARY KEY("article_id","collection_id"),
	CONSTRAINT "editorial_membership_kind_check" CHECK ("editorial_article_collection"."kind" IN ('tag','topic','series')),
	CONSTRAINT "editorial_membership_position_check" CHECK (("editorial_article_collection"."kind"='series' AND "editorial_article_collection"."position">0) OR ("editorial_article_collection"."kind"<>'series' AND "editorial_article_collection"."position" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "editorial_article_revision" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"author_id" text NOT NULL,
	"reason" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_article_source" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"label" text NOT NULL,
	"url" text NOT NULL,
	"accessed_on" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_author" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"biography" text DEFAULT '' NOT NULL,
	"expertise" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"credentials" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"image_id" uuid,
	"staff_user_id" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_author_slug_unique" UNIQUE("slug"),
	CONSTRAINT "editorial_author_staff_user_id_unique" UNIQUE("staff_user_id")
);
--> statement-breakpoint
CREATE TABLE "editorial_collection" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"introduction" text DEFAULT '' NOT NULL,
	"seo_title" text DEFAULT '' NOT NULL,
	"seo_description" text DEFAULT '' NOT NULL,
	"parent_id" uuid,
	"featured_image_id" uuid,
	"position" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"discoverable" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_collection_kind_check" CHECK ("editorial_collection"."kind" IN ('category','tag','topic','series')),
	CONSTRAINT "editorial_collection_parent_check" CHECK ("editorial_collection"."parent_id" IS NULL OR ("editorial_collection"."kind" IN ('category','topic') AND "editorial_collection"."parent_id" <> "editorial_collection"."id"))
);
--> statement-breakpoint
CREATE TABLE "editorial_media_asset" (
	"id" uuid PRIMARY KEY NOT NULL,
	"uploaded_by" text NOT NULL,
	"folder_id" uuid,
	"name" text NOT NULL,
	"hash" text NOT NULL,
	"object_prefix" text NOT NULL,
	"state" text DEFAULT 'uploading' NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer DEFAULT 0 NOT NULL,
	"height" integer DEFAULT 0 NOT NULL,
	"source_width" integer DEFAULT 0 NOT NULL,
	"source_height" integer DEFAULT 0 NOT NULL,
	"retained_master" boolean DEFAULT false NOT NULL,
	"alt" text DEFAULT '' NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"credit" text DEFAULT '' NOT NULL,
	"source_url" text DEFAULT '' NOT NULL,
	"license" text DEFAULT '' NOT NULL,
	"rights" text DEFAULT '' NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_media_asset_object_prefix_unique" UNIQUE("object_prefix"),
	CONSTRAINT "editorial_media_state_check" CHECK ("editorial_media_asset"."state" IN ('uploading','ready','cleanup','deleting')),
	CONSTRAINT "editorial_media_bytes_check" CHECK ("editorial_media_asset"."bytes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "editorial_media_folder" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_media_folder_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "editorial_media_usage" (
	"id" uuid PRIMARY KEY NOT NULL,
	"media_id" uuid NOT NULL,
	"article_id" uuid,
	"revision_id" uuid,
	"kind" text NOT NULL,
	CONSTRAINT "editorial_media_usage_target_check" CHECK (("editorial_media_usage"."article_id" IS NOT NULL) <> ("editorial_media_usage"."revision_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "editorial_article_slug" (
	"slug" text PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_collection_kind_unique" ON "editorial_collection" USING btree ("id","kind");
--> statement-breakpoint
ALTER TABLE "editorial_article" ADD CONSTRAINT "editorial_article_created_by_staff_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article" ADD CONSTRAINT "editorial_article_updated_by_staff_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article" ADD CONSTRAINT "editorial_article_featured_image_id_editorial_media_asset_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article" ADD CONSTRAINT "editorial_article_social_image_id_editorial_media_asset_id_fk" FOREIGN KEY ("social_image_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article" ADD CONSTRAINT "editorial_article_category_id_category_kind_editorial_collection_id_kind_fk" FOREIGN KEY ("category_id","category_kind") REFERENCES "public"."editorial_collection"("id","kind") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_author" ADD CONSTRAINT "editorial_article_author_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_author" ADD CONSTRAINT "editorial_article_author_author_id_editorial_author_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."editorial_author"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_collection" ADD CONSTRAINT "editorial_article_collection_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_collection" ADD CONSTRAINT "editorial_article_collection_collection_id_kind_editorial_collection_id_kind_fk" FOREIGN KEY ("collection_id","kind") REFERENCES "public"."editorial_collection"("id","kind") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_revision" ADD CONSTRAINT "editorial_article_revision_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_revision" ADD CONSTRAINT "editorial_article_revision_author_id_staff_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_source" ADD CONSTRAINT "editorial_article_source_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_author" ADD CONSTRAINT "editorial_author_image_id_editorial_media_asset_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_author" ADD CONSTRAINT "editorial_author_staff_user_id_staff_user_id_fk" FOREIGN KEY ("staff_user_id") REFERENCES "public"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_collection" ADD CONSTRAINT "editorial_collection_parent_id_editorial_collection_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."editorial_collection"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_collection" ADD CONSTRAINT "editorial_collection_featured_image_id_editorial_media_asset_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_media_asset" ADD CONSTRAINT "editorial_media_asset_uploaded_by_staff_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_media_asset" ADD CONSTRAINT "editorial_media_asset_folder_id_editorial_media_folder_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."editorial_media_folder"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_media_usage" ADD CONSTRAINT "editorial_media_usage_media_id_editorial_media_asset_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_media_usage" ADD CONSTRAINT "editorial_media_usage_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_media_usage" ADD CONSTRAINT "editorial_media_usage_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_article_slug" ADD CONSTRAINT "editorial_article_slug_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editorial_article_owner_idx" ON "editorial_article" USING btree ("created_by","updated_at");--> statement-breakpoint
CREATE INDEX "editorial_article_updated_idx" ON "editorial_article" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "editorial_article_category_idx" ON "editorial_article" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "editorial_article_search_idx" ON "editorial_article" USING gin (to_tsvector('simple',"title" || ' ' || "plain_text"));--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_author_position_unique" ON "editorial_article_author" USING btree ("article_id","position");--> statement-breakpoint
CREATE INDEX "editorial_author_usage_idx" ON "editorial_article_author" USING btree ("author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_series_position_unique" ON "editorial_article_collection" USING btree ("collection_id","position") WHERE "editorial_article_collection"."kind"='series';--> statement-breakpoint
CREATE INDEX "editorial_membership_collection_idx" ON "editorial_article_collection" USING btree ("collection_id");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_revision_version_unique" ON "editorial_article_revision" USING btree ("article_id","version");--> statement-breakpoint
CREATE INDEX "editorial_revision_article_time_idx" ON "editorial_article_revision" USING btree ("article_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_source_position_unique" ON "editorial_article_source" USING btree ("article_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_collection_slug_unique" ON "editorial_collection" USING btree ("kind","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_collection_name_unique" ON "editorial_collection" USING btree ("kind","normalized_name");--> statement-breakpoint
--> statement-breakpoint
CREATE INDEX "editorial_collection_kind_order_idx" ON "editorial_collection" USING btree ("kind","position");--> statement-breakpoint
CREATE INDEX "editorial_media_uploader_idx" ON "editorial_media_asset" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "editorial_media_created_idx" ON "editorial_media_asset" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "editorial_media_hash_idx" ON "editorial_media_asset" USING btree ("hash");--> statement-breakpoint
CREATE INDEX "editorial_media_folder_idx" ON "editorial_media_asset" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "editorial_media_usage_media_idx" ON "editorial_media_usage" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "editorial_media_usage_article_idx" ON "editorial_media_usage" USING btree ("article_id");