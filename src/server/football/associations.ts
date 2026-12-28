import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { EditorialDb } from "../editorial/db";
import {
  articleHub,
  articleSection,
  articleFixture,
  revisionHub,
  revisionFixture,
  hub,
  hubSection,
  fixture,
  season,
  categorySuggestion,
} from "./schema";
import {
  emptyFootball,
  footballInput,
  type FootballInput,
  type PublishedFootball,
} from "../../lib/football/contracts";
import {
  permit,
  EditorialError,
  type EditorialActor,
} from "../editorial/policy";
export async function footballSnapshot(
  tx: EditorialDb,
  articleId: string,
): Promise<FootballInput> {
  const hubs = await tx
    .select({ link: articleHub, kind: hub.kind })
    .from(articleHub)
    .innerJoin(hub, eq(hub.id, articleHub.hubId))
    .where(eq(articleHub.articleId, articleId))
    .orderBy(articleHub.hubId);
  const sections = await tx
    .select()
    .from(articleSection)
    .where(eq(articleSection.articleId, articleId))
    .orderBy(articleSection.sectionKey);
  const matches = await tx
    .select()
    .from(articleFixture)
    .where(eq(articleFixture.articleId, articleId))
    .orderBy(articleFixture.fixtureId);
  const snapshot = emptyFootball();
  for (const row of hubs)
    snapshot[row.kind === "competition" ? "competitions" : "teams"].push({
      id: row.link.hubId,
      sections: sections
        .filter((s) => s.hubId === row.link.hubId)
        .map(
          (s) => s.sectionKey,
        ) as FootballInput["competitions"][number]["sections"],
      mode: row.link.mode as "manual" | "confirmed-suggestion",
      primaryAbout: row.link.primaryAbout,
      featured: row.link.featured,
    });
  snapshot.fixtures = matches.map((row) => ({
    id: row.fixtureId,
    type: row.type as FootballInput["fixtures"][number]["type"],
    primaryAnalysis: row.primaryAnalysis,
  }));
  return snapshot;
}
export async function validateAssociations(
  tx: EditorialDb,
  input: FootballInput,
  previous?: FootballInput,
  publication = false,
) {
  const issues: string[] = [];
  for (const [key, kind] of [
    ["competitions", "competition"],
    ["teams", "team"],
  ] as const)
    for (const association of input[key]) {
      const [entity] = await tx
        .select()
        .from(hub)
        .where(and(eq(hub.id, association.id), eq(hub.kind, kind)));
      const old = previous?.[key].find((item) => item.id === association.id);
      if (!entity || (entity.archivedAt && (publication || !old))) {
        issues.push("A selected " + kind + " is unavailable or archived");
        continue;
      }
      const sections = await tx
        .select()
        .from(hubSection)
        .where(eq(hubSection.hubId, entity.id));
      for (const section of association.sections) {
        const target = sections.find((s) => s.key === section);
        if (
          !target ||
          (!target.enabled && (publication || !old?.sections.includes(section)))
        )
          issues.push(
            "A selected " + kind + " section is disabled or unsupported",
          );
      }
    }
  for (const association of input.fixtures) {
    const [match] = await tx
      .select()
      .from(fixture)
      .where(eq(fixture.id, association.id));
    const existed = previous?.fixtures.some((f) => f.id === association.id);
    if (!match || (match.status === "archived" && (publication || !existed))) {
      issues.push("A related fixture is unavailable or archived");
      continue;
    }
    const [edition] = await tx
      .select()
      .from(season)
      .where(eq(season.id, match.seasonId));
    if (publication && edition?.status === "archived")
      issues.push("A related fixture season is archived");
    if (publication) {
      const parents = await tx
        .select({ id: hub.id })
        .from(hub)
        .where(
          and(
            inArray(hub.id, [match.competitionId, match.homeId, match.awayId]),
            sql`${hub.archivedAt} IS NULL`,
          ),
        );
      if (parents.length !== 3)
        issues.push("A related fixture has an archived competition or team");
    }
  }
  return [...new Set(issues)];
}
export async function syncFootball(
  tx: EditorialDb,
  id: string,
  input: FootballInput,
  actor: EditorialActor,
  previous?: FootballInput,
  historical = false,
) {
  const parsed = footballInput.parse(input);
  if (JSON.stringify(parsed) !== JSON.stringify(previous ?? emptyFootball())) {
    permit(actor, "articles.associate");
    permit(actor, "football.view");
  }
  const issues = await validateAssociations(
    tx,
    parsed,
    historical ? parsed : previous,
  );
  if (issues.length)
    throw new EditorialError(409, "placement", issues.join(". "));
  await tx.delete(articleSection).where(eq(articleSection.articleId, id));
  await tx.delete(articleHub).where(eq(articleHub.articleId, id));
  await tx.delete(articleFixture).where(eq(articleFixture.articleId, id));
  for (const association of [...parsed.competitions, ...parsed.teams]) {
    await tx.insert(articleHub).values({
      articleId: id,
      hubId: association.id,
      mode: association.mode,
      primaryAbout: association.primaryAbout,
      featured: association.featured,
    });
    await tx.insert(articleSection).values(
      association.sections.map((sectionKey) => ({
        articleId: id,
        hubId: association.id,
        sectionKey,
      })),
    );
  }
  if (parsed.fixtures.length)
    await tx.insert(articleFixture).values(
      parsed.fixtures.map((association) => ({
        articleId: id,
        fixtureId: association.id,
        type: association.type,
        primaryAnalysis: association.primaryAnalysis,
      })),
    );
}
export async function retainFootball(
  tx: EditorialDb,
  revisionId: string,
  input: FootballInput,
) {
  const ids = [...input.competitions, ...input.teams].map((item) => item.id);
  if (ids.length)
    await tx
      .insert(revisionHub)
      .values(ids.map((hubId) => ({ revisionId, hubId })))
      .onConflictDoNothing();
  if (input.fixtures.length)
    await tx
      .insert(revisionFixture)
      .values(
        input.fixtures.map((item) => ({ revisionId, fixtureId: item.id })),
      )
      .onConflictDoNothing();
}
export async function freezeFootball(
  tx: EditorialDb,
  input: FootballInput,
): Promise<PublishedFootball> {
  const document: PublishedFootball = {
    competitions: [],
    teams: [],
    fixtures: input.fixtures.map((item) => ({ id: item.id, type: item.type })),
  };
  for (const key of ["competitions", "teams"] as const)
    for (const association of input[key]) {
      const [entity] = await tx
        .select({ id: hub.id, name: hub.name, slug: hub.slug })
        .from(hub)
        .where(eq(hub.id, association.id));
      if (!entity)
        throw new EditorialError(409, "entity", "Football entity unavailable");
      document[key].push({
        ...entity,
        sections: [...association.sections].sort(),
      });
    }
  return document;
}
export async function sectionSuggestions(
  tx: EditorialDb,
  categoryId: string,
  hubIds: string[],
) {
  if (!hubIds.length) return [];
  const entities = await tx
    .select({ id: hub.id, kind: hub.kind })
    .from(hub)
    .where(inArray(hub.id, hubIds));
  const sections = await tx
    .select()
    .from(hubSection)
    .where(and(inArray(hubSection.hubId, hubIds), eq(hubSection.enabled, true)))
    .orderBy(asc(hubSection.position));
  const policy = await tx
    .select()
    .from(categorySuggestion)
    .where(eq(categorySuggestion.categoryId, categoryId))
    .orderBy(asc(categorySuggestion.position));
  return entities.map((entity) => ({
    id: entity.id,
    suggested: policy
      .filter(
        (p) =>
          p.kind === entity.kind &&
          sections.some((s) => s.hubId === entity.id && s.key === p.sectionKey),
      )
      .map((p) => p.sectionKey),
    available: sections
      .filter((s) => s.hubId === entity.id)
      .map((s) => ({ key: s.key, label: s.label })),
    requiresConfirmation: true,
  }));
}
export const hubLiveSql = sql`${hub.visible}=true AND ${hub.ready}=true AND ${hub.archivedAt} IS NULL`;
