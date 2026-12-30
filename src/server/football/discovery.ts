import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lte,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { directorySize } from "../../lib/football/discovery";
import type { HubKind } from "../../lib/football/contracts";
import { editorialDb as db } from "../editorial/db";
import { article, mediaAsset, mediaVariants } from "../editorial/schema";
import {
  publication,
  workflow,
  type PublishedDocument,
} from "../editorial/workflow-schema";
import { publishedContent, publicArticleRows } from "../editorial/published";
import {
  classification,
  featured,
  hub,
  hubSection,
  hubSlug,
  membership,
  primarySelection,
  publicationSection,
  season,
} from "./schema";
import { hubOverview, primaryAbout } from "./published";

const publicHub = (h: {
  visible: SQLWrapper;
  ready: SQLWrapper;
  archivedAt: SQLWrapper;
}) => sql`${h.visible}=true and ${h.ready}=true and ${h.archivedAt} is null`;
const competition = alias(hub, "membership_competition");
const member = alias(hub, "eligible_member");
const mark = alias(mediaAsset, "hub_mark");
const cover = alias(mediaAsset, "hub_cover");
const seasonVisible = sql`${season.status}<>'archived'`;
const editionOrder = [
  desc(season.current),
  sql`${season.startsOn} desc nulls last`,
  desc(season.key),
];
const eligible = (now: Date) =>
  and(
    isNull(article.archivedAt),
    isNull(article.deletedAt),
    lte(publication.publishedAt, now),
  );
const identity = {
  kind: hub.kind,
  slug: hub.slug,
  name: hub.name,
  classification: classification.label,
  region: hub.region,
  description: hub.description,
  markId: mark.id,
  markCredit: mark.credit,
  markLicense: mark.license,
};

export async function directoryClasses(leagues: boolean) {
  return db
    .selectDistinct({ key: classification.key, label: classification.label })
    .from(hub)
    .innerJoin(
      classification,
      and(
        eq(hub.kind, classification.kind),
        eq(hub.classification, classification.key),
      ),
    )
    .where(
      and(
        publicHub(hub),
        eq(hub.kind, "competition"),
        leagues ? eq(hub.classification, "domestic-league") : undefined,
      ),
    )
    .orderBy(classification.label)
    .limit(30);
}
export async function membershipCompetitions() {
  return db
    .select({ slug: hub.slug, name: hub.name })
    .from(hub)
    .where(
      and(
        publicHub(hub),
        eq(hub.kind, "competition"),
        sql`exists (
      select 1 from ${season} join ${membership} on ${membership.seasonId}=${season.id}
      join football_hub member on member.id=${membership.teamId}
      where ${season.competitionId}=${hub.id} and ${seasonVisible}
        and member.visible and member.ready and member.archived_at is null
    )`,
      ),
    )
    .orderBy(hub.name, hub.slug)
    .limit(200);
}

export async function publicSeasons(
  competitionSlug: string,
  requireMembers = false,
) {
  return db
    .select({ key: season.key, name: season.name, current: season.current })
    .from(season)
    .innerJoin(hub, eq(hub.id, season.competitionId))
    .where(
      and(
        publicHub(hub),
        eq(hub.slug, competitionSlug),
        eq(hub.kind, "competition"),
        seasonVisible,
        requireMembers
          ? sql`exists (select 1 from ${membership}
        join football_hub member on member.id=${membership.teamId} where ${membership.seasonId}=${season.id}
        and member.visible and member.ready and member.archived_at is null)`
          : undefined,
      ),
    )
    .orderBy(...editionOrder)
    .limit(80);
}

type DirectoryInput = {
  page: number;
  term?: string;
  format?: string;
  leagues?: boolean;
  competition?: string;
  season?: string;
};
export async function browseEntities(kind: HubKind, input: DirectoryInput) {
  const term = input.term?.trim().slice(0, 100);
  const where = and(
    publicHub(hub),
    eq(hub.kind, kind),
    input.leagues
      ? eq(hub.classification, "domestic-league")
      : input.format
        ? eq(hub.classification, input.format)
        : undefined,
    term
      ? sql`(strpos(lower(${hub.name}), lower(${term}))>0 or strpos(lower(${hub.shortName}), lower(${term}))>0
      or exists(select 1 from jsonb_array_elements_text(${hub.alternativeNames}) alias where strpos(lower(alias),lower(${term}))>0))`
      : undefined,
    kind === "team" && input.competition
      ? sql`exists (
      select 1 from ${membership} join ${season} on ${season.id}=${membership.seasonId}
      join football_hub c on c.id=${season.competitionId}
      where ${membership.teamId}=${hub.id} and c.kind='competition' and c.visible and c.ready and c.archived_at is null
        and c.slug=${input.competition} and ${seasonVisible}
        ${input.season ? sql`and ${season.key}=${input.season}` : sql``}
    )`
      : undefined,
  );
  const entries = await db
    .select({ ...identity, total: sql<number>`count(*) over()::int` })
    .from(hub)
    .innerJoin(
      classification,
      and(
        eq(classification.kind, hub.kind),
        eq(classification.key, hub.classification),
      ),
    )
    .leftJoin(
      mark,
      and(
        eq(mark.id, hub.logoId),
        eq(mark.state, "ready"),
        isNull(mark.archivedAt),
      ),
    )
    .where(where)
    .orderBy(asc(sql`lower(${hub.name})`), hub.slug, hub.id)
    .limit(directorySize)
    .offset((input.page - 1) * directorySize);
  const associations =
    kind === "team" && entries.length
      ? await db
          .selectDistinctOn([member.slug], {
            team: member.slug,
            name: competition.name,
            season: season.name,
            current: season.current,
          })
          .from(membership)
          .innerJoin(member, eq(member.id, membership.teamId))
          .innerJoin(season, eq(season.id, membership.seasonId))
          .innerJoin(competition, eq(competition.id, season.competitionId))
          .where(
            and(
              inArray(
                member.slug,
                entries.map((entry) => entry.slug),
              ),
              publicHub(member),
              publicHub(competition),
              seasonVisible,
              input.competition
                ? eq(competition.slug, input.competition)
                : undefined,
              input.season ? eq(season.key, input.season) : undefined,
            ),
          )
          .orderBy(
            member.slug,
            ...editionOrder,
            competition.name,
            competition.slug,
          )
      : [];
  return {
    total: entries[0]?.total ?? 0,
    items: entries.map((entry) => ({
      ...entry,
      membership: associations.find((record) => record.team === entry.slug),
    })),
  };
}

export const discoveryHub = cache(async (kind: HubKind, slug: string) => {
  if (!slug || slug.length > 160) return null;
  const [row] = await db
    .select({
      ...identity,
      id: hub.id,
      overview: hub.overview,
      seoTitle: hub.seoTitle,
      seoDescription: hub.seoDescription,
      coverId: cover.id,
      coverCredit: cover.credit,
      coverCaption: cover.caption,
      coverAlt: cover.alt,
      coverVariants: mediaVariants.items,
    })
    .from(hubSlug)
    .innerJoin(hub, eq(hub.id, hubSlug.hubId))
    .innerJoin(
      classification,
      and(
        eq(classification.kind, hub.kind),
        eq(classification.key, hub.classification),
      ),
    )
    .leftJoin(
      mark,
      and(
        eq(mark.id, hub.logoId),
        eq(mark.state, "ready"),
        isNull(mark.archivedAt),
      ),
    )
    .leftJoin(
      cover,
      and(
        eq(cover.id, hub.coverId),
        eq(cover.state, "ready"),
        isNull(cover.archivedAt),
      ),
    )
    .leftJoin(mediaVariants, and(eq(mediaVariants.assetId, cover.id), eq(mediaVariants.state, "ready")))
    .where(and(eq(hubSlug.kind, kind), eq(hubSlug.slug, slug), publicHub(hub)))
    .limit(1);
  if (!row) return null;
  const info = await hubOverview(row.id, kind);
  return info ? { ...row, sections: info.sections } : null;
});

export async function competitionMembers(
  competitionSlug: string,
  key: string,
  page: number,
  limit: number,
) {
  return db
    .select({
      kind: member.kind,
      slug: member.slug,
      name: member.name,
      markId: mark.id,
      markCredit: mark.credit,
      markLicense: mark.license,
      total: sql<number>`count(*) over()::int`,
    })
    .from(membership)
    .innerJoin(member, eq(member.id, membership.teamId))
    .innerJoin(season, eq(season.id, membership.seasonId))
    .innerJoin(competition, eq(competition.id, season.competitionId))
    .leftJoin(
      mark,
      and(
        eq(mark.id, member.logoId),
        eq(mark.state, "ready"),
        isNull(mark.archivedAt),
      ),
    )
    .where(
      and(
        publicHub(member),
        publicHub(competition),
        seasonVisible,
        eq(competition.slug, competitionSlug),
        eq(season.key, key),
      ),
    )
    .orderBy(member.name, member.slug)
    .limit(limit)
    .offset((page - 1) * limit);
}

export async function teamMemberships(
  teamId: string,
  page: number,
  limit: number,
) {
  return db
    .select({
      kind: competition.kind,
      slug: competition.slug,
      name: competition.name,
      markId: mark.id,
      markCredit: mark.credit,
      markLicense: mark.license,
      season: season.name,
      key: season.key,
      current: season.current,
      total: sql<number>`count(*) over()::int`,
    })
    .from(membership)
    .innerJoin(member, eq(member.id, membership.teamId))
    .innerJoin(season, eq(season.id, membership.seasonId))
    .innerJoin(competition, eq(competition.id, season.competitionId))
    .leftJoin(
      mark,
      and(
        eq(mark.id, competition.logoId),
        eq(mark.state, "ready"),
        isNull(mark.archivedAt),
      ),
    )
    .where(
      and(
        eq(member.id, teamId),
        publicHub(member),
        publicHub(competition),
        seasonVisible,
      ),
    )
    .orderBy(...editionOrder, competition.name, competition.slug)
    .limit(limit)
    .offset((page - 1) * limit);
}

export async function hubHighlights(id: string, now = new Date()) {
  // Rank lightweight edition IDs per section, then load only the bounded card set.
  const rows = await db.execute<{
    key: string;
    document: PublishedDocument;
    published_at: string;
    modified_at: string;
  }>(sql`
    with placements as (
      select ${publication.id} as id, ${publicationSection.sectionKey} as key,
        row_number() over (partition by ${publicationSection.sectionKey}
          order by ${publication.publishedAt} desc, ${publication.id} desc) as rank
      from ${publicationSection}
      join ${hubSection} on ${hubSection.hubId}=${publicationSection.hubId}
        and ${hubSection.key}=${publicationSection.sectionKey} and ${hubSection.enabled}
      join ${publication} on ${publication.id}=${publicationSection.publicationId}
      join ${workflow} on ${workflow.publishedId}=${publication.id}
      join ${article} on ${article.id}=${workflow.articleId}
      where ${publicationSection.hubId}=${id} and ${eligible(now)}
        and exists(select 1 from ${hub} where ${hub.id}=${id} and ${publicHub(hub)})
    )
    select p.key, ${publication.document}, ${publication.firstPublishedAt} as published_at, ${publication.modifiedAt} as modified_at
    from placements p join ${publication} on ${publication.id}=p.id
    where p.rank<=6 order by p.key,p.rank limit 120`);
  const cards = await publicArticleRows(
    rows.rows.map(({ document, published_at, modified_at }) => ({
      document,
      publishedAt: new Date(published_at),
      modifiedAt: new Date(modified_at),
    })),
  );
  const sections = new Map<string, typeof cards>();
  for (const [i, { key }] of rows.rows.entries()) {
    const group = sections.get(key) ?? [];
    group.push(cards[i]);
    sections.set(key, group);
  }
  return sections;
}

export async function leadCoverage(id: string, now = new Date()) {
  const rows = await db
    .select({
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
      curated: sql<boolean>`${featured.articleId} is not null`,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .leftJoin(
      featured,
      and(eq(featured.articleId, article.id), eq(featured.hubId, id)),
    )
    .where(
      and(
        eligible(now),
        sql`exists(select 1 from ${hub} where ${hub.id}=${id} and ${publicHub(hub)})`,
        sql`exists (select 1 from ${publicationSection}
      join ${hubSection} on ${hubSection.hubId}=${publicationSection.hubId}
        and ${hubSection.key}=${publicationSection.sectionKey} and ${hubSection.enabled}
      where ${publicationSection.hubId}=${id} and ${publicationSection.publicationId}=${publication.id})`,
      ),
    )
    .orderBy(
      sql`${featured.position} asc nulls last`,
      desc(publication.publishedAt),
      desc(publication.id),
    )
    .limit(6);
  return {
    items: await publicArticleRows(rows),
    curated: rows.some((row) => row.curated),
    primary: await primaryAbout(id, now),
  };
}

export async function analysisPrimaryIn(
  items: Awaited<ReturnType<typeof publishedContent>>,
) {
  const ids = items.map((item) => item.id);
  if (!ids.length) return null;
  const selections = await db
    .select({
      articleId: primarySelection.articleId,
      fixtureId: primarySelection.fixtureId,
    })
    .from(primarySelection)
    .where(
      and(
        inArray(primarySelection.articleId, ids),
        sql`${primarySelection.fixtureId} is not null`,
      ),
    )
    .orderBy(primarySelection.fixtureId)
    .limit(120);
  for (const item of items) {
    const selected = selections.find(
      (row) =>
        row.articleId === item.id &&
        item.football?.fixtures.some(
          (link) =>
            link.id === row.fixtureId &&
            link.type === "pre-match-analysis" &&
            link.facts.status !== "cancelled",
        ),
    );
    if (selected?.fixtureId) return { item, fixtureId: selected.fixtureId };
  }
  return null;
}
