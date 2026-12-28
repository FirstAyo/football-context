import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db, type EditorialDb } from "../editorial/db";
import {
  hub,
  hubSlug,
  season,
  membership,
  fixture,
  classification,
  hubSection,
  sectionDefinition,
  fixtureAlias,
} from "./schema";
import {
  hubInput,
  directoryFilters,
  slugKey,
  fixtureStates,
  fixtureTransitions,
  type HubKind,
} from "../../lib/football/contracts";
import { resolveLocalTime, timeZoneSchema } from "../../lib/editorial/workflow";
import {
  footballActor,
  footballMutation,
  versionCheck,
  publicChange,
  permit,
  EditorialError,
} from "./policy";
import { mediaAsset } from "../editorial/schema";
import type { EditorialActor } from "../editorial/policy";
import { recordAudit } from "../identity/audit";
export const resourceKinds = [
  "competitions",
  "teams",
  "seasons",
  "fixtures",
] as const;
export type FootballResource = (typeof resourceKinds)[number];
export async function archiveEntity(headers: Headers, input: unknown) {
  const command = z
    .object({
      resource: z.enum(resourceKinds),
      id: z.uuid(),
      version: z.number().int().positive(),
      action: z.enum(["archive", "restore", "delete"]),
    })
    .strict()
    .parse(input);
  if (command.action !== "delete") return archiveOrRestore(headers, input);
  const permission =
    command.resource === "competitions"
      ? "competitions.manage"
      : command.resource === "teams"
        ? "teams.manage"
        : command.resource === "seasons"
          ? "seasons.manage"
          : "fixtures.manage";
  return footballMutation(headers, permission, async (tx, actor) => {
    if (command.resource === "competitions" || command.resource === "teams") {
      const row = await requireHub(
        tx,
        command.id,
        command.resource === "competitions" ? "competition" : "team",
        false,
      );
      versionCheck(row, command.version);
      if (!row.archivedAt)
        throw new EditorialError(
          409,
          "archive-first",
          "Archive the unused entity before deletion",
        );
      await tx.delete(hubSection).where(eq(hubSection.hubId, row.id));
      await tx.delete(hubSlug).where(eq(hubSlug.hubId, row.id));
      await tx.delete(hub).where(eq(hub.id, row.id));
    } else if (command.resource === "seasons") {
      const [row] = await tx
        .select()
        .from(season)
        .where(eq(season.id, command.id))
        .for("update");
      versionCheck(row, command.version);
      if (row.status !== "archived")
        throw new EditorialError(
          409,
          "archive-first",
          "Archive the unused season before deletion",
        );
      await tx.delete(season).where(eq(season.id, row.id));
    } else {
      const [row] = await tx
        .select()
        .from(fixture)
        .where(eq(fixture.id, command.id))
        .for("update");
      versionCheck(row, command.version);
      if (row.status !== "archived")
        throw new EditorialError(
          409,
          "archive-first",
          "Archive the unused fixture before deletion",
        );
      await tx.delete(fixture).where(eq(fixture.id, row.id));
    }
    await recordAudit(
      "football.unused_record_deleted",
      actor.user.id,
      null,
      tx,
      command.id,
    );
    return { ok: true };
  });
}
const escapeLike = (text: string) =>
  "%" + text.replace(/[\\%_]/g, "\\$&") + "%";
export async function requireHub(
  tx: EditorialDb,
  id: string,
  kind?: HubKind,
  active = true,
) {
  const [row] = await tx
    .select()
    .from(hub)
    .where(and(eq(hub.id, id), kind ? eq(hub.kind, kind) : undefined));
  if (!row || (active && row.archivedAt))
    throw new EditorialError(
      409,
      "entity",
      "Choose an available " + (kind ?? "entity"),
    );
  return row;
}
async function checkImages(
  tx: EditorialDb,
  actor: EditorialActor,
  ids: (string | null)[],
  retained: (string | null)[] = [],
) {
  for (const id of new Set(ids.filter((v): v is string => Boolean(v)))) {
    const [image] = await tx
      .select()
      .from(mediaAsset)
      .where(eq(mediaAsset.id, id));
    if (
      !image ||
      image.state !== "ready" ||
      image.archivedAt ||
      (!retained.includes(id) &&
        image.uploadedBy !== actor.user.id &&
        !actor.permissions.has("media.read-any"))
    )
      throw new EditorialError(
        400,
        "media",
        "Choose a ready authorized library image",
      );
  }
}
export async function saveHub(headers: Headers, input: unknown) {
  const command = z
    .object({
      id: z.uuid().nullable(),
      version: z.number().int().nonnegative(),
      data: hubInput,
    })
    .strict()
    .parse(input);
  return footballMutation(
    headers,
    command.data.kind === "competition"
      ? "competitions.manage"
      : "teams.manage",
    async (tx, actor) => {
      const [old] = command.id
        ? await tx
            .select()
            .from(hub)
            .where(eq(hub.id, command.id))
            .for("update")
        : [];
      if (command.id) versionCheck(old, command.version);
      if (old && (old.kind !== command.data.kind || old.archivedAt))
        throw new EditorialError(
          409,
          "archived",
          "Restore the entity before editing; its kind cannot change",
        );
      publicChange(
        actor,
        Boolean(old?.visible && old.ready),
        command.data.visible && command.data.ready,
      );
      await checkImages(
        tx,
        actor,
        [command.data.logoId, command.data.coverId],
        [old?.logoId ?? null, old?.coverId ?? null],
      );
      const [supported] = await tx
        .select()
        .from(classification)
        .where(
          and(
            eq(classification.kind, command.data.kind),
            eq(classification.key, command.data.classification),
          ),
        );
      if (!supported)
        throw new EditorialError(
          400,
          "classification",
          "Choose a supported classification",
        );
      const id = command.id ?? randomUUID();
      const [reserved] = await tx
        .select()
        .from(hubSlug)
        .where(
          and(
            eq(hubSlug.kind, command.data.kind),
            eq(hubSlug.slug, command.data.slug),
          ),
        );
      if (reserved && reserved.hubId !== id)
        throw new EditorialError(
          409,
          "slug",
          "This canonical or historical slug is already reserved",
        );
      const values = {
        ...command.data,
        version: (old?.version ?? 0) + 1,
        updatedAt: new Date(),
      };
      if (old) await tx.update(hub).set(values).where(eq(hub.id, id));
      else {
        await tx.insert(hub).values({ ...values, id });
        const definitions = await tx
          .select()
          .from(sectionDefinition)
          .where(eq(sectionDefinition.kind, command.data.kind))
          .orderBy(asc(sectionDefinition.position));
        if (!definitions.length)
          throw new EditorialError(
            409,
            "definitions",
            "Initialize supported football definitions before creating entities",
          );
        await tx.insert(hubSection).values(
          definitions.map((definition, position) => ({
            hubId: id,
            kind: definition.kind,
            key: definition.key,
            label: definition.label,
            description: definition.description,
            enabled: true,
            position,
          })),
        );
      }
      await tx
        .insert(hubSlug)
        .values({ kind: command.data.kind, slug: command.data.slug, hubId: id })
        .onConflictDoNothing();
      await recordAudit(
        old ? "football.entity_updated" : "football.entity_created",
        actor.user.id,
        null,
        tx,
        id,
      );
      return { id, version: values.version };
    },
  );
}
const seasonInput = z
  .object({
    competitionId: z.uuid(),
    name: z.string().trim().min(2).max(120),
    key: slugKey,
    startsOn: z.iso.date().nullable().default(null),
    endsOn: z.iso.date().nullable().default(null),
    status: z.enum(["upcoming", "active", "completed", "archived"]),
    current: z.boolean(),
    teamIds: z
      .array(z.uuid())
      .max(200)
      .refine((ids) => new Set(ids).size === ids.length),
    confirmMembershipChanges: z.boolean().default(false),
  })
  .strict()
  .refine((v) => !v.startsOn || !v.endsOn || v.startsOn <= v.endsOn, {
    message: "Season end must not precede its start",
    path: ["endsOn"],
  })
  .refine((v) => !v.current || v.status !== "archived", {
    message: "An archived season cannot be current",
    path: ["current"],
  });
export async function saveSeason(headers: Headers, input: unknown) {
  const command = z
    .object({
      id: z.uuid().nullable(),
      version: z.number().int().nonnegative(),
      data: seasonInput,
    })
    .strict()
    .parse(input);
  return footballMutation(headers, "seasons.manage", async (tx, actor) => {
    const competition = await requireHub(
      tx,
      command.data.competitionId,
      "competition",
    );
    publicChange(actor, competition.visible && competition.ready, false);
    const [old] = command.id
      ? await tx
          .select()
          .from(season)
          .where(eq(season.id, command.id))
          .for("update")
      : [];
    if (command.id) versionCheck(old, command.version);
    if (old?.status === "archived")
      throw new EditorialError(
        409,
        "archived",
        "Restore the season before editing",
      );
    if (old && old.competitionId !== command.data.competitionId)
      throw new EditorialError(
        409,
        "competition",
        "A historical season cannot move to another competition",
      );
    const id = command.id ?? randomUUID();
    const previous = old
      ? await tx.select().from(membership).where(eq(membership.seasonId, id))
      : [];
    const changed =
      JSON.stringify(previous.map((m) => m.teamId).sort()) !==
      JSON.stringify([...command.data.teamIds].sort());
    if (old && changed && !command.data.confirmMembershipChanges)
      throw new EditorialError(
        409,
        "membership-confirmation",
        "Confirm changes to historical season membership",
      );
    for (const teamId of command.data.teamIds)
      await requireHub(tx, teamId, "team");
    const removed = previous.filter(
      (m) => !command.data.teamIds.includes(m.teamId),
    );
    if (removed.length) {
      const used = await tx
        .select({ id: fixture.id })
        .from(fixture)
        .where(
          and(
            eq(fixture.seasonId, id),
            eq(fixture.membershipPolicy, "strict"),
            sql`(${fixture.homeId} IN (${sql.join(
              removed.map((m) => sql`${m.teamId}`),
              sql`,`,
            )}) OR ${fixture.awayId} IN (${sql.join(
              removed.map((m) => sql`${m.teamId}`),
              sql`,`,
            )}))`,
          ),
        )
        .limit(1);
      if (used.length)
        throw new EditorialError(
          409,
          "history",
          "A fixture relies on that historical membership; retain it or explicitly verify a fixture exception first",
        );
    }
    const { teamIds, confirmMembershipChanges, ...data } = command.data;
    void confirmMembershipChanges;
    if (data.current)
      await tx
        .update(season)
        .set({
          current: false,
          version: sql`${season.version}+1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(season.competitionId, data.competitionId),
            eq(season.current, true),
            sql`${season.id}<>${id}`,
          ),
        );
    const values = {
      ...data,
      version: (old?.version ?? 0) + 1,
      updatedAt: new Date(),
    };
    if (old) await tx.update(season).set(values).where(eq(season.id, id));
    else await tx.insert(season).values({ ...values, id });
    for (const row of removed)
      await tx
        .delete(membership)
        .where(
          and(eq(membership.seasonId, id), eq(membership.teamId, row.teamId)),
        );
    for (const teamId of teamIds)
      await tx
        .insert(membership)
        .values({ seasonId: id, teamId })
        .onConflictDoNothing();
    await recordAudit("football.season_saved", actor.user.id, null, tx, id);
    return { id, version: values.version };
  });
}
const fixtureInput = z
  .object({
    competitionId: z.uuid(),
    seasonId: z.uuid(),
    homeId: z.uuid(),
    awayId: z.uuid(),
    localTime: z.string().max(16),
    timeZone: timeZoneSchema,
    fold: z.enum(["reject", "earlier", "later"]).default("reject"),
    venue: z.string().trim().max(240).default(""),
    round: z.string().trim().max(120).default(""),
    status: z.enum(fixtureStates),
    membershipPolicy: z
      .enum(["strict", "verified-exception"])
      .default("strict"),
    membershipReason: z.string().trim().max(1000).default(""),
  })
  .strict()
  .refine((v) => v.homeId !== v.awayId, {
    message: "Home and away teams must be different",
    path: ["awayId"],
  });
export async function saveFixture(headers: Headers, input: unknown) {
  const command = z
    .object({
      id: z.uuid().nullable(),
      version: z.number().int().nonnegative(),
      data: fixtureInput,
    })
    .strict()
    .parse(input);
  let kickoff: Date;
  try {
    kickoff = resolveLocalTime(
      command.data.localTime,
      command.data.timeZone,
      command.data.fold,
    );
  } catch (error) {
    throw new EditorialError(
      400,
      "time",
      error instanceof Error ? error.message : "Invalid kickoff",
    );
  }
  if (kickoff.getUTCFullYear() < 1900 || kickoff.getUTCFullYear() > 2100)
    throw new EditorialError(
      400,
      "time",
      "Kickoff must be between 1900 and 2100",
    );
  return footballMutation(headers, "fixtures.manage", async (tx, actor) => {
    const [old] = command.id
      ? await tx
          .select()
          .from(fixture)
          .where(eq(fixture.id, command.id))
          .for("update")
      : [];
    if (command.id) versionCheck(old, command.version);
    if (old) {
      const previousCompetition = await requireHub(
        tx,
        old.competitionId,
        "competition",
        false,
      );
      publicChange(
        actor,
        previousCompetition.visible && previousCompetition.ready,
        false,
      );
    }
    if (old && !fixtureTransitions[old.status]?.includes(command.data.status))
      throw new EditorialError(
        409,
        "transition",
        "Use an allowed fixture lifecycle transition, or restore archived fixtures first",
      );
    if (old?.status === "archived")
      throw new EditorialError(
        409,
        "archived",
        "Restore the fixture before editing",
      );
    const competition = await requireHub(
      tx,
      command.data.competitionId,
      "competition",
    );
    publicChange(actor, competition.visible && competition.ready, false);
    await requireHub(tx, command.data.homeId, "team");
    await requireHub(tx, command.data.awayId, "team");
    const [edition] = await tx
      .select()
      .from(season)
      .where(
        and(
          eq(season.id, command.data.seasonId),
          eq(season.competitionId, command.data.competitionId),
        ),
      );
    if (!edition || edition.status === "archived")
      throw new EditorialError(
        400,
        "season",
        "Choose a nonarchived season of this competition",
      );
    const members = await tx
      .select()
      .from(membership)
      .where(eq(membership.seasonId, edition.id));
    const missing = [command.data.homeId, command.data.awayId].some(
      (id) => !members.some((m) => m.teamId === id),
    );
    if (command.data.membershipPolicy === "verified-exception") {
      if (
        !old ||
        old.membershipPolicy !== "verified-exception" ||
        old.seasonId !== command.data.seasonId ||
        old.homeId !== command.data.homeId ||
        old.awayId !== command.data.awayId ||
        old.membershipReason !== command.data.membershipReason
      )
        permit(actor, "fixtures.override-membership");
      if (command.data.membershipReason.length < 15)
        throw new EditorialError(
          400,
          "membership",
          "Explain and verify the exceptional membership (15 characters minimum)",
        );
    } else if (missing)
      throw new EditorialError(
        400,
        "membership",
        "Both teams must belong to this exact competition season; no historical membership is inferred",
      );
    const { localTime, fold, ...data } = command.data;
    void localTime;
    void fold;
    const id = command.id ?? randomUUID();
    const values = {
      ...data,
      kickoff,
      version: (old?.version ?? 0) + 1,
      updatedAt: new Date(),
      previousStatus:
        command.data.status === "archived"
          ? (old?.status ?? "upcoming")
          : (old?.previousStatus ?? null),
    };
    if (old) await tx.update(fixture).set(values).where(eq(fixture.id, id));
    else await tx.insert(fixture).values({ ...values, id });
    await recordAudit("football.fixture_saved", actor.user.id, null, tx, id);
    return { id, version: values.version };
  });
}
export async function footballDirectory(
  headers: Headers,
  resource: FootballResource,
  input: unknown,
) {
  const actor = await footballActor(headers);
  const query = directoryFilters.parse(input);
  const hubKind = resource === "competitions" ? "competition" : "team";
  const rowsBase = {
    resource,
    query,
    permissions: [...actor.permissions],
    classifications: await db
      .select()
      .from(classification)
      .orderBy(classification.kind, classification.key),
  };
  if (resource === "competitions" || resource === "teams") {
    const where = and(
      eq(hub.kind, hubKind),
      query.q
        ? sql`(${hub.name} ILIKE ${escapeLike(query.q)} OR ${hub.shortName} ILIKE ${escapeLike(query.q)} OR ${hub.alternativeNames}::text ILIKE ${escapeLike(query.q)})`
        : undefined,
      query.status === "archived"
        ? sql`${hub.archivedAt} IS NOT NULL`
        : query.status === "all"
          ? undefined
          : sql`${hub.archivedAt} IS NULL`,
      query.classification
        ? eq(hub.classification, query.classification)
        : undefined,
    );
    const [{ total }] = await db
      .select({ total: count() })
      .from(hub)
      .where(where);
    const rows = await db
      .select({
        id: hub.id,
        name: hub.name,
        slug: hub.slug,
        classification: hub.classification,
        region: hub.region,
        visible: hub.visible,
        ready: hub.ready,
        archivedAt: hub.archivedAt,
        version: hub.version,
        updatedAt: hub.updatedAt,
      })
      .from(hub)
      .where(where)
      .orderBy(
        query.sort === "name"
          ? asc(hub.name)
          : query.sort === "oldest"
            ? asc(hub.updatedAt)
            : desc(hub.updatedAt),
        asc(hub.id),
      )
      .limit(20)
      .offset((query.page - 1) * 20);
    return {
      ...rowsBase,
      total: Number(total),
      rows: rows.map((row) => ({
        ...row,
        status: row.archivedAt
          ? "archived"
          : row.visible && row.ready
            ? "ready / visible"
            : "private / not ready",
        updatedAt: row.updatedAt.toISOString(),
        archivedAt: row.archivedAt?.toISOString() ?? null,
      })),
    };
  }
  if (resource === "seasons") {
    const where = and(
      query.q ? sql`${season.name} ILIKE ${escapeLike(query.q)}` : undefined,
      query.competition
        ? eq(season.competitionId, query.competition)
        : undefined,
      query.team
        ? sql`EXISTS(SELECT 1 FROM football_membership m WHERE m.season_id=${season.id} AND m.team_id=${query.team})`
        : undefined,
      query.status === "all"
        ? undefined
        : query.status === "nonarchived"
          ? sql`${season.status}<>'archived'`
          : eq(season.status, query.status),
    );
    const [{ total }] = await db
      .select({ total: count() })
      .from(season)
      .where(where);
    const rows = await db
      .select({
        id: season.id,
        name: season.name,
        slug: season.key,
        status: season.status,
        version: season.version,
        current: season.current,
        competitionName: sql<string>`(SELECT name FROM football_hub WHERE id=${season.competitionId})`,
        competition: hub.name,
        updatedAt: season.updatedAt,
      })
      .from(season)
      .innerJoin(hub, eq(hub.id, season.competitionId))
      .where(where)
      .orderBy(
        query.sort === "name"
          ? asc(season.name)
          : query.sort === "oldest"
            ? asc(season.updatedAt)
            : desc(season.updatedAt),
        asc(season.id),
      )
      .limit(20)
      .offset((query.page - 1) * 20);
    return {
      ...rowsBase,
      total: Number(total),
      rows: rows.map((row) => ({
        ...row,
        updatedAt: row.updatedAt.toISOString(),
      })),
    };
  }
  const where = and(
    query.q
      ? sql`(${fixture.venue} ILIKE ${escapeLike(query.q)} OR EXISTS(SELECT 1 FROM football_hub h WHERE h.id IN (${fixture.homeId},${fixture.awayId}) AND h.name ILIKE ${escapeLike(query.q)}))`
      : undefined,
    query.competition
      ? eq(fixture.competitionId, query.competition)
      : undefined,
    query.season ? eq(fixture.seasonId, query.season) : undefined,
    query.team
      ? sql`(${fixture.homeId}=${query.team} OR ${fixture.awayId}=${query.team})`
      : undefined,
    query.status === "all"
      ? undefined
      : query.status === "nonarchived"
        ? sql`${fixture.status}<>'archived'`
        : eq(fixture.status, query.status),
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(fixture)
    .where(where);
  const rows = await db
    .select({
      id: fixture.id,
      name: sql<string>`(SELECT name FROM football_hub WHERE id=${fixture.homeId}) || ' vs ' || (SELECT name FROM football_hub WHERE id=${fixture.awayId})`,
      slug: sql<string>`${fixture.id}::text`,
      status: fixture.status,
      version: fixture.version,
      kickoff: fixture.kickoff,
      competition: sql<string>`(SELECT name FROM football_hub WHERE id=${fixture.competitionId})`,
      updatedAt: fixture.updatedAt,
    })
    .from(fixture)
    .where(where)
    .orderBy(
      query.sort === "oldest"
        ? asc(fixture.updatedAt)
        : query.sort === "kickoff"
          ? asc(fixture.kickoff)
          : desc(fixture.updatedAt),
      asc(fixture.id),
    )
    .limit(20)
    .offset((query.page - 1) * 20);
  return {
    ...rowsBase,
    total: Number(total),
    rows: rows.map((row) => ({
      ...row,
      kickoff: row.kickoff.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  };
}
export async function entityDetail(
  headers: Headers,
  resource: FootballResource,
  id: string,
) {
  z.uuid().parse(id);
  const actor = await footballActor(headers);
  if (resource === "competitions" || resource === "teams") {
    const row = await requireHub(
      db,
      id,
      resource === "competitions" ? "competition" : "team",
      false,
    );
    const sections = await db
      .select()
      .from(hubSection)
      .where(eq(hubSection.hubId, id))
      .orderBy(asc(hubSection.position));
    const seasons = await db
      .select({
        id: season.id,
        name: season.name,
        competitionName: sql<string>`(SELECT name FROM football_hub WHERE id=${season.competitionId})`,
        status: season.status,
        current: season.current,
      })
      .from(season)
      .where(
        resource === "competitions"
          ? eq(season.competitionId, id)
          : sql`EXISTS(SELECT 1 FROM football_membership m WHERE m.season_id=${season.id} AND m.team_id=${id})`,
      )
      .orderBy(desc(season.startsOn), desc(season.createdAt))
      .limit(100);
    return {
      resource,
      row: {
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        archivedAt: row.archivedAt?.toISOString() ?? null,
      },
      sections,
      seasons,
      permissions: [...actor.permissions],
    };
  }
  if (resource === "seasons") {
    const [row] = await db.select().from(season).where(eq(season.id, id));
    if (!row) throw new EditorialError(404, "missing", "Season unavailable");
    const members = await db
      .select({ id: hub.id, name: hub.name })
      .from(membership)
      .innerJoin(hub, eq(hub.id, membership.teamId))
      .where(eq(membership.seasonId, id))
      .orderBy(hub.name)
      .limit(200);
    const competition = await requireHub(
      db,
      row.competitionId,
      "competition",
      false,
    );
    return {
      resource,
      row: {
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      },
      members,
      competition: { id: competition.id, name: competition.name },
      permissions: [...actor.permissions],
    };
  }
  const [row] = await db.select().from(fixture).where(eq(fixture.id, id));
  if (!row) throw new EditorialError(404, "missing", "Fixture unavailable");
  const related = await db
    .select({ id: hub.id, name: hub.name })
    .from(hub)
    .where(inArray(hub.id, [row.competitionId, row.homeId, row.awayId]));
  const [edition] = await db
    .select({ id: season.id, name: season.name })
    .from(season)
    .where(eq(season.id, row.seasonId));
  const aliases = actor.permissions.has("aliases.manage")
    ? await db
        .select()
        .from(fixtureAlias)
        .where(eq(fixtureAlias.fixtureId, id))
        .orderBy(desc(fixtureAlias.updatedAt))
        .limit(50)
    : [];
  return {
    resource,
    row: {
      ...row,
      membershipReason: actor.permissions.has("fixtures.manage")
        ? row.membershipReason
        : "",
      kickoff: row.kickoff.toISOString(),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    related,
    season: edition,
    aliases: aliases.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
    permissions: [...actor.permissions],
  };
}
async function archiveOrRestore(headers: Headers, input: unknown) {
  const command = z
    .object({
      resource: z.enum(resourceKinds),
      id: z.uuid(),
      version: z.number().int().positive(),
      action: z.enum(["archive", "restore"]),
    })
    .strict()
    .parse(input);
  const permission =
    command.resource === "competitions"
      ? "competitions.manage"
      : command.resource === "teams"
        ? "teams.manage"
        : command.resource === "seasons"
          ? "seasons.manage"
          : "fixtures.manage";
  return footballMutation(headers, permission, async (tx, actor) => {
    if (command.resource === "competitions" || command.resource === "teams") {
      const row = await requireHub(
        tx,
        command.id,
        command.resource === "competitions" ? "competition" : "team",
        false,
      );
      versionCheck(row, command.version);
      publicChange(actor, row.visible && row.ready, false);
      if (Boolean(row.archivedAt) !== (command.action === "restore"))
        throw new EditorialError(
          409,
          "state",
          "Reload the current archive state before continuing",
        );
      await tx
        .update(hub)
        .set({
          archivedAt: command.action === "archive" ? new Date() : null,
          visible: false,
          ready: false,
          version: row.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(hub.id, row.id));
    } else if (command.resource === "seasons") {
      const [row] = await tx
        .select()
        .from(season)
        .where(eq(season.id, command.id))
        .for("update");
      versionCheck(row, command.version);
      const competition = await requireHub(
        tx,
        row.competitionId,
        "competition",
        false,
      );
      publicChange(actor, competition.visible && competition.ready, false);
      if ((row.status === "archived") !== (command.action === "restore"))
        throw new EditorialError(
          409,
          "state",
          "Reload the current archive state before continuing",
        );
      await tx
        .update(season)
        .set({
          status: command.action === "archive" ? "archived" : "upcoming",
          current: false,
          version: row.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(season.id, row.id));
    } else {
      const [row] = await tx
        .select()
        .from(fixture)
        .where(eq(fixture.id, command.id))
        .for("update");
      versionCheck(row, command.version);
      const competition = await requireHub(
        tx,
        row.competitionId,
        "competition",
        false,
      );
      publicChange(actor, competition.visible && competition.ready, false);
      if ((row.status === "archived") !== (command.action === "restore"))
        throw new EditorialError(
          409,
          "state",
          "Reload the current archive state before continuing",
        );
      await tx
        .update(fixture)
        .set({
          status:
            command.action === "archive"
              ? "archived"
              : (row.previousStatus ?? "upcoming"),
          previousStatus: command.action === "archive" ? row.status : null,
          version: row.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(fixture.id, row.id));
    }
    await recordAudit(
      "football." + command.action,
      actor.user.id,
      null,
      tx,
      command.id,
    );
    return { ok: true };
  });
}
