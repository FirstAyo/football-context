import "server-only";
import { and, asc, desc, eq, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db } from "../editorial/db";
import {
  hub,
  hubSection,
  season,
  membership,
  fixture,
  primarySelection,
} from "./schema";
import { article } from "../editorial/schema";
import { workflow, publication } from "../editorial/workflow-schema";
import { hubKinds, type HubKind } from "../../lib/football/contracts";
import { publicArticleRows } from "../editorial/published";
import { fixtureVisible } from "./visibility";
const pagination = z.object({
  page: z.number().int().min(1).max(1000).default(1),
});
const liveHub = sql`${hub.visible}=true AND ${hub.ready}=true AND ${hub.archivedAt} IS NULL`;
const eligible = (now: Date) =>
  and(
    sql`${article.archivedAt} IS NULL AND ${article.deletedAt} IS NULL`,
    sql`${publication.publishedAt}<=${now}`,
  );
const hubDto = (row: typeof hub.$inferSelect) => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  shortName: row.shortName,
  slug: row.slug,
  alternativeNames: row.alternativeNames,
  classification: row.classification,
  region: row.region,
  governingOrganization: row.governingOrganization,
  description: row.description,
  overview: row.overview,
  founded: row.founded,
  stadium: row.stadium,
  logoId: row.logoId,
  coverId: row.coverId,
  seo: { title: row.seoTitle, description: row.seoDescription },
});
export async function competitionDirectory(
  input: {
    page?: number;
    classification?: string;
    preferred?: string[];
    term?: string;
  } = {},
) {
  return hubDirectory("competition", input);
}
export async function leagueDirectory(input: { page?: number } = {}) {
  return hubDirectory("competition", {
    ...input,
    classification: "domestic-league",
  });
}
export async function teamDirectory(
  input: {
    page?: number;
    classification?: string;
    preferred?: string[];
    term?: string;
  } = {},
) {
  return hubDirectory("team", input);
}
export async function hubDirectory(
  kind: HubKind,
  input: {
    page?: number;
    classification?: string;
    preferred?: string[];
    ids?: string[];
    term?: string;
  } = {},
) {
  z.enum(hubKinds).parse(kind);
  const query = pagination
    .extend({
      preferred: z.array(z.string().max(140)).max(9).optional(),
      ids: z.array(z.uuid()).max(9).optional(),
      term: z.string().min(2).max(80).optional(),
      classification: z.string().max(60).optional(),
    })
    .strict()
    .parse(input);
  const where = and(
    eq(hub.kind, kind),
    liveHub,
    query.ids
      ? sql`${hub.id}::text in (select jsonb_array_elements_text(${JSON.stringify(query.ids)}::jsonb))`
      : undefined,
    query.term
      ? sql`strpos(lower(${hub.name}),lower(${query.term}))>0`
      : undefined,
    query.classification
      ? eq(hub.classification, query.classification)
      : undefined,
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(hub)
    .where(where);
  const rows = await db
    .select()
    .from(hub)
    .where(where)
    .orderBy(
      query.ids?.length
        ? sql`array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(query.ids)}::jsonb)),${hub.id}::text)`
        : query.preferred?.length
          ? sql`array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(query.preferred)}::jsonb)),${hub.slug}) NULLS LAST`
          : asc(hub.name),
      asc(hub.name),
      asc(hub.id),
    )
    .limit(20)
    .offset((query.page - 1) * 20);
  return { total: Number(total), page: query.page, items: rows.map(hubDto) };
}
export async function hubOverview(id: string, kind?: HubKind) {
  z.uuid().parse(id);
  const [row] = await db
    .select()
    .from(hub)
    .where(and(eq(hub.id, id), kind ? eq(hub.kind, kind) : undefined, liveHub));
  if (!row) return null;
  const sections = await db
    .select({
      key: hubSection.key,
      label: hubSection.label,
      description: hubSection.description,
      position: hubSection.position,
    })
    .from(hubSection)
    .where(and(eq(hubSection.hubId, id), eq(hubSection.enabled, true)))
    .orderBy(asc(hubSection.position), asc(hubSection.key));
  return { ...hubDto(row), sections };
}
export const competitionOverview = (id: string) =>
  hubOverview(id, "competition");
export const teamOverview = (id: string) => hubOverview(id, "team");
export async function hubArticles(
  id: string,
  input: {
    page?: number;
    section?: string;
    mode?: "latest" | "featured" | "combined";
  } = {},
  now = new Date(),
) {
  z.uuid().parse(id);
  const query = pagination
    .extend({
      section: z.string().max(60).optional(),
      mode: z.enum(["latest", "featured", "combined"]).default("latest"),
    })
    .strict()
    .parse(input);
  if (!(await hubOverview(id)))
    return { items: [], total: 0, page: query.page };
  const where = and(
    eligible(now),
    sql`EXISTS(SELECT 1 FROM football_publication_section p JOIN football_hub_section s ON s.hub_id=p.hub_id AND s.key=p.section_key WHERE p.publication_id=${publication.id} AND p.hub_id=${id} AND s.enabled=true ${query.section ? sql`AND s.key=${query.section}` : sql``})`,
    query.mode === "featured"
      ? sql`EXISTS(SELECT 1 FROM football_featured f WHERE f.hub_id=${id} AND f.article_id=${article.id})`
      : undefined,
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(where);
  const rows = await db
    .select({
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(where)
    .orderBy(
      ...(query.section === "about"
        ? [
            sql`exists(select 1 from ${primarySelection} where ${primarySelection.hubId}=${id}
          and ${primarySelection.articleId}=${article.id}) desc`,
          ]
        : []),
      query.mode !== "latest"
        ? sql`coalesce((SELECT f.position FROM football_featured f WHERE f.hub_id=${id} AND f.article_id=${article.id}),2147483647)`
        : desc(publication.publishedAt),
      desc(publication.publishedAt),
      asc(article.id),
    )
    .limit(20)
    .offset((query.page - 1) * 20);
  return {
    items: await publicArticleRows(rows),
    total: Number(total),
    page: query.page,
  };
}
export const competitionSectionArticles = (
  id: string,
  section: string,
  page = 1,
) => hubArticles(id, { section, page });
export const teamSectionArticles = (id: string, section: string, page = 1) =>
  hubArticles(id, { section, page });
export const featuredArticles = (id: string, page = 1) =>
  hubArticles(id, { page, mode: "featured" });
export async function seasonInformation(id: string) {
  z.uuid().parse(id);
  const [edition] = await db
    .select()
    .from(season)
    .innerJoin(hub, eq(hub.id, season.competitionId))
    .where(and(eq(season.id, id), sql`${season.status}<>'archived'`, liveHub));
  if (!edition) return null;
  const teams = await db
    .select()
    .from(membership)
    .innerJoin(hub, eq(hub.id, membership.teamId))
    .where(and(eq(membership.seasonId, id), liveHub))
    .orderBy(hub.name, hub.id)
    .limit(200);
  return {
    id: edition.football_season.id,
    name: edition.football_season.name,
    key: edition.football_season.key,
    startsOn: edition.football_season.startsOn,
    endsOn: edition.football_season.endsOn,
    status: edition.football_season.status,
    current: edition.football_season.current,
    competition: hubDto(edition.football_hub),
    teams: teams.map((row) => hubDto(row.football_hub)),
  };
}
export async function fixtureArticles(
  id: string,
  input: { page?: number } = {},
  now = new Date(),
) {
  z.uuid().parse(id);
  const query = pagination.strict().parse(input);
  const [match] = await db
    .select({ id: fixture.id })
    .from(fixture)
    .where(and(eq(fixture.id, id), fixtureVisible));
  if (!match) return { items: [], total: 0, page: query.page };
  const where = and(
    eligible(now),
    sql`EXISTS(SELECT 1 FROM football_publication_fixture f WHERE f.publication_id=${publication.id} AND f.fixture_id=${id})`,
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(where);
  const rows = await db
    .select({
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(where)
    .orderBy(desc(publication.publishedAt), asc(article.id))
    .limit(20)
    .offset((query.page - 1) * 20);
  return {
    items: await publicArticleRows(rows),
    total: Number(total),
    page: query.page,
  };
}
export async function primaryArticle(
  target: { hubId: string } | { fixtureId: string },
  now = new Date(),
) {
  const id = "hubId" in target ? target.hubId : target.fixtureId;
  z.uuid().parse(id);
  if ("hubId" in target) {
    const info = await hubOverview(id);
    if (!info?.sections.some((s) => s.key === "about")) return null;
  } else {
    const [match] = await db
      .select({ id: fixture.id })
      .from(fixture)
      .where(
        and(
          eq(fixture.id, id),
          fixtureVisible,
          sql`${fixture.status}<>'cancelled'`,
        ),
      );
    if (!match) return null;
  }
  const where = and(
    eligible(now),
    "hubId" in target
      ? eq(primarySelection.hubId, id)
      : eq(primarySelection.fixtureId, id),
    "hubId" in target
      ? sql`EXISTS(SELECT 1 FROM football_publication_section s WHERE s.publication_id=${publication.id} AND s.hub_id=${id} AND s.section_key='about')`
      : sql`EXISTS(SELECT 1 FROM football_publication_fixture f WHERE f.publication_id=${publication.id} AND f.fixture_id=${id} AND f.type='pre-match-analysis')`,
  );
  const rows = await db
    .select({
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(primarySelection)
    .innerJoin(workflow, eq(workflow.articleId, primarySelection.articleId))
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(where)
    .limit(1);
  return (await publicArticleRows(rows))[0] ?? null;
}
export const primaryAbout = (hubId: string, now?: Date) =>
  primaryArticle({ hubId }, now);
export const primaryPreMatchAnalysis = (fixtureId: string, now?: Date) =>
  primaryArticle({ fixtureId }, now);

export async function publishedHubBySlug(kind: HubKind, slug: string) {
  if (!slug || slug.length > 160) return null;
  const [row] = await db
    .select({ id: hub.id })
    .from(hub)
    .where(and(eq(hub.kind, kind), eq(hub.slug, slug), liveHub))
    .limit(1);
  if (!row) return null;
  const overview = await hubOverview(row.id, kind);
  if (!overview) return null;
  const populated = await db
    .selectDistinct({ key: sql<string>`p.section_key` })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .innerJoin(
      sql`football_publication_section p`,
      sql`p.publication_id=${publication.id}`,
    )
    .where(and(eligible(new Date()), sql`p.hub_id=${row.id}`));
  return {
    ...overview,
    sections: overview.sections.filter((s) =>
      populated.some((p) => p.key === s.key),
    ),
  };
}
