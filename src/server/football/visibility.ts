import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { editorialDb as db } from "../editorial/db";
import { hub, fixture, hubSection } from "./schema";
import type { PublishedFootball } from "../../lib/football/contracts";
export const fixtureVisible = sql`${fixture.status}<>'archived' AND EXISTS(SELECT 1 FROM football_season s WHERE s.id=${fixture.seasonId} AND s.status<>'archived') AND (SELECT count(*) FROM football_hub h WHERE h.id IN (${fixture.competitionId},${fixture.homeId},${fixture.awayId}) AND h.visible=true AND h.ready=true AND h.archived_at IS NULL)=3`;
export async function visibleFootball(
  documents: (PublishedFootball | undefined)[],
) {
  const hubIds = [
    ...new Set(
      documents.flatMap((document) =>
        [...(document?.competitions ?? []), ...(document?.teams ?? [])].map(
          (h) => h.id,
        ),
      ),
    ),
  ];
  const fixtureIds = [
    ...new Set(
      documents.flatMap((document) =>
        (document?.fixtures ?? []).map((f) => f.id),
      ),
    ),
  ];
  const liveHubs = hubIds.length
    ? await db
        .select({ id: hub.id })
        .from(hub)
        .where(
          and(
            inArray(hub.id, hubIds),
            eq(hub.visible, true),
            eq(hub.ready, true),
            sql`${hub.archivedAt} IS NULL`,
          ),
        )
    : [];
  const enabled = hubIds.length
    ? await db
        .select({ hubId: hubSection.hubId, key: hubSection.key })
        .from(hubSection)
        .where(
          and(inArray(hubSection.hubId, hubIds), eq(hubSection.enabled, true)),
        )
    : [];
  const liveFixtures = fixtureIds.length
    ? await db
        .select({
          id: fixture.id,
          status: fixture.status,
          seasonKey: sql<string>`(select key from football_season where id=${fixture.seasonId})`,
          seasonName: sql<string>`(select name from football_season where id=${fixture.seasonId})`,
          homeSlug: sql<string>`(select slug from football_hub where id=${fixture.homeId})`,
          awaySlug: sql<string>`(select slug from football_hub where id=${fixture.awayId})`,
          competitionSlug: sql<string>`(select slug from football_hub where id=${fixture.competitionId})`,
          kickoff: fixture.kickoff,
          home: sql<string>`(select name from football_hub where id=${fixture.homeId})`,
          away: sql<string>`(select name from football_hub where id=${fixture.awayId})`,
          competition: sql<string>`(select name from football_hub where id=${fixture.competitionId})`,
        })
        .from(fixture)
        .where(and(inArray(fixture.id, fixtureIds), fixtureVisible))
    : [];
  const allowedHubs = new Set(liveHubs.map((h) => h.id)),
    allowedFixtures = new Map(liveFixtures.map((f) => [f.id, f]));
  const filter = (items: PublishedFootball["competitions"]) =>
    items
      .filter((h) => allowedHubs.has(h.id))
      .map((h) => ({
        ...h,
        sections: h.sections.filter((key) =>
          enabled.some((s) => s.hubId === h.id && s.key === key),
        ),
      }))
      .filter((h) => h.sections.length);
  return documents.map((document) =>
    document
      ? {
          competitions: filter(document.competitions),
          teams: filter(document.teams),
          fixtures: document.fixtures.flatMap((f) => {
            const info = allowedFixtures.get(f.id);
            return info
              ? [
                  {
                    ...f,
                    facts: { ...info, kickoff: info.kickoff.toISOString() },
                    context:
                      info.home +
                      " v " +
                      info.away +
                      " · " +
                      info.competition +
                      " · " +
                      info.kickoff.toISOString().slice(0, 10) +
                      " UTC · " +
                      info.status,
                  },
                ]
              : [];
          }),
        }
      : undefined,
  );
}
