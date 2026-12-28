import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  date,
  jsonb,
  boolean,
  index,
  uniqueIndex,
  unique,
  primaryKey,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  article,
  articleRevision,
  mediaAsset,
  collection,
} from "../editorial/schema";
import { publication } from "../editorial/workflow-schema";
import { user } from "../identity/schema";
import type { HubKind } from "../../lib/football/contracts";
const time = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });
export const classification = pgTable(
  "football_classification",
  {
    kind: text("kind").$type<HubKind>().notNull(),
    key: text("key").notNull(),
    label: text("label").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.key] }),
    check(
      "football_classification_kind",
      sql`${t.kind} IN ('competition','team')`,
    ),
  ],
);
export const sectionDefinition = pgTable(
  "football_section_definition",
  {
    kind: text("kind").$type<HubKind>().notNull(),
    key: text("key").notNull(),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.key] }),
    check("football_definition_kind", sql`${t.kind} IN ('competition','team')`),
  ],
);
export const categorySuggestion = pgTable(
  "football_category_suggestion",
  {
    categoryId: uuid("category_id")
      .notNull()
      .references(() => collection.id, { onDelete: "restrict" }),
    kind: text("kind").$type<HubKind>().notNull(),
    sectionKey: text("section_key").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.categoryId, t.kind, t.sectionKey] }),
    foreignKey({
      columns: [t.kind, t.sectionKey],
      foreignColumns: [sectionDefinition.kind, sectionDefinition.key],
    }).onDelete("restrict"),
  ],
);
export const hub = pgTable(
  "football_hub",
  {
    id: uuid("id").primaryKey(),
    kind: text("kind").$type<HubKind>().notNull(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull().default(""),
    slug: text("slug").notNull(),
    alternativeNames: jsonb("alternative_names")
      .$type<string[]>()
      .notNull()
      .default([]),
    classification: text("classification").notNull(),
    governingOrganization: text("governing_organization").notNull().default(""),
    region: text("region").notNull().default(""),
    founded: text("founded").notNull().default(""),
    stadium: text("stadium").notNull().default(""),
    description: text("description").notNull().default(""),
    overview: text("overview").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    logoId: uuid("logo_id").references(() => mediaAsset.id, {
      onDelete: "restrict",
    }),
    coverId: uuid("cover_id").references(() => mediaAsset.id, {
      onDelete: "restrict",
    }),
    visible: boolean("visible").notNull().default(false),
    ready: boolean("ready").notNull().default(false),
    archivedAt: time("archived_at"),
    version: integer("version").notNull().default(1),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    unique("football_hub_identity_kind").on(t.id, t.kind),
    uniqueIndex("football_hub_slug_unique").on(t.kind, t.slug),
    index("football_hub_directory_idx").on(
      t.kind,
      t.archivedAt,
      t.classification,
      t.name,
    ),
    foreignKey({
      columns: [t.kind, t.classification],
      foreignColumns: [classification.kind, classification.key],
    }).onDelete("restrict"),
    check(
      "football_hub_ready",
      sql`NOT ${t.ready} OR length(trim(${t.overview}))>0`,
    ),
    check("football_hub_version", sql`${t.version}>0`),
  ],
);
export const hubSlug = pgTable(
  "football_hub_slug",
  {
    kind: text("kind").$type<HubKind>().notNull(),
    slug: text("slug").notNull(),
    hubId: uuid("hub_id").notNull(),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.slug] }),
    foreignKey({
      columns: [t.hubId, t.kind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
  ],
);
export const season = pgTable(
  "football_season",
  {
    id: uuid("id").primaryKey(),
    competitionId: uuid("competition_id").notNull(),
    competitionKind: text("competition_kind").notNull().default("competition"),
    name: text("name").notNull(),
    key: text("key").notNull(),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    status: text("status").notNull().default("upcoming"),
    current: boolean("current").notNull().default(false),
    version: integer("version").notNull().default(1),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    unique("football_season_comp_identity").on(t.id, t.competitionId),
    uniqueIndex("football_season_key_unique").on(t.competitionId, t.key),
    uniqueIndex("football_season_current_unique")
      .on(t.competitionId)
      .where(sql`${t.current}`),
    index("football_season_status_idx").on(t.status, t.competitionId),
    foreignKey({
      columns: [t.competitionId, t.competitionKind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
    check("football_season_comp_kind", sql`${t.competitionKind}='competition'`),
    check(
      "football_season_status",
      sql`${t.status} IN ('upcoming','active','completed','archived')`,
    ),
    check(
      "football_season_dates",
      sql`${t.startsOn} IS NULL OR ${t.endsOn} IS NULL OR ${t.startsOn}<=${t.endsOn}`,
    ),
    check(
      "football_season_current",
      sql`NOT (${t.current} AND ${t.status}='archived')`,
    ),
  ],
);
export const membership = pgTable(
  "football_membership",
  {
    seasonId: uuid("season_id")
      .notNull()
      .references(() => season.id, { onDelete: "restrict" }),
    teamId: uuid("team_id").notNull(),
    teamKind: text("team_kind").notNull().default("team"),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.seasonId, t.teamId] }),
    index("football_membership_team_idx").on(t.teamId, t.seasonId),
    foreignKey({
      columns: [t.teamId, t.teamKind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
    check("football_membership_team_kind", sql`${t.teamKind}='team'`),
  ],
);
export const fixture = pgTable(
  "football_fixture",
  {
    id: uuid("id").primaryKey(),
    competitionId: uuid("competition_id").notNull(),
    seasonId: uuid("season_id").notNull(),
    homeId: uuid("home_id").notNull(),
    awayId: uuid("away_id").notNull(),
    teamKind: text("team_kind").notNull().default("team"),
    kickoff: time("kickoff").notNull(),
    timeZone: text("time_zone").notNull(),
    venue: text("venue").notNull().default(""),
    round: text("round").notNull().default(""),
    status: text("status").notNull().default("upcoming"),
    previousStatus: text("previous_status"),
    membershipPolicy: text("membership_policy").notNull().default("strict"),
    membershipReason: text("membership_reason").notNull().default(""),
    version: integer("version").notNull().default(1),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.seasonId, t.competitionId],
      foreignColumns: [season.id, season.competitionId],
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.homeId, t.teamKind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.awayId, t.teamKind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
    index("football_fixture_calendar_idx").on(t.status, t.kickoff, t.id),
    index("football_fixture_season_idx").on(t.seasonId, t.kickoff),
    index("football_fixture_home_idx").on(t.homeId),
    index("football_fixture_away_idx").on(t.awayId),
    check(
      "football_fixture_teams",
      sql`${t.homeId}<>${t.awayId} AND ${t.teamKind}='team'`,
    ),
    check(
      "football_fixture_status",
      sql`${t.status} IN ('upcoming','live','completed','postponed','cancelled','archived')`,
    ),
    check(
      "football_fixture_membership_policy",
      sql`${t.membershipPolicy}='strict' OR (${t.membershipPolicy}='verified-exception' AND length(trim(${t.membershipReason}))>=15)`,
    ),
  ],
);
export const hubSection = pgTable(
  "football_hub_section",
  {
    hubId: uuid("hub_id").notNull(),
    kind: text("kind").$type<HubKind>().notNull(),
    key: text("key").notNull(),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.hubId, t.key] }),
    foreignKey({
      columns: [t.hubId, t.kind],
      foreignColumns: [hub.id, hub.kind],
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.kind, t.key],
      foreignColumns: [sectionDefinition.kind, sectionDefinition.key],
    }).onDelete("restrict"),
    uniqueIndex("football_section_order_unique").on(t.hubId, t.position),
    check("football_section_position", sql`${t.position} BETWEEN 0 AND 10000`),
  ],
);
export const articleHub = pgTable(
  "football_article_hub",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    hubId: uuid("hub_id")
      .notNull()
      .references(() => hub.id, { onDelete: "restrict" }),
    mode: text("mode").notNull(),
    primaryAbout: boolean("primary_about").notNull().default(false),
    featured: boolean("featured").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.hubId] }),
    index("football_article_hub_reverse").on(t.hubId, t.articleId),
    check(
      "football_association_mode",
      sql`${t.mode} IN ('manual','confirmed-suggestion')`,
    ),
  ],
);
export const articleSection = pgTable(
  "football_article_section",
  {
    articleId: uuid("article_id").notNull(),
    hubId: uuid("hub_id").notNull(),
    sectionKey: text("section_key").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.hubId, t.sectionKey] }),
    foreignKey({
      columns: [t.articleId, t.hubId],
      foreignColumns: [articleHub.articleId, articleHub.hubId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.hubId, t.sectionKey],
      foreignColumns: [hubSection.hubId, hubSection.key],
    }).onDelete("restrict"),
    index("football_article_section_reverse").on(t.hubId, t.sectionKey),
  ],
);
export const articleFixture = pgTable(
  "football_article_fixture",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixture.id, { onDelete: "restrict" }),
    type: text("type").notNull(),
    primaryAnalysis: boolean("primary_analysis").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.fixtureId] }),
    index("football_article_fixture_reverse").on(t.fixtureId),
    check(
      "football_article_fixture_primary",
      sql`NOT ${t.primaryAnalysis} OR ${t.type}='pre-match-analysis'`,
    ),
  ],
);
export const revisionHub = pgTable(
  "football_revision_hub",
  {
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => articleRevision.id, { onDelete: "cascade" }),
    hubId: uuid("hub_id")
      .notNull()
      .references(() => hub.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.revisionId, t.hubId] }),
    index("football_revision_hub_reverse").on(t.hubId),
  ],
);
export const revisionFixture = pgTable(
  "football_revision_fixture",
  {
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => articleRevision.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixture.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.revisionId, t.fixtureId] }),
    index("football_revision_fixture_reverse").on(t.fixtureId),
  ],
);
export const publicationHub = pgTable(
  "football_publication_hub",
  {
    publicationId: uuid("publication_id")
      .notNull()
      .references(() => publication.id, { onDelete: "restrict" }),
    hubId: uuid("hub_id")
      .notNull()
      .references(() => hub.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.publicationId, t.hubId] }),
    index("football_publication_hub_reverse").on(t.hubId, t.publicationId),
  ],
);
export const publicationSection = pgTable(
  "football_publication_section",
  {
    publicationId: uuid("publication_id").notNull(),
    hubId: uuid("hub_id").notNull(),
    sectionKey: text("section_key").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.publicationId, t.hubId, t.sectionKey] }),
    foreignKey({
      columns: [t.publicationId, t.hubId],
      foreignColumns: [publicationHub.publicationId, publicationHub.hubId],
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.hubId, t.sectionKey],
      foreignColumns: [hubSection.hubId, hubSection.key],
    }).onDelete("restrict"),
    index("football_publication_section_reverse").on(
      t.hubId,
      t.sectionKey,
      t.publicationId,
    ),
  ],
);
export const publicationFixture = pgTable(
  "football_publication_fixture",
  {
    publicationId: uuid("publication_id")
      .notNull()
      .references(() => publication.id, { onDelete: "restrict" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixture.id, { onDelete: "restrict" }),
    type: text("type").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.publicationId, t.fixtureId] }),
    index("football_publication_fixture_reverse").on(
      t.fixtureId,
      t.type,
      t.publicationId,
    ),
  ],
);
export const primarySelection = pgTable(
  "football_primary",
  {
    id: uuid("id").primaryKey(),
    hubId: uuid("hub_id").references(() => hub.id, { onDelete: "restrict" }),
    fixtureId: uuid("fixture_id").references(() => fixture.id, {
      onDelete: "restrict",
    }),
    articleId: uuid("article_id").references(() => article.id, {
      onDelete: "restrict",
    }),
    pendingArticleId: uuid("pending_article_id").references(() => article.id, {
      onDelete: "restrict",
    }),
    pendingVersion: integer("pending_version"),
    pendingBy: text("pending_by").references(() => user.id, {
      onDelete: "restrict",
    }),
    version: integer("version").notNull().default(1),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("football_primary_hub_unique")
      .on(t.hubId)
      .where(sql`${t.hubId} IS NOT NULL`),
    uniqueIndex("football_primary_fixture_unique")
      .on(t.fixtureId)
      .where(sql`${t.fixtureId} IS NOT NULL`),
    index("football_primary_pending_idx").on(t.pendingArticleId),
    check(
      "football_primary_target",
      sql`(${t.hubId} IS NOT NULL) <> (${t.fixtureId} IS NOT NULL)`,
    ),
    check(
      "football_primary_pending",
      sql`(${t.pendingArticleId} IS NULL AND ${t.pendingVersion} IS NULL AND ${t.pendingBy} IS NULL) OR (${t.pendingArticleId} IS NOT NULL AND ${t.pendingVersion}>0 AND ${t.pendingBy} IS NOT NULL)`,
    ),
  ],
);
export const featured = pgTable(
  "football_featured",
  {
    id: uuid("id").primaryKey(),
    hubId: uuid("hub_id")
      .notNull()
      .references(() => hub.id, { onDelete: "restrict" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("football_feature_article_unique").on(t.hubId, t.articleId),
    uniqueIndex("football_feature_order_unique").on(t.hubId, t.position),
    check("football_feature_position", sql`${t.position} BETWEEN 0 AND 10000`),
  ],
);
export const fixtureAlias = pgTable(
  "football_fixture_alias",
  {
    id: uuid("id").primaryKey(),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixture.id, { onDelete: "restrict" }),
    namespace: text("namespace").notNull(),
    externalId: text("external_id").notNull(),
    state: text("state").notNull().default("active"),
    verification: text("verification").notNull(),
    verifiedBy: text("verified_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    version: integer("version").notNull().default(1),
    createdAt: time("created_at").notNull().defaultNow(),
    updatedAt: time("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("football_alias_namespace_unique").on(
      t.namespace,
      t.externalId,
    ),
    index("football_alias_fixture_idx").on(t.fixtureId, t.state),
    check("football_alias_state", sql`${t.state} IN ('active','retired')`),
  ],
);
export const aliasEvent = pgTable(
  "football_alias_event",
  {
    id: uuid("id").primaryKey(),
    aliasId: uuid("alias_id")
      .notNull()
      .references(() => fixtureAlias.id, { onDelete: "restrict" }),
    previousFixtureId: uuid("previous_fixture_id").references(
      () => fixture.id,
      { onDelete: "restrict" },
    ),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixture.id, { onDelete: "restrict" }),
    state: text("state").notNull(),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    verification: text("verification").notNull(),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [index("football_alias_history_idx").on(t.aliasId, t.createdAt)],
);
