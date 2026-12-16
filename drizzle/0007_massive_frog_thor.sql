CREATE TABLE "editorial_approval" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"revision_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"method" text NOT NULL,
	"document" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"invalidated_at" timestamp with time zone,
	CONSTRAINT "editorial_approval_method_check" CHECK ("editorial_approval"."method" IN ('review','direct'))
);
--> statement-breakpoint
CREATE TABLE "editorial_approval_media" (
	"id" uuid PRIMARY KEY NOT NULL,
	"approval_id" uuid NOT NULL,
	"media_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_delivery_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"publication_id" uuid,
	"slug" text NOT NULL,
	"previous_slug" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_task" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"writer_id" text,
	"reviewer_id" text,
	"collaborators" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"priority" text DEFAULT 'normal' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"deadline" timestamp with time zone,
	"time_zone" text DEFAULT 'UTC' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_task_article_id_unique" UNIQUE("article_id"),
	CONSTRAINT "editorial_task_status_check" CHECK ("editorial_task"."status" IN ('open','in-progress','completed','cancelled')),
	CONSTRAINT "editorial_task_priority_check" CHECK ("editorial_task"."priority" IN ('low','normal','high','urgent'))
);
--> statement-breakpoint
CREATE TABLE "editorial_notification" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"article_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_publication" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"approval_id" uuid NOT NULL,
	"job_id" uuid,
	"actor_id" text,
	"document" jsonb NOT NULL,
	"first_published_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"modified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "editorial_publication_job_id_unique" UNIQUE("job_id")
);
--> statement-breakpoint
CREATE TABLE "editorial_publishing_job" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"approval_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"run_at" timestamp with time zone NOT NULL,
	"time_zone" text NOT NULL,
	"local_time" text NOT NULL,
	"fold" text DEFAULT 'reject' NOT NULL,
	"next_attempt_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"claim_token" uuid,
	"lease_until" timestamp with time zone,
	"error_code" text,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_job_state_check" CHECK ("editorial_publishing_job"."state" IN ('pending','running','completed','cancelled','failed')),
	CONSTRAINT "editorial_job_attempts_check" CHECK ("editorial_publishing_job"."attempts" BETWEEN 0 AND 5)
);
--> statement-breakpoint
CREATE TABLE "editorial_staff_preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"time_zone" text DEFAULT 'UTC' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_worker_heartbeat" (
	"id" uuid PRIMARY KEY NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"stopping" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_workflow" (
	"article_id" uuid PRIMARY KEY NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"review_revision_id" uuid,
	"approval_id" uuid,
	"published_id" uuid,
	"first_published_at" timestamp with time zone,
	"reviewer_id" text,
	"submitted_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_workflow_state_check" CHECK ("editorial_workflow"."state" IN ('draft','submitted','reviewing','changes-requested','approved','scheduled','published','unpublished'))
);
--> statement-breakpoint
CREATE TABLE "editorial_workflow_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"actor_id" text,
	"kind" text NOT NULL,
	"revision_id" uuid,
	"note" text DEFAULT '' NOT NULL,
	"job_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "editorial_approval" ADD CONSTRAINT "editorial_approval_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_approval" ADD CONSTRAINT "editorial_approval_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_approval" ADD CONSTRAINT "editorial_approval_actor_id_staff_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_approval_media" ADD CONSTRAINT "editorial_approval_media_approval_id_editorial_approval_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."editorial_approval"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_approval_media" ADD CONSTRAINT "editorial_approval_media_media_id_editorial_media_asset_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."editorial_media_asset"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_delivery_event" ADD CONSTRAINT "editorial_delivery_event_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_delivery_event" ADD CONSTRAINT "editorial_delivery_event_publication_id_editorial_publication_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."editorial_publication"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_task" ADD CONSTRAINT "editorial_task_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_task" ADD CONSTRAINT "editorial_task_writer_id_staff_user_id_fk" FOREIGN KEY ("writer_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_task" ADD CONSTRAINT "editorial_task_reviewer_id_staff_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_notification" ADD CONSTRAINT "editorial_notification_user_id_staff_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_notification" ADD CONSTRAINT "editorial_notification_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_notification" ADD CONSTRAINT "editorial_notification_event_id_editorial_workflow_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."editorial_workflow_event"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publication" ADD CONSTRAINT "editorial_publication_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publication" ADD CONSTRAINT "editorial_publication_approval_id_editorial_approval_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."editorial_approval"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publication" ADD CONSTRAINT "editorial_publication_actor_id_staff_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publishing_job" ADD CONSTRAINT "editorial_publishing_job_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publishing_job" ADD CONSTRAINT "editorial_publishing_job_approval_id_editorial_approval_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."editorial_approval"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_publishing_job" ADD CONSTRAINT "editorial_publishing_job_requested_by_staff_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_staff_preference" ADD CONSTRAINT "editorial_staff_preference_user_id_staff_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow" ADD CONSTRAINT "editorial_workflow_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow" ADD CONSTRAINT "editorial_workflow_review_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("review_revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow" ADD CONSTRAINT "editorial_workflow_approval_id_editorial_approval_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."editorial_approval"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow" ADD CONSTRAINT "editorial_workflow_published_id_editorial_publication_id_fk" FOREIGN KEY ("published_id") REFERENCES "public"."editorial_publication"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow" ADD CONSTRAINT "editorial_workflow_reviewer_id_staff_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow_event" ADD CONSTRAINT "editorial_workflow_event_article_id_editorial_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."editorial_article"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow_event" ADD CONSTRAINT "editorial_workflow_event_actor_id_staff_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow_event" ADD CONSTRAINT "editorial_workflow_event_revision_id_editorial_article_revision_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."editorial_article_revision"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editorial_workflow_event" ADD CONSTRAINT "editorial_workflow_event_job_id_editorial_publishing_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."editorial_publishing_job"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editorial_approval_article_idx" ON "editorial_approval" USING btree ("article_id");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_approval_media_unique" ON "editorial_approval_media" USING btree ("approval_id","media_id");--> statement-breakpoint
CREATE INDEX "editorial_approval_media_asset_idx" ON "editorial_approval_media" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "editorial_delivery_cursor_idx" ON "editorial_delivery_event" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "editorial_task_writer_idx" ON "editorial_task" USING btree ("writer_id","status","deadline");--> statement-breakpoint
CREATE INDEX "editorial_task_reviewer_idx" ON "editorial_task" USING btree ("reviewer_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_notification_dedupe" ON "editorial_notification" USING btree ("user_id","event_id");--> statement-breakpoint
CREATE INDEX "editorial_notification_owner_idx" ON "editorial_notification" USING btree ("user_id","read_at","created_at");--> statement-breakpoint
CREATE INDEX "editorial_publication_article_idx" ON "editorial_publication" USING btree ("article_id","published_at");--> statement-breakpoint
CREATE INDEX "editorial_job_due_idx" ON "editorial_publishing_job" USING btree ("state","next_attempt_at","run_at");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_job_active_unique" ON "editorial_publishing_job" USING btree ("article_id") WHERE "editorial_publishing_job"."state" IN ('pending','running');--> statement-breakpoint
CREATE INDEX "editorial_workflow_state_idx" ON "editorial_workflow" USING btree ("state","updated_at");--> statement-breakpoint
CREATE INDEX "editorial_workflow_history_idx" ON "editorial_workflow_event" USING btree ("article_id","created_at");