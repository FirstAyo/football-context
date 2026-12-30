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
  primaryKey,
  foreignKey,
  check,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "../identity/schema";
import type { Rendition } from "../../lib/image-variants";
import type {
  ArticleInput,
  EditorialDocument,
} from "../../lib/editorial/content";
const time = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });
export const mediaFolder = pgTable("editorial_media_folder", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: time("created_at").notNull().defaultNow(),
});
export const mediaAsset = pgTable(
  "editorial_media_asset",
  {
    id: uuid("id").primaryKey(),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => user.id),
    folderId: uuid("folder_id").references(() => mediaFolder.id, {
      onDelete: "restrict",
    }),
    name: text("name").notNull(),
    hash: text("hash").notNull(),
    objectPrefix: text("object_prefix").notNull().unique(),
    state: text("state").notNull().default("uploading"),
    bytes: integer("bytes").notNull(),
    width: integer("width").notNull().default(0),
    height: integer("height").notNull().default(0),
    sourceWidth: integer("source_width").notNull().default(0),
    sourceHeight: integer("source_height").notNull().default(0),
    retainedMaster: boolean("retained_master").notNull().default(false),
    alt: text("alt").notNull().default(""),
    caption: text("caption").notNull().default(""),
    credit: text("credit").notNull().default(""),
    sourceUrl: text("source_url").notNull().default(""),
    license: text("license").notNull().default(""),
    rights: text("rights").notNull().default(""),
    archivedAt: time("archived_at"),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("editorial_media_uploader_idx").on(t.uploadedBy),
    index("editorial_media_created_idx").on(t.createdAt),
    index("editorial_media_hash_idx").on(t.hash),
    index("editorial_media_folder_idx").on(t.folderId),
    check(
      "editorial_media_state_check",
      sql`${t.state} IN ('uploading','ready','cleanup','deleting')`,
    ),
    check("editorial_media_bytes_check", sql`${t.bytes} >= 0`),
  ],
);

export const mediaVariants = pgTable("editorial_media_variants", {
  assetId: uuid("asset_id").primaryKey().references(() => mediaAsset.id, { onDelete: "cascade" }),
  state: text("state").notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  items: jsonb("items").$type<Rendition[]>().notNull().default([]),
  updatedAt: time("updated_at").notNull().defaultNow(),
}, (t) => [
  index("editorial_media_variants_queue_idx").on(t.state, t.updatedAt),
  check("editorial_media_variants_state_check", sql`${t.state} IN ('queued','ready','failed')`),
  check("editorial_media_variants_attempts_check", sql`${t.attempts} BETWEEN 0 AND 3`),
]);

// Shared attributes, separate typed concepts: categories, tags, topics and series
// have distinct routes/permissions and constrained relationship kinds.
export const collection = pgTable(
  "editorial_collection",
  {
    id: uuid("id").primaryKey(),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    introduction: text("introduction").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    parentId: uuid("parent_id").references((): AnyPgColumn => collection.id, {
      onDelete: "restrict",
    }),
    featuredImageId: uuid("featured_image_id").references(() => mediaAsset.id, {
      onDelete: "restrict",
    }),
    position: integer("position").notNull().default(0),
    archivedAt: time("archived_at"),
    discoverable: boolean("discoverable").notNull().default(false),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("editorial_collection_slug_unique").on(t.kind, t.slug),
    uniqueIndex("editorial_collection_name_unique").on(
      t.kind,
      t.normalizedName,
    ),
    uniqueIndex("editorial_collection_kind_unique").on(t.id, t.kind),
    index("editorial_collection_kind_order_idx").on(t.kind, t.position),
    check(
      "editorial_collection_kind_check",
      sql`${t.kind} IN ('category','tag','topic','series')`,
    ),
    check(
      "editorial_collection_parent_check",
      sql`${t.parentId} IS NULL OR (${t.kind} IN ('category','topic') AND ${t.parentId} <> ${t.id})`,
    ),
  ],
);
export const author = pgTable("editorial_author", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  biography: text("biography").notNull().default(""),
  expertise: jsonb("expertise").$type<string[]>().notNull().default([]),
  credentials: jsonb("credentials").$type<string[]>().notNull().default([]),
  links: jsonb("links")
    .$type<{ label: string; url: string }[]>()
    .notNull()
    .default([]),
  imageId: uuid("image_id").references(() => mediaAsset.id, {
    onDelete: "restrict",
  }),
  staffUserId: text("staff_user_id")
    .unique()
    .references(() => user.id, { onDelete: "restrict" }),
  archivedAt: time("archived_at"),
  createdAt: time("created_at").notNull().defaultNow(),
  updatedAt: time("updated_at").notNull().defaultNow(),
});
export const article = pgTable(
  "editorial_article",
  {
    id: uuid("id").primaryKey(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => user.id),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    slug: text("slug").notNull().unique(),
    contentType: text("content_type").notNull().default("article"),
    categoryId: uuid("category_id").notNull(),
    categoryKind: text("category_kind").notNull().default("category"),
    body: jsonb("body").$type<EditorialDocument>().notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    version: integer("version").notNull().default(1),
    plainText: text("plain_text").notNull(),
    wordCount: integer("word_count").notNull(),
    readingMinutes: integer("reading_minutes").notNull(),
    headings: jsonb("headings")
      .$type<{ id: string; text: string; level: number }[]>()
      .notNull()
      .default([]),
    lastMutationId: uuid("last_mutation_id").unique(),
    lastMutationHash: text("last_mutation_hash"),
    featuredImageId: uuid("featured_image_id").references(() => mediaAsset.id, {
      onDelete: "restrict",
    }),
    featuredAlt: text("featured_alt").notNull().default(""),
    socialImageId: uuid("social_image_id").references(() => mediaAsset.id, {
      onDelete: "restrict",
    }),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    socialTitle: text("social_title").notNull().default(""),
    socialDescription: text("social_description").notNull().default(""),
    canonicalOverride: text("canonical_override").notNull().default(""),
    canonicalReason: text("canonical_reason").notNull().default(""),
    intendedIndexing: boolean("intended_indexing").notNull().default(true),
    archivedAt: time("archived_at"),
    deletedAt: time("deleted_at"),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.categoryId, t.categoryKind],
      foreignColumns: [collection.id, collection.kind],
    }),
    check(
      "editorial_article_category_check",
      sql`${t.categoryKind}='category'`,
    ),
    check(
      "editorial_article_version_check",
      sql`${t.version}>0 AND ${t.schemaVersion}=1`,
    ),
    index("editorial_article_owner_idx").on(t.createdBy, t.updatedAt),
    index("editorial_article_updated_idx").on(t.updatedAt),
    index("editorial_article_category_idx").on(t.categoryId),
    index("editorial_article_search_idx").using(
      "gin",
      sql`to_tsvector('simple',${t.title} || ' ' || ${t.plainText})`,
    ),
  ],
);
export const articleRevision = pgTable(
  "editorial_article_revision",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    version: integer("version").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id),
    reason: text("reason").notNull(),
    snapshot: jsonb("snapshot").$type<ArticleInput>().notNull(),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("editorial_revision_version_unique").on(t.articleId, t.version),
    index("editorial_revision_article_time_idx").on(t.articleId, t.createdAt),
  ],
);
export const articleSource = pgTable(
  "editorial_article_source",
  {
    id: uuid("id").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    label: text("label").notNull(),
    url: text("url").notNull(),
    accessedOn: text("accessed_on").notNull().default(""),
    position: integer("position").notNull(),
  },
  (t) => [
    uniqueIndex("editorial_source_position_unique").on(t.articleId, t.position),
  ],
);
export const articleAuthor = pgTable(
  "editorial_article_author",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => author.id, { onDelete: "restrict" }),
    contribution: text("contribution").notNull().default("Author"),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.authorId] }),
    uniqueIndex("editorial_author_position_unique").on(t.articleId, t.position),
    index("editorial_author_usage_idx").on(t.authorId),
  ],
);
export const articleCollection = pgTable(
  "editorial_article_collection",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    collectionId: uuid("collection_id").notNull(),
    kind: text("kind").notNull(),
    position: integer("position"),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.collectionId] }),
    foreignKey({
      columns: [t.collectionId, t.kind],
      foreignColumns: [collection.id, collection.kind],
    }),
    check(
      "editorial_membership_kind_check",
      sql`${t.kind} IN ('tag','topic','series')`,
    ),
    check(
      "editorial_membership_position_check",
      sql`(${t.kind}='series' AND ${t.position}>0) OR (${t.kind}<>'series' AND ${t.position} IS NULL)`,
    ),
    uniqueIndex("editorial_series_position_unique")
      .on(t.collectionId, t.position)
      .where(sql`${t.kind}='series'`),
    index("editorial_membership_collection_idx").on(t.collectionId),
  ],
);
export const slugHistory = pgTable("editorial_article_slug", {
  slug: text("slug").primaryKey(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => article.id, { onDelete: "restrict" }),
  createdAt: time("created_at").notNull().defaultNow(),
});
export const mediaUsage = pgTable(
  "editorial_media_usage",
  {
    id: uuid("id").primaryKey(),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAsset.id, { onDelete: "restrict" }),
    articleId: uuid("article_id").references(() => article.id, {
      onDelete: "restrict",
    }),
    revisionId: uuid("revision_id").references(() => articleRevision.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
  },
  (t) => [
    index("editorial_media_usage_media_idx").on(t.mediaId),
    index("editorial_media_usage_article_idx").on(t.articleId),
    check(
      "editorial_media_usage_target_check",
      sql`(${t.articleId} IS NOT NULL) <> (${t.revisionId} IS NOT NULL)`,
    ),
  ],
);

export const publicationSettings = pgTable("editorial_site_settings", {
  key: text("key").primaryKey(),
  version: integer("version").notNull(),
  config: jsonb("config").notNull(),
  presentation: jsonb("presentation"),
  search: jsonb("search"),
  updatedAt: time("updated_at").notNull().defaultNow(),
});

export const websiteDraft = pgTable("editorial_website_draft", {
  scope: text("scope").primaryKey(),
  revision: integer("revision").notNull(),
  data: jsonb("data"),
  actorId: uuid("actor_id"),
  updatedAt: time("updated_at").notNull().defaultNow(),
});

export const websiteEdition = pgTable(
  "editorial_website_edition",
  {
    scope: text("scope").notNull(),
    version: integer("version").notNull(),
    data: jsonb("data").notNull(),
    actorId: uuid("actor_id"),
    publishedAt: time("published_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.scope, t.version] })],
);
