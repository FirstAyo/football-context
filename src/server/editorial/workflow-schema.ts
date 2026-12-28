import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { article, articleRevision, mediaAsset } from "./schema";
import { user } from "../identity/schema";
import type {
  ArticleInput,
  EditorialDocument,
} from "../../lib/editorial/content";
import type { WorkflowState } from "../../lib/editorial/workflow";
const time = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });
export type PublishedDocument = {
  football?: import("../../lib/football/contracts").PublishedFootball;
  id: string;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  body: EditorialDocument;
  contentType: string;
  category: { id: string; name: string; slug: string };
  collections: {
    id: string;
    kind: string;
    name: string;
    slug: string;
    position: number | null;
    description: string;
    introduction: string;
  }[];
  authors: {
    id: string;
    name: string;
    slug: string;
    biography: string;
    expertise: string[];
    credentials: string[];
    links: { label: string; url: string }[];
    imageId: string | null;
    contribution: string;
  }[];
  media: {
    id: string;
    width: number;
    height: number;
    alt: string;
    caption: string;
    credit: string;
    license: string;
    sourceUrl: string;
  }[];
  featuredImageId: string | null;
  featuredAlt: string;
  socialImageId: string | null;
  sources: ArticleInput["sources"];
  seo: {
    title: string;
    description: string;
    socialTitle: string;
    socialDescription: string;
    canonicalOverride: string;
    index: boolean;
  };
  correction: string;
  wordCount: number;
  readingMinutes: number;
  headings: { id: string; text: string; level: number }[];
};
export const approval = pgTable(
  "editorial_approval",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => articleRevision.id, { onDelete: "restrict" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id),
    method: text("method").notNull(),
    document: jsonb("document").$type<PublishedDocument>().notNull(),
    createdAt: time("created_at").notNull().defaultNow(),
    invalidatedAt: time("invalidated_at"),
  },
  (t) => [
    index("editorial_approval_article_idx").on(t.articleId),
    check(
      "editorial_approval_method_check",
      sql`${t.method} IN ('review','direct')`,
    ),
  ],
);
export const approvalMedia = pgTable(
  "editorial_approval_media",
  {
    id: uuid("id").primaryKey(),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => approval.id, { onDelete: "restrict" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAsset.id, { onDelete: "restrict" }),
  },
  (t) => [
    uniqueIndex("editorial_approval_media_unique").on(t.approvalId, t.mediaId),
    index("editorial_approval_media_asset_idx").on(t.mediaId),
  ],
);
export const publication = pgTable(
  "editorial_publication",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => approval.id, { onDelete: "restrict" }),
    jobId: uuid("job_id").unique(),
    actorId: text("actor_id").references(() => user.id),
    document: jsonb("document").$type<PublishedDocument>().notNull(),
    firstPublishedAt: time("first_published_at").notNull(),
    publishedAt: time("published_at").notNull(),
    modifiedAt: time("modified_at").notNull(),
  },
  (t) => [
    index("editorial_publication_article_idx").on(t.articleId, t.publishedAt),
  ],
);
export const workflow = pgTable(
  "editorial_workflow",
  {
    articleId: uuid("article_id")
      .primaryKey()
      .references(() => article.id, { onDelete: "restrict" }),
    state: text("state").$type<WorkflowState>().notNull().default("draft"),
    version: integer("version").notNull().default(0),
    reviewRevisionId: uuid("review_revision_id").references(
      () => articleRevision.id,
      { onDelete: "restrict" },
    ),
    approvalId: uuid("approval_id").references(() => approval.id, {
      onDelete: "restrict",
    }),
    publishedId: uuid("published_id").references(() => publication.id, {
      onDelete: "restrict",
    }),
    firstPublishedAt: time("first_published_at"),
    reviewerId: text("reviewer_id").references(() => user.id),
    submittedAt: time("submitted_at"),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("editorial_workflow_state_idx").on(t.state, t.updatedAt),
    check(
      "editorial_workflow_state_check",
      sql`${t.state} IN ('draft','submitted','reviewing','changes-requested','approved','scheduled','published','unpublished')`,
    ),
  ],
);
export const publishingJob = pgTable(
  "editorial_publishing_job",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => approval.id, { onDelete: "restrict" }),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => user.id),
    state: text("state").notNull().default("pending"),
    runAt: time("run_at").notNull(),
    timeZone: text("time_zone").notNull(),
    localTime: text("local_time").notNull(),
    fold: text("fold").notNull().default("reject"),
    nextAttemptAt: time("next_attempt_at").notNull(),
    attempts: integer("attempts").notNull().default(0),
    claimToken: uuid("claim_token"),
    leaseUntil: time("lease_until"),
    errorCode: text("error_code"),
    finishedAt: time("finished_at"),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("editorial_job_due_idx").on(t.state, t.nextAttemptAt, t.runAt),
    uniqueIndex("editorial_job_active_unique")
      .on(t.articleId)
      .where(sql`${t.state} IN ('pending','running')`),
    check(
      "editorial_job_state_check",
      sql`${t.state} IN ('pending','running','completed','cancelled','failed')`,
    ),
    check("editorial_job_attempts_check", sql`${t.attempts} BETWEEN 0 AND 5`),
  ],
);
export const workflowEvent = pgTable(
  "editorial_workflow_event",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    actorId: text("actor_id").references(() => user.id),
    kind: text("kind").notNull(),
    revisionId: uuid("revision_id").references(() => articleRevision.id, {
      onDelete: "restrict",
    }),
    note: text("note").notNull().default(""),
    jobId: uuid("job_id").references(() => publishingJob.id, {
      onDelete: "restrict",
    }),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [index("editorial_workflow_history_idx").on(t.articleId, t.createdAt)],
);
export const editorialTask = pgTable(
  "editorial_task",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .unique()
      .references(() => article.id, { onDelete: "restrict" }),
    writerId: text("writer_id").references(() => user.id),
    reviewerId: text("reviewer_id").references(() => user.id),
    collaborators: jsonb("collaborators")
      .$type<string[]>()
      .notNull()
      .default([]),
    description: text("description").notNull().default(""),
    priority: text("priority").notNull().default("normal"),
    status: text("status").notNull().default("open"),
    deadline: time("deadline"),
    timeZone: text("time_zone").notNull().default("UTC"),
    version: integer("version").notNull().default(1),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("editorial_task_writer_idx").on(t.writerId, t.status, t.deadline),
    index("editorial_task_reviewer_idx").on(t.reviewerId, t.status),
    check(
      "editorial_task_status_check",
      sql`${t.status} IN ('open','in-progress','completed','cancelled')`,
    ),
    check(
      "editorial_task_priority_check",
      sql`${t.priority} IN ('low','normal','high','urgent')`,
    ),
  ],
);
export const notification = pgTable(
  "editorial_notification",
  {
    id: uuid("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id),
    eventId: uuid("event_id")
      .notNull()
      .references(() => workflowEvent.id),
    kind: text("kind").notNull(),
    readAt: time("read_at"),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("editorial_notification_dedupe").on(t.userId, t.eventId),
    index("editorial_notification_owner_idx").on(
      t.userId,
      t.readAt,
      t.createdAt,
    ),
  ],
);
export const staffPreference = pgTable("editorial_staff_preference", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  timeZone: text("time_zone").notNull().default("UTC"),
});
export const workerHeartbeat = pgTable("editorial_worker_heartbeat", {
  id: uuid("id").primaryKey(),
  lastSeenAt: time("last_seen_at").notNull(),
  startedAt: time("started_at").notNull(),
  stopping: boolean("stopping").notNull().default(false),
});
export const deliveryEvent = pgTable(
  "editorial_delivery_event",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id),
    kind: text("kind").notNull(),
    publicationId: uuid("publication_id").references(() => publication.id),
    slug: text("slug").notNull(),
    previousSlug: text("previous_slug"),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [index("editorial_delivery_cursor_idx").on(t.createdAt, t.id)],
);
