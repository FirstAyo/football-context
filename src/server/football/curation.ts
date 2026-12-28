import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db } from "../editorial/db";
import {
  hub,
  hubSection,
  articleSection,
  publicationSection,
  publicationHub,
  publicationFixture,
  fixture,
  primarySelection,
  featured,
  fixtureAlias,
  aliasEvent,
} from "./schema";
import { article } from "../editorial/schema";
import { workflow } from "../editorial/workflow-schema";
import {
  footballActor,
  footballMutation,
  versionCheck,
  publicChange,
  EditorialError,
} from "./policy";
import { requireHub } from "./entities";
import { assertReadArticle, canReadArticle } from "../editorial/policy";
import { footballSnapshot } from "./associations";
import { sectionKeys, validAlias } from "../../lib/football/contracts";
import { recordAudit } from "../identity/audit";
export async function saveSections(headers: Headers, input: unknown) {
  const body = z
    .object({
      hubId: z.uuid(),
      version: z.number().int().positive(),
      confirmAffected: z.boolean().default(false),
      sections: z
        .array(
          z
            .object({
              key: z.enum(sectionKeys),
              label: z.string().trim().min(1).max(100),
              description: z.string().trim().max(1000),
              enabled: z.boolean(),
            })
            .strict(),
        )
        .min(1)
        .max(20),
    })
    .strict()
    .parse(input);
  return footballMutation(headers, "sections.manage", async (tx, actor) => {
    const entity = await requireHub(tx, body.hubId);
    versionCheck(entity, body.version);
    publicChange(
      actor,
      entity.visible && entity.ready,
      entity.visible && entity.ready,
    );
    const old = await tx
      .select()
      .from(hubSection)
      .where(eq(hubSection.hubId, body.hubId));
    if (
      new Set(body.sections.map((s) => s.key)).size !== old.length ||
      body.sections.length !== old.length ||
      body.sections.some((s) => !old.some((o) => o.key === s.key))
    )
      throw new EditorialError(
        400,
        "sections",
        "Submit each supported section exactly once; section identifiers cannot change",
      );
    let affected = 0;
    for (const section of body.sections)
      if (
        !section.enabled &&
        old.some((s) => s.key === section.key && s.enabled)
      ) {
        const [working] = await tx
          .select({ total: count() })
          .from(articleSection)
          .where(
            and(
              eq(articleSection.hubId, body.hubId),
              eq(articleSection.sectionKey, section.key),
            ),
          );
        const [published] = await tx
          .select({ total: count() })
          .from(publicationSection)
          .where(
            and(
              eq(publicationSection.hubId, body.hubId),
              eq(publicationSection.sectionKey, section.key),
            ),
          );
        affected += Number(working.total) + Number(published.total);
      }
    if (affected && !body.confirmAffected)
      throw new EditorialError(
        409,
        "section-impact",
        `Disabling sections affects ${affected} current or retained placement references. Confirm hiding those destinations; articles and associations will be retained`,
      );
    await tx
      .update(hubSection)
      .set({ position: sql`${hubSection.position}+1000` })
      .where(eq(hubSection.hubId, body.hubId));
    for (const [position, section] of body.sections.entries())
      await tx
        .update(hubSection)
        .set({ ...section, position })
        .where(
          and(
            eq(hubSection.hubId, body.hubId),
            eq(hubSection.key, section.key),
          ),
        );
    await tx
      .update(hub)
      .set({ version: entity.version + 1, updatedAt: new Date() })
      .where(eq(hub.id, entity.id));
    await recordAudit(
      "football.sections_configured",
      actor.user.id,
      null,
      tx,
      entity.id,
    );
    return { ok: true, affected, version: entity.version + 1 };
  });
}
export async function savePrimary(headers: Headers, input: unknown) {
  const body = z
    .object({
      hubId: z.uuid().nullable().default(null),
      fixtureId: z.uuid().nullable().default(null),
      articleId: z.uuid().nullable(),
      articleVersion: z.number().int().positive().optional(),
      version: z.number().int().nonnegative(),
      confirmReplacement: z.boolean().default(false),
    })
    .strict()
    .refine((v) => Boolean(v.hubId) !== Boolean(v.fixtureId), {
      message: "Choose one primary placement target",
    })
    .parse(input);
  return footballMutation(headers, "placements.manage", async (tx, actor) => {
    if (body.hubId) await requireHub(tx, body.hubId);
    else {
      const [match] = await tx
        .select()
        .from(fixture)
        .where(eq(fixture.id, body.fixtureId!));
      if (!match || ["archived", "cancelled"].includes(match.status))
        throw new EditorialError(409, "fixture", "Choose an active fixture");
    }
    const where = body.hubId
      ? eq(primarySelection.hubId, body.hubId)
      : eq(primarySelection.fixtureId, body.fixtureId!);
    const [old] = await tx
      .select()
      .from(primarySelection)
      .where(where)
      .for("update");
    if (old ? old.version !== body.version : body.version !== 0)
      throw new EditorialError(
        409,
        "conflict",
        "The primary selection changed; reload before confirming a replacement",
      );
    if (
      ((old?.articleId && old.articleId !== body.articleId) ||
        (old?.pendingArticleId && old.pendingArticleId !== body.articleId)) &&
      !body.confirmReplacement
    )
      throw new EditorialError(
        409,
        "replacement",
        "Confirm replacement or removal of the existing primary selection",
      );
    let selected: string | null = old?.articleId ?? null,
      pending: string | null = null,
      pendingVersion: number | null = null;
    if (!body.articleId) selected = null;
    else {
      const [candidate] = await tx
        .select()
        .from(article)
        .where(eq(article.id, body.articleId))
        .for("update");
      assertReadArticle(actor, candidate);
      if (
        candidate.archivedAt ||
        candidate.deletedAt ||
        candidate.version !== body.articleVersion
      )
        throw new EditorialError(
          409,
          "article-version",
          "Select and review the current saved article version",
        );
      const [published] = await tx
        .select({ id: workflow.publishedId })
        .from(workflow)
        .where(
          and(
            eq(workflow.articleId, candidate.id),
            sql`${workflow.publishedId} IS NOT NULL`,
          ),
        );
      const eligible = published?.id
        ? body.hubId
          ? await tx
              .select({ id: publicationSection.publicationId })
              .from(publicationSection)
              .innerJoin(
                hubSection,
                and(
                  eq(hubSection.hubId, publicationSection.hubId),
                  eq(hubSection.key, publicationSection.sectionKey),
                ),
              )
              .where(
                and(
                  eq(publicationSection.publicationId, published.id),
                  eq(publicationSection.hubId, body.hubId),
                  eq(publicationSection.sectionKey, "about"),
                  eq(hubSection.enabled, true),
                ),
              )
          : await tx
              .select({ id: publicationFixture.publicationId })
              .from(publicationFixture)
              .where(
                and(
                  eq(publicationFixture.publicationId, published.id),
                  eq(publicationFixture.fixtureId, body.fixtureId!),
                  eq(publicationFixture.type, "pre-match-analysis"),
                ),
              )
        : [];
      if (eligible.length) selected = candidate.id;
      else {
        const working = await footballSnapshot(tx, candidate.id);
        const appropriate = body.hubId
          ? [...working.competitions, ...working.teams].some(
              (h) => h.id === body.hubId && h.sections.includes("about"),
            )
          : working.fixtures.some(
              (f) => f.id === body.fixtureId && f.type === "pre-match-analysis",
            );
        if (!appropriate)
          throw new EditorialError(
            400,
            "primary-type",
            "Choose an associated About article or pre-match analysis, as appropriate",
          );
        pending = candidate.id;
        pendingVersion = candidate.version;
      }
    }
    const id = old?.id ?? randomUUID();
    const values = {
      hubId: body.hubId,
      fixtureId: body.fixtureId,
      articleId: selected,
      pendingArticleId: pending,
      pendingVersion,
      pendingBy: pending ? actor.user.id : null,
      version: (old?.version ?? 0) + 1,
      updatedAt: new Date(),
    };
    if (old)
      await tx
        .update(primarySelection)
        .set(values)
        .where(eq(primarySelection.id, id));
    else await tx.insert(primarySelection).values({ ...values, id });
    await recordAudit(
      pending ? "football.primary_prepared" : "football.primary_selected",
      actor.user.id,
      null,
      tx,
      id,
    );
    return {
      id,
      state: pending ? "pending exact working revision" : "selected",
      version: values.version,
    };
  });
}
export async function saveFeatured(headers: Headers, input: unknown) {
  const body = z
    .object({
      hubId: z.uuid(),
      version: z.number().int().positive(),
      articleIds: z
        .array(z.uuid())
        .max(20)
        .refine((ids) => new Set(ids).size === ids.length),
      confirmReplacement: z.boolean().default(false),
    })
    .strict()
    .parse(input);
  return footballMutation(headers, "placements.manage", async (tx, actor) => {
    const entity = await requireHub(tx, body.hubId);
    versionCheck(entity, body.version);
    const old = await tx
      .select()
      .from(featured)
      .where(eq(featured.hubId, entity.id))
      .orderBy(asc(featured.position));
    if (
      old.length &&
      JSON.stringify(old.map((r) => r.articleId)) !==
        JSON.stringify(body.articleIds) &&
      !body.confirmReplacement
    )
      throw new EditorialError(
        409,
        "replacement",
        "Confirm featured placement replacements/removals",
      );
    for (const id of body.articleIds) {
      const [candidate] = await tx
        .select()
        .from(article)
        .where(eq(article.id, id));
      assertReadArticle(actor, candidate);
      if (candidate.archivedAt || candidate.deletedAt)
        throw new EditorialError(
          409,
          "article",
          "Choose an active associated article",
        );
      const working = await footballSnapshot(tx, id);
      const [published] = await tx
        .select({ id: publicationHub.publicationId })
        .from(workflow)
        .innerJoin(
          publicationHub,
          eq(publicationHub.publicationId, workflow.publishedId),
        )
        .where(
          and(eq(workflow.articleId, id), eq(publicationHub.hubId, entity.id)),
        )
        .limit(1);
      if (
        !published &&
        ![...working.competitions, ...working.teams].some(
          (h) => h.id === entity.id,
        )
      )
        throw new EditorialError(
          400,
          "association",
          "Featured content must be associated with this entity",
        );
    }
    await tx.delete(featured).where(eq(featured.hubId, entity.id));
    if (body.articleIds.length)
      await tx.insert(featured).values(
        body.articleIds.map((articleId, position) => ({
          id: randomUUID(),
          hubId: entity.id,
          articleId,
          position,
        })),
      );
    await tx
      .update(hub)
      .set({ version: entity.version + 1, updatedAt: new Date() })
      .where(eq(hub.id, entity.id));
    await recordAudit(
      "football.featured_configured",
      actor.user.id,
      null,
      tx,
      entity.id,
    );
    return { ok: true, version: entity.version + 1 };
  });
}
export async function curationDetails(
  headers: Headers,
  target: { hubId?: string; fixtureId?: string },
) {
  const actor = await footballActor(headers);
  if (!actor.permissions.has("placements.manage"))
    return { primary: null, featured: [] };
  const [primary] = await db
    .select()
    .from(primarySelection)
    .where(
      target.hubId
        ? eq(primarySelection.hubId, z.uuid().parse(target.hubId))
        : eq(primarySelection.fixtureId, z.uuid().parse(target.fixtureId)),
    );
  const features = target.hubId
    ? await db
        .select()
        .from(featured)
        .where(eq(featured.hubId, target.hubId))
        .orderBy(asc(featured.position))
        .limit(20)
    : [];
  const ids = [
    ...new Set(
      [
        primary?.articleId,
        primary?.pendingArticleId,
        ...features.map((f) => f.articleId),
      ].filter((v): v is string => Boolean(v)),
    ),
  ];
  const candidates = ids.length
    ? await db
        .select({
          id: article.id,
          title: article.title,
          version: article.version,
          createdBy: article.createdBy,
        })
        .from(article)
        .where(inArray(article.id, ids))
    : [];
  const permitted = candidates
    .filter((row) => canReadArticle(actor, row))
    .map(({ id, title, version }) => ({ id, name: title, version }));
  return {
    primary: primary
      ? { ...primary, updatedAt: primary.updatedAt.toISOString() }
      : null,
    featured: features.map((f) => ({ id: f.articleId, position: f.position })),
    articles: permitted,
  };
}
export async function saveAlias(headers: Headers, input: unknown) {
  const body = z
    .object({
      id: z.uuid().nullable(),
      version: z.number().int().nonnegative(),
      fixtureId: z.uuid(),
      namespace: z.string().max(64),
      externalId: z.string().max(128),
      state: z.enum(["active", "retired"]),
      sameMatch: z.literal(true),
      verification: z.string().trim().min(15).max(1000),
      confirmRemap: z.boolean().default(false),
    })
    .strict()
    .parse(input);
  if (
    !validAlias(
      body.namespace,
      body.externalId,
      process.env.DEPLOYMENT_ENV ?? "local",
    )
  )
    throw new EditorialError(
      400,
      "alias",
      "Use a valid external identifier and the namespace for this deployment environment",
    );
  return footballMutation(headers, "aliases.manage", async (tx, actor) => {
    const [match] = await tx
      .select()
      .from(fixture)
      .where(eq(fixture.id, body.fixtureId));
    if (!match || (match.status === "archived" && body.state !== "retired"))
      throw new EditorialError(
        409,
        "fixture",
        "Choose an available independent fixture",
      );
    const [old] = body.id
      ? await tx
          .select()
          .from(fixtureAlias)
          .where(eq(fixtureAlias.id, body.id))
          .for("update")
      : [];
    if (body.id) versionCheck(old, body.version);
    if (
      old &&
      (old.namespace !== body.namespace || old.externalId !== body.externalId)
    )
      throw new EditorialError(
        400,
        "alias-key",
        "An alias namespace/external ID is immutable; retire it and create a distinct alias instead",
      );
    if (old && old.fixtureId !== body.fixtureId && !body.confirmRemap)
      throw new EditorialError(
        409,
        "remap",
        "Explicitly confirm the same real-world match before remapping an alias",
      );
    const id = body.id ?? randomUUID();
    const values = {
      fixtureId: body.fixtureId,
      namespace: body.namespace,
      externalId: body.externalId,
      state: body.state,
      verification: body.verification,
      verifiedBy: actor.user.id,
      version: (old?.version ?? 0) + 1,
      updatedAt: new Date(),
    };
    if (old)
      await tx.update(fixtureAlias).set(values).where(eq(fixtureAlias.id, id));
    else await tx.insert(fixtureAlias).values({ ...values, id });
    await tx.insert(aliasEvent).values({
      id: randomUUID(),
      aliasId: id,
      previousFixtureId: old?.fixtureId ?? null,
      fixtureId: body.fixtureId,
      state: body.state,
      actorId: actor.user.id,
      verification: body.verification,
    });
    await recordAudit(
      old && old.fixtureId !== body.fixtureId
        ? "football.alias_remapped"
        : body.state === "retired"
          ? "football.alias_retired"
          : "football.alias_verified",
      actor.user.id,
      null,
      tx,
      id,
    );
    return { id, version: values.version };
  });
}
