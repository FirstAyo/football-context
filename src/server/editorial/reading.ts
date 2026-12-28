import "server-only";
import { and, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { isAnalysisType, readingVariant } from "../../lib/editorial/reading";
import {
  fixture,
  hub,
  publicationFixture,
  publicationHub,
  season,
} from "../football/schema";
import { fixtureVisible } from "../football/visibility";
import { editorialDb as db } from "./db";
import { article } from "./schema";
import { publication, workflow } from "./workflow-schema";
import { publishedContent, publicArticleRows } from "./published";
import { seriesNeighbors } from "./knowledge";

type Story = Awaited<ReturnType<typeof publishedContent>>[number];
const eligible = (now: Date) =>
  and(
    isNull(article.archivedAt),
    isNull(article.deletedAt),
    lte(publication.publishedAt, now),
  );

export async function readingFixture(
  item: {
    football?: import("./workflow-schema").PublishedDocument["football"];
  },
  preferredFixtureId?: string,
) {
  const links =
    item.football?.fixtures.filter(
      ({ type, id }) =>
        isAnalysisType(type) &&
        (!preferredFixtureId || id === preferredFixtureId),
    ) ?? [];
  if (!links.length) return null;
  const home = alias(hub, "reading_home");
  const away = alias(hub, "reading_away");
  const competition = alias(hub, "reading_competition");
  const [match] = await db
    .select({
      id: fixture.id,
      status: fixture.status,
      kickoff: fixture.kickoff,
      round: fixture.round,
      venue: fixture.venue,
      season: season.name,
      home: { name: home.name, slug: home.slug, logoId: home.logoId },
      away: { name: away.name, slug: away.slug, logoId: away.logoId },
      competition: { name: competition.name, slug: competition.slug },
    })
    .from(fixture)
    .innerJoin(home, eq(home.id, fixture.homeId))
    .innerJoin(away, eq(away.id, fixture.awayId))
    .innerJoin(competition, eq(competition.id, fixture.competitionId))
    .innerJoin(season, eq(season.id, fixture.seasonId))
    .where(
      and(
        fixtureVisible,
        inArray(
          fixture.id,
          links.map((link) => link.id),
        ),
      ),
    )
    .orderBy(fixture.id)
    .limit(1);
  if (!match) return null;
  const link = links.find(({ id }) => id === match.id);
  return link ? { ...match, type: link.type } : null;
}

export async function readingSeries(item: Story, now: Date) {
  const selected = item.collections.find(
    (membership) =>
      membership.kind === "series" && membership.position !== null,
  );
  return selected ? seriesNeighbors(selected.id, item.id, now) : null;
}

export async function relatedReading(
  item: Story,
  excluded: string[],
  now: Date,
) {
  const variant = readingVariant(item.category.slug, item.football?.fixtures);
  const sameCategory = sql`${publication.document}->'category'->>'id'=${item.category.id}`;
  function collectionMatch(kind: "series" | "topic") {
    const ids = item.collections
      .filter((c) => c.kind === kind)
      .map((c) => c.id);
    return ids.length
      ? sql`exists (select 1 from jsonb_array_elements(${publication.document}->'collections') c
      where c->>'kind'=${kind} and c->>'id' in (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )}))`
      : sql`false`;
  }
  function hubMatch(ids: string[]) {
    return ids.length
      ? sql`exists (select 1 from ${publicationHub}
      where ${publicationHub.publicationId}=${publication.id} and ${inArray(publicationHub.hubId, ids)})`
      : sql`false`;
  }
  const teams = hubMatch(item.football?.teams.map((t) => t.id) ?? []);
  const competitions = hubMatch(
    item.football?.competitions.map((c) => c.id) ?? [],
  );
  const ids = item.football?.fixtures.map((f) => f.id) ?? [];
  const sameFixture = ids.length
    ? sql`exists (select 1 from ${publicationFixture}
    where ${publicationFixture.publicationId}=${publication.id} and ${inArray(publicationFixture.fixtureId, ids)})`
    : sql`false`;
  const topic = collectionMatch("topic");
  const relevance =
    variant === "analysis"
      ? [sameFixture, teams, competitions, sameCategory]
      : variant === "guide"
        ? [topic, collectionMatch("series"), sameCategory, competitions, teams]
        : [sameCategory, teams, competitions, topic];
  const rank = sql`case ${sql.join(
    relevance.map((match, index) => sql`when ${match} then ${index}`),
    sql` `,
  )} else ${relevance.length} end`;
  const rows = await db
    .select({
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        eligible(now),
        sql`${article.id}<>${item.id}`,
        excluded.length
          ? sql`${publication.document}->>'slug' not in (${sql.join(
              excluded.map((slug) => sql`${slug}`),
              sql`, `,
            )})`
          : undefined,
        sql`${rank}<${relevance.length}`,
      ),
    )
    .orderBy(rank, desc(publication.publishedAt), desc(publication.id))
    .limit(6);
  return publicArticleRows(rows);
}
