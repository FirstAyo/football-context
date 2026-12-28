import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db } from "../editorial/db";
import {
  hub,
  fixture,
  season,
  classification,
  fixtureAlias,
  aliasEvent,
  primarySelection,
  featured,
} from "./schema";
import { article, collection } from "../editorial/schema";
import { workflow, publication } from "../editorial/workflow-schema";
import { articleInput } from "../../lib/editorial/content";
import { getSiteConfig } from "../../lib/site-config";
import { footballActor, permit, EditorialError } from "./policy";
import { assertReadArticle } from "../editorial/policy";
import { sectionSuggestions } from "./associations";
import { revisionReadiness } from "../editorial/readiness";
import { visibleFootball, fixtureVisible } from "./visibility";
const pattern = (value: string) => "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
export async function footballCatalog(headers: Headers) {
  await footballActor(headers);
  return {
    classifications: await db
      .select()
      .from(classification)
      .orderBy(classification.kind, classification.key),
  };
}
export async function footballSuggestions(headers: Headers, input: unknown) {
  const actor = await footballActor(headers);
  const query = z
    .object({
      kind: z.enum(["competition", "team", "fixture", "season", "article"]),
      q: z.string().trim().max(80).default(""),
      ids: z
        .preprocess(
          (value) =>
            typeof value === "string"
              ? value.split(",").filter(Boolean)
              : value,
          z.array(z.uuid()).min(1).max(40),
        )
        .optional(),
    })
    .parse(input);
  if (query.kind === "competition" || query.kind === "team")
    return db
      .select({ id: hub.id, name: hub.name })
      .from(hub)
      .where(
        and(
          eq(hub.kind, query.kind),
          query.ids
            ? inArray(hub.id, query.ids)
            : sql`${hub.archivedAt} IS NULL`,
          query.q
            ? sql`(${hub.name} ILIKE ${pattern(query.q)} OR ${hub.shortName} ILIKE ${pattern(query.q)} OR ${hub.alternativeNames}::text ILIKE ${pattern(query.q)})`
            : undefined,
        ),
      )
      .orderBy(asc(hub.name), asc(hub.id))
      .limit(query.ids ? 40 : 20);
  if (query.kind === "season")
    return db
      .select({
        id: season.id,
        name: sql<string>`${hub.name} || ' / ' || ${season.name}`,
      })
      .from(season)
      .innerJoin(hub, eq(hub.id, season.competitionId))
      .where(
        and(
          query.ids
            ? inArray(season.id, query.ids)
            : sql`${season.status}<>'archived'`,
          query.ids ? undefined : sql`${hub.archivedAt} IS NULL`,
          query.q
            ? sql`(${hub.name} || ' / ' || ${season.name}) ILIKE ${pattern(query.q)}`
            : undefined,
        ),
      )
      .orderBy(desc(season.current), desc(season.createdAt), asc(season.id))
      .limit(query.ids ? 40 : 20);
  if (query.kind === "fixture")
    return db
      .select({
        id: fixture.id,
        name: sql<string>`(SELECT name FROM football_hub WHERE id=${fixture.homeId}) || ' vs ' || (SELECT name FROM football_hub WHERE id=${fixture.awayId}) || ' / ' || to_char(${fixture.kickoff} AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI') || ' UTC'`,
      })
      .from(fixture)
      .where(
        and(
          query.ids
            ? inArray(fixture.id, query.ids)
            : sql`${fixture.status}<>'archived'`,
          query.q
            ? sql`EXISTS(SELECT 1 FROM football_hub h WHERE h.id IN (${fixture.homeId},${fixture.awayId},${fixture.competitionId}) AND h.name ILIKE ${pattern(query.q)})`
            : undefined,
        ),
      )
      .orderBy(desc(fixture.kickoff), asc(fixture.id))
      .limit(query.ids ? 40 : 20);
  const access = actor.permissions.has("articles.read-any")
    ? undefined
    : sql`(${article.createdBy}=${actor.user.id} OR EXISTS(SELECT 1 FROM editorial_task t WHERE t.article_id=${article.id} AND t.status IN ('open','in-progress') AND (t.writer_id=${actor.user.id} OR t.reviewer_id=${actor.user.id} OR t.collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`;
  return db
    .select({ id: article.id, name: article.title, version: article.version })
    .from(article)
    .where(
      and(
        access,
        query.ids ? inArray(article.id, query.ids) : undefined,
        sql`${article.archivedAt} IS NULL AND ${article.deletedAt} IS NULL`,
        query.q ? sql`${article.title} ILIKE ${pattern(query.q)}` : undefined,
      ),
    )
    .orderBy(desc(article.updatedAt), asc(article.id))
    .limit(query.ids ? 40 : 20);
}
export async function sectionOptions(headers: Headers, input: unknown) {
  await footballActor(headers);
  const query = z
    .object({ categoryId: z.uuid(), ids: z.array(z.uuid()).max(40) })
    .strict()
    .parse(input);
  const ids = [...new Set(query.ids)];
  const entities = ids.length
    ? await db
        .select({
          id: hub.id,
          name: hub.name,
          kind: hub.kind,
          visible: hub.visible,
          ready: hub.ready,
          archivedAt: hub.archivedAt,
        })
        .from(hub)
        .where(inArray(hub.id, ids))
    : [];
  const options = await sectionSuggestions(db, query.categoryId, ids);
  return entities.map((entity) => ({
    ...entity,
    archivedAt: entity.archivedAt?.toISOString() ?? null,
    ...options.find((o) => o.id === entity.id),
  }));
}
export async function placementPreview(headers: Headers, input: unknown) {
  const actor = await footballActor(headers);
  const body = z
    .object({ id: z.uuid().nullable(), article: z.unknown() })
    .strict()
    .parse(input);
  if (body.id) {
    const [row] = await db
      .select()
      .from(article)
      .where(eq(article.id, body.id));
    assertReadArticle(actor, row);
  } else permit(actor, "articles.create");
  const draft = articleInput.parse(body.article);
  const [current] = body.id
    ? await db
        .select({
          document: publication.document,
          publishedAt: publication.publishedAt,
        })
        .from(workflow)
        .innerJoin(publication, eq(publication.id, workflow.publishedId))
        .where(eq(workflow.articleId, body.id))
    : [];
  const [visible] = await visibleFootball([current?.document.football]);
  const ids = [
    draft.categoryId,
    ...draft.topicIds,
    ...draft.series.map((s) => s.id),
  ];
  const collections = await db
    .select({
      id: collection.id,
      name: collection.name,
      kind: collection.kind,
      archivedAt: collection.archivedAt,
    })
    .from(collection)
    .where(inArray(collection.id, ids));
  const selected = [...draft.football.competitions, ...draft.football.teams];
  const options = await sectionOptions(headers, {
    categoryId: draft.categoryId,
    ids: selected.map((h) => h.id),
  });
  const fixtures = draft.football.fixtures.length
    ? await db
        .select({
          id: fixture.id,
          status: fixture.status,
          visible: sql<boolean>`(${fixtureVisible})`,
          kickoff: fixture.kickoff,
          name: sql<string>`(SELECT name FROM football_hub WHERE id=${fixture.homeId}) || ' vs ' || (SELECT name FROM football_hub WHERE id=${fixture.awayId})`,
        })
        .from(fixture)
        .where(
          inArray(
            fixture.id,
            draft.football.fixtures.map((f) => f.id),
          ),
        )
    : [];
  const readiness = await revisionReadiness(
    body.id ?? "00000000-0000-4000-8000-000000000000",
    "",
    "",
    db,
    draft,
  );
  const warnings = options.flatMap((entity) => [
    ...(entity.archivedAt ? [entity.name + " is archived"] : []),
    ...(!entity.visible || !entity.ready
      ? [entity.name + " is not ready for public hub visibility"]
      : []),
  ]);
  for (const match of fixtures)
    if (!match.visible)
      warnings.push(
        match.name +
          " is hidden by its fixture, season, competition or team visibility configuration",
      );
  const currentFootball = current?.document.football ?? {
    competitions: [],
    teams: [],
    fixtures: [],
  };
  const keys = (football: typeof currentFootball) => [
    ...football.competitions.flatMap((h) =>
      h.sections.map((s) => "competition:" + h.id + ":" + s),
    ),
    ...football.teams.flatMap((h) =>
      h.sections.map((s) => "team:" + h.id + ":" + s),
    ),
    ...football.fixtures.map((f) => "fixture:" + f.id + ":" + f.type),
  ];
  const proposedFootball = {
    competitions: draft.football.competitions.map((h) => ({
      id: h.id,
      name:
        options.find((e) => e.id === h.id)?.name ?? "Unavailable competition",
      slug: "",
      sections: h.sections,
    })),
    teams: draft.football.teams.map((h) => ({
      id: h.id,
      name: options.find((e) => e.id === h.id)?.name ?? "Unavailable team",
      slug: "",
      sections: h.sections,
    })),
    fixtures: draft.football.fixtures.map((f) => ({ id: f.id, type: f.type })),
  };
  const proposedKeys = new Set(keys(proposedFootball));
  const removed = keys(currentFootball).filter((key) => !proposedKeys.has(key));
  if (current) {
    if (current.document.category.id !== draft.categoryId)
      removed.push("category:" + current.document.category.name);
    for (const item of current.document.collections) {
      if (
        (item.kind === "topic" && !draft.topicIds.includes(item.id)) ||
        (item.kind === "series" && !draft.series.some((s) => s.id === item.id))
      )
        removed.push(item.kind + ":" + item.name);
    }
  }
  const configuredPrimary = body.id
    ? await db
        .select({
          id: primarySelection.id,
          hubId: primarySelection.hubId,
          fixtureId: primarySelection.fixtureId,
          articleId: primarySelection.articleId,
          pendingArticleId: primarySelection.pendingArticleId,
          pendingVersion: primarySelection.pendingVersion,
        })
        .from(primarySelection)
        .where(
          sql`${primarySelection.articleId}=${body.id} OR ${primarySelection.pendingArticleId}=${body.id}`,
        )
        .limit(100)
    : [];
  const configuredFeatured = body.id
    ? await db
        .select({ hubId: featured.hubId, position: featured.position })
        .from(featured)
        .where(eq(featured.articleId, body.id))
        .limit(100)
    : [];
  return {
    canonicalUrl: getSiteConfig(process.env).origin + "/articles/" + draft.slug,
    category: collections.find((c) => c.id === draft.categoryId),
    topics: collections.filter((c) => c.kind === "topic"),
    series: draft.series.map((s) => ({
      ...s,
      name:
        collections.find((c) => c.id === s.id)?.name ?? "Unavailable series",
    })),
    proposed: proposedFootball,
    currentPublished: current
      ? {
          football: currentFootball,
          category: current.document.category,
          collections: current.document.collections,
          canonicalUrl:
            getSiteConfig(process.env).origin +
            "/articles/" +
            current.document.slug,
        }
      : null,
    currentEffective: visible ?? null,
    removed,
    options,
    fixtures: fixtures.map((f) => ({ ...f, kickoff: f.kickoff.toISOString() })),
    requests: {
      about: selected.filter((s) => s.primaryAbout).map((s) => s.id),
      featured: selected.filter((s) => s.featured).map((s) => s.id),
      analysis: draft.football.fixtures
        .filter((f) => f.primaryAnalysis)
        .map((f) => f.id),
    },
    configuredPrimary,
    configuredFeatured,
    blockers: readiness.blockers,
    warnings: [...new Set(warnings)],
    recommendations: readiness.recommendations,
  };
}
export async function aliasHistory(headers: Headers, id: string, page = 1) {
  const actor = await footballActor(headers);
  permit(actor, "aliases.manage");
  z.uuid().parse(id);
  z.number().int().min(1).max(1000).parse(page);
  const [alias] = await db
    .select({ id: fixtureAlias.id })
    .from(fixtureAlias)
    .where(eq(fixtureAlias.id, id));
  if (!alias) throw new EditorialError(404, "alias", "Alias unavailable");
  return db
    .select({
      id: aliasEvent.id,
      previousFixtureId: aliasEvent.previousFixtureId,
      fixtureId: aliasEvent.fixtureId,
      state: aliasEvent.state,
      verification: aliasEvent.verification,
      createdAt: aliasEvent.createdAt,
    })
    .from(aliasEvent)
    .where(eq(aliasEvent.aliasId, id))
    .orderBy(desc(aliasEvent.createdAt), desc(aliasEvent.id))
    .limit(20)
    .offset((page - 1) * 20);
}
