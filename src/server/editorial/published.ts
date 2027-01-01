import "server-only";
import { and, eq, inArray, isNull, lte, desc, sql } from "drizzle-orm";
import { editorialDb as db } from "./db";
import { workflow, publication, deliveryEvent } from "./workflow-schema";
import { article, mediaVariants } from "./schema";
import { canonicalPage, articlePath } from "@/lib/search-policy";
import { getSiteConfig } from "../../lib/site-config";
import { z } from "zod";
import { fixtureVisible, visibleFootball } from "../football/visibility";
import { fixture, hub, publicationFixture } from "../football/schema";
import type { PublishedDocument } from "./workflow-schema";

const intendedForSearch = sql`${publication.document}->'seo'->'index' = 'true'::jsonb`;
export const matchFilters = z.object({
  team: z.string().trim().max(160).default(""),
  competition: z.string().trim().max(160).default(""),
  season: z.string().trim().max(160).default(""),
  date: z.union([z.literal(""), z.iso.date()]).default(""),
  type: z.enum(["", "pre-match-analysis", "post-match-analysis"]).default(""),
});
function analysisLinks(now?: Date) {
  return sql`from ${publicationFixture}
    join ${fixture} on ${fixture.id}=${publicationFixture.fixtureId}
    join football_hub home on home.id=${fixture.homeId}
    join football_hub away on away.id=${fixture.awayId}
    join football_hub competition on competition.id=${fixture.competitionId}
    join football_season edition on edition.id=${fixture.seasonId}
    ${
      now
        ? sql`join ${workflow} on ${workflow.publishedId}=${publicationFixture.publicationId}
      join ${article} on ${article.id}=${workflow.articleId}
      join ${publication} on ${publication.id}=${workflow.publishedId}`
        : sql``
    }`;
}
function analysisWhere(filters: z.infer<typeof matchFilters>) {
  const match = sql`exists(select 1 ${analysisLinks()}
    where ${publicationFixture.publicationId}=${publication.id} and ${fixtureVisible}
      and ${publicationFixture.type} in ('pre-match-analysis','post-match-analysis')
      ${
        filters.team
          ? sql`and (home.slug=${filters.team} or away.slug=${filters.team}
        or lower(home.name)=lower(${filters.team}) or lower(away.name)=lower(${filters.team}))`
          : sql``
      }
      ${filters.competition ? sql`and (competition.slug=${filters.competition} or lower(competition.name)=lower(${filters.competition}))` : sql``}
      ${filters.season ? sql`and (edition.key=${filters.season} or lower(edition.name)=lower(${filters.season}))` : sql``}
      ${filters.date ? sql`and (${fixture.kickoff} at time zone 'UTC')::date=${filters.date}::date` : sql``}
      ${filters.type ? sql`and ${publicationFixture.type}=${filters.type}` : sql``})`;
  return Object.values(filters).some(Boolean)
    ? match
    : sql`(${publication.document}->'category'->>'slug'='match-analysis' or ${match})`;
}
export async function publishedContent(
  input: {
    id?: string;
    slug?: string;
    page?: number;
    size?: number;
    analysis?: z.infer<typeof matchFilters>;
    learning?: boolean;
    indexable?: boolean;
    preferred?: string[];
    onlyIds?: string[];
    preferredIds?: string[];
    term?: string;
    category?: string;
    archive?: {
      kind: "category" | "authors" | "series" | "topic";
      slug: string;
    };
  } = {},
  now = new Date(),
) {
  const query = z
    .object({
      id: z.uuid().optional(),
      slug: z.string().max(140).optional(),
      page: z.number().int().min(1).max(1000).default(1),
      size: z.number().int().min(1).max(20).default(20),
      analysis: matchFilters.optional(),
      learning: z.boolean().optional(),
      indexable: z.boolean().optional(),
      preferred: z.array(z.string().max(140)).max(9).optional(),
      onlyIds: z.array(z.uuid()).max(9).optional(),
      preferredIds: z.array(z.uuid()).max(9).optional(),
      term: z.string().min(2).max(80).optional(),
      category: z.uuid().optional(),
      archive: z
        .object({
          kind: z.enum(["category", "authors", "series", "topic"]),
          slug: z.string().min(1).max(140),
        })
        .strict()
        .optional(),
    })
    .strict()
    .parse(input);
  const rows = await db
    .select({
      id: publication.id,
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        isNull(article.archivedAt),
        isNull(article.deletedAt),
        lte(publication.publishedAt, now),
        query.indexable ? intendedForSearch : undefined,
        query.id ? eq(article.id, query.id) : undefined,
        query.onlyIds
          ? sql`${article.id}::text in (select jsonb_array_elements_text(${JSON.stringify(query.onlyIds)}::jsonb))`
          : undefined,
        query.slug
          ? sql`${publication.document}->>'slug'=${query.slug}`
          : undefined,
        query.analysis ? analysisWhere(query.analysis) : undefined,
        query.learning
          ? sql`(${publication.document}->'category'->>'slug' in ('football-explained','competition-guides','football-history-records','football-tactics') or EXISTS (select 1 from jsonb_array_elements(${publication.document}->'collections') c where c->>'kind' in ('topic','series')))`
          : undefined,
        query.term
          ? sql`to_tsvector('simple',concat_ws(' ',${publication.document}->>'title',
          ${publication.document}->>'excerpt',${publication.document}->'category'->>'name',
          (SELECT string_agg(c->>'name',' ') FROM jsonb_array_elements(${publication.document}->'collections') c WHERE c->>'kind'='topic')
        )) @@ plainto_tsquery('simple',${query.term})`
          : undefined,
        query.archive
          ? sql`${publication.document} @> ${JSON.stringify(
              query.archive.kind === "category"
                ? { category: { slug: query.archive.slug } }
                : query.archive.kind === "authors"
                  ? { authors: [{ slug: query.archive.slug }] }
                  : {
                      collections: [
                        query.archive.slug === "*"
                          ? { kind: query.archive.kind }
                          : {
                              kind: query.archive.kind,
                              slug: query.archive.slug,
                            },
                      ],
                    },
            )}::jsonb`
          : undefined,
        query.category
          ? sql`${publication.document}->'category'->>'id'=${query.category}`
          : undefined,
      ),
    )
    .orderBy(
      query.archive?.kind === "series" && query.archive.slug !== "*"
        ? sql`(SELECT (c->>'position')::int FROM jsonb_array_elements(${publication.document}->'collections') c WHERE c->>'kind'='series' AND c->>'slug'=${query.archive.slug} LIMIT 1) NULLS LAST`
        : query.preferredIds?.length
          ? sql`array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(query.preferredIds)}::jsonb)),${article.id}::text) NULLS LAST`
          : query.preferred?.length
            ? sql`array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(query.preferred)}::jsonb)),${publication.document}->>'slug') NULLS LAST`
            : desc(publication.publishedAt),
      desc(publication.publishedAt),
      desc(publication.id),
    )
    .limit(query.size)
    .offset((query.page - 1) * query.size);
  return publicArticleRows(rows);
}
export async function publicArticleRows(
  rows: { document: PublishedDocument; publishedAt: Date; modifiedAt: Date }[],
) {
  const ids = [...new Set(rows.flatMap(({ document }) => document.media.map(({id}) => id)))];
  const [visible, manifests] = await Promise.all([
    visibleFootball(rows.map((row) => row.document.football)),
    ids.length ? db.select().from(mediaVariants).where(and(
      eq(mediaVariants.state, "ready"), inArray(mediaVariants.assetId, ids),
    )) : [],
  ]);
  const variants = new Map(manifests.map((row) => [row.assetId, row.items]));
  return rows.map((row, index) => ({
    ...row.document,
    football: visible[index],
    url: canonicalPage(articlePath(row.document.slug)),
    publishedAt: row.publishedAt.toISOString(),
    modifiedAt: row.modifiedAt.toISOString(),
    media: row.document.media.map((image) => ({
      ...image,
      variants: variants.get(image.id),
      url:
        getSiteConfig(process.env).origin + `/media/${image.id}/display.webp`,
    })),
  }));
}
export async function publishedRedirect(slug: string) {
  z.string().max(140).parse(slug);
  const [reservation] = await db
    .select({ articleId: publication.articleId })
    .from(publication)
    .where(sql`${publication.document}->>'slug'=${slug}`)
    .limit(1);
  if (!reservation) return null;
  const [eligible] = await publishedContent({ id: reservation.articleId });
  return eligible && eligible.slug !== slug
    ? { status: 301 as const, url: eligible.url }
    : null;
}
export async function publishedMediaEligibility(id: string) {
  z.uuid().parse(id);
  const [eligible] = await db
    .select({ id: article.id })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        isNull(article.archivedAt),
        isNull(article.deletedAt),
        lte(publication.publishedAt, new Date()),
        sql`${publication.document}->'media' @> ${JSON.stringify([{ id }])}::jsonb`,
      ),
    )
    .limit(1);
  if (eligible) return true;
  const [entity] = await db
    .select({ id: hub.id })
    .from(hub)
    .where(
      and(
        eq(hub.visible, true),
        eq(hub.ready, true),
        isNull(hub.archivedAt),
        sql`(${hub.logoId}=${id} OR ${hub.coverId}=${id})`,
      ),
    )
    .limit(1);
  return Boolean(entity);
}
export async function deliveryChanges(
  after: { at: string; id: string } | null = null,
  limit = 50,
) {
  if (after)
    z.object({ at: z.iso.datetime(), id: z.uuid() }).strict().parse(after);
  z.number().int().min(1).max(100).parse(limit);
  return db
    .select({
      id: deliveryEvent.id,
      articleId: deliveryEvent.articleId,
      kind: deliveryEvent.kind,
      slug: deliveryEvent.slug,
      previousSlug: deliveryEvent.previousSlug,
      // Preserve database microseconds so pagination cannot skip events within a millisecond.
      createdAt: sql<string>`to_char(${deliveryEvent.createdAt} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(deliveryEvent)
    .where(
      after
        ? sql`(${deliveryEvent.createdAt},${deliveryEvent.id})>(${after.at}::timestamptz,${after.id}::uuid)`
        : undefined,
    )
    .orderBy(deliveryEvent.createdAt, deliveryEvent.id)
    .limit(limit);
}

const sitemapEligible = () => and(
  isNull(article.archivedAt), isNull(article.deletedAt), lte(publication.publishedAt, new Date()),
  intendedForSearch,
);
export async function sitemapArticles(limit = 1000, offset = 0) {
  return db
    .select({ slug: sql<string>`${publication.document}->>'slug'`, modifiedAt: publication.modifiedAt })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(sitemapEligible())
    .orderBy(desc(publication.publishedAt), desc(publication.id))
    .limit(limit).offset(offset);
}

export async function sitemapArticleCount() {
  const [result] = await db.select({ total: sql<number>`count(*)::int` })
    .from(workflow).innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId)).where(sitemapEligible());
  return result?.total ?? 0;
}

export async function publicCategoryIdentities() {
  return db
    .selectDistinct({
      id: sql<string>`${publication.document}->'category'->>'id'`,
      slug: sql<string>`${publication.document}->'category'->>'slug'`,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        isNull(article.archivedAt),
        isNull(article.deletedAt),
        lte(publication.publishedAt, new Date()),
      ),
    )
    .limit(500);
}

export async function publicCategories() {
  return new Set((await publicCategoryIdentities()).map(({ slug }) => slug));
}

export async function analysisChoices(now = new Date()) {
  const rows = await db.execute<{
    home: string;
    home_slug: string;
    away: string;
    away_slug: string;
    competition: string;
    competition_slug: string;
    season: string;
    season_key: string;
  }>(sql`
    select distinct home.name as home, home.slug as home_slug, away.name as away, away.slug as away_slug,
      competition.name as competition, competition.slug as competition_slug, edition.name as season, edition.key as season_key
    ${analysisLinks(now)}
    where ${fixtureVisible} and ${article.archivedAt} is null and ${article.deletedAt} is null
      and ${publication.publishedAt}<=${now}
      and ${publicationFixture.type} in ('pre-match-analysis','post-match-analysis')
    order by competition_slug,season_key,home_slug,away_slug limit 2000`);
  return rows.rows;
}
