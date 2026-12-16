import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db, type EditorialDb } from "./db";
import {
  collection,
  author,
  article,
  articleCollection,
  articleAuthor,
  articleRevision,
  mediaAsset,
} from "./schema";
import {
  collectionInput,
  authorInput,
  normalizedName,
  type CollectionKind,
} from "../../lib/editorial/content";
import {
  getEditorialActor,
  lockActor,
  permit,
  EditorialError,
  type EditorialActor,
} from "./policy";
import { recordAudit } from "../identity/audit";
import { reorderSeries, retainRevision } from "./articles";
import { workingChanged } from "./workflow-hooks";
import type { Permission } from "../identity/permissions";
export const collectionPermissions: Record<CollectionKind, Permission> = {
  category: "categories.manage",
  tag: "tags.manage",
  topic: "topics.manage",
  series: "series.manage",
};
const filters = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  status: z.enum(["active", "archived", "all"]).default("active"),
  sort: z.enum(["order", "name", "newest"]).default("order"),
});
const like = (value: string) => "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
export async function editorialSuggestions(headers: Headers, input: unknown) {
  const query = z
    .object({
      kind: z.enum(["tag", "topic", "author"]),
      q: z.string().trim().max(80).default(""),
    })
    .parse(input);
  await editorialLookups(headers);
  if (query.kind === "author")
    return db
      .select({ id: author.id, name: author.name })
      .from(author)
      .where(
        and(
          sql`${author.archivedAt} IS NULL`,
          sql`${author.name} ILIKE ${like(query.q)}`,
        ),
      )
      .orderBy(asc(author.name))
      .limit(20);
  return db
    .select({ id: collection.id, name: collection.name })
    .from(collection)
    .where(
      and(
        eq(collection.kind, query.kind),
        sql`${collection.archivedAt} IS NULL`,
        sql`${collection.name} ILIKE ${like(query.q)}`,
      ),
    )
    .orderBy(asc(collection.name))
    .limit(20);
}
export async function editorialLookups(headers: Headers) {
  const actor = await getEditorialActor(headers);
  if (
    ![
      "articles.create",
      "articles.edit-own",
      "articles.read-any",
      "media.upload",
      "media.manage",
      "authors.manage",
      "categories.manage",
      "tags.manage",
      "topics.manage",
      "series.manage",
    ].some((p) => actor.permissions.has(p))
  )
    permit(actor, "articles.create");
  const collections = await db
    .select({
      id: collection.id,
      kind: collection.kind,
      name: collection.name,
      slug: collection.slug,
      parentId: collection.parentId,
      archivedAt: collection.archivedAt,
    })
    .from(collection)
    .orderBy(asc(collection.position), asc(collection.name))
    .limit(1000);
  const authors = await db
    .select({
      id: author.id,
      name: author.name,
      slug: author.slug,
      imageId: author.imageId,
      archivedAt: author.archivedAt,
    })
    .from(author)
    .orderBy(asc(author.name))
    .limit(500);
  let staff: { id: string; name: string }[] = [];
  if (
    actor.permissions.has("staff.roles") &&
    actor.permissions.has("authors.manage")
  ) {
    const { user } = await import("../identity/schema");
    staff = await db
      .select({ id: user.id, name: user.name })
      .from(user)
      .where(eq(user.suspended, false))
      .orderBy(asc(user.name))
      .limit(200);
  }
  return {
    collections: collections.map((c) => ({
      ...c,
      archivedAt: c.archivedAt?.toISOString() ?? null,
    })),
    authors: authors.map((a) => ({
      ...a,
      archivedAt: a.archivedAt?.toISOString() ?? null,
    })),
    staff,
  };
}
export async function listCollections(
  headers: Headers,
  kind: CollectionKind,
  input: unknown,
) {
  const actor = await getEditorialActor(headers);
  permit(actor, collectionPermissions[kind]);
  const query = filters.parse(input);
  const where = and(
    eq(collection.kind, kind),
    query.q
      ? sql`(${collection.name} ILIKE ${like(query.q)} OR ${collection.slug} ILIKE ${like(query.q)})`
      : undefined,
    query.status === "active"
      ? sql`${collection.archivedAt} IS NULL`
      : query.status === "archived"
        ? sql`${collection.archivedAt} IS NOT NULL`
        : undefined,
  );
  const total = Number(
    (await db.select({ value: count() }).from(collection).where(where))[0]
      .value,
  );
  const rows = await db
    .select()
    .from(collection)
    .where(where)
    .orderBy(
      query.sort === "name"
        ? asc(collection.name)
        : query.sort === "newest"
          ? desc(collection.createdAt)
          : asc(collection.position),
      asc(collection.id),
    )
    .limit(20)
    .offset((query.page - 1) * 20);
  const usage =
    kind === "category"
      ? await db
          .select({ id: article.categoryId, total: count() })
          .from(article)
          .groupBy(article.categoryId)
      : await db
          .select({ id: articleCollection.collectionId, total: count() })
          .from(articleCollection)
          .where(eq(articleCollection.kind, kind))
          .groupBy(articleCollection.collectionId);
  return {
    query,
    total,
    pageSize: 20,
    rows: rows.map((r) => ({
      ...r,
      archivedAt: r.archivedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      usage: Number(usage.find((u) => u.id === r.id)?.total ?? 0),
    })),
  };
}
async function validateImage(
  tx: EditorialDb,
  actor: EditorialActor,
  id: string | null,
  previous: string | null = null,
) {
  if (!id) return;
  const [image] = await tx
    .select()
    .from(mediaAsset)
    .where(eq(mediaAsset.id, id))
    .for("update");
  if (
    !image ||
    image.state !== "ready" ||
    (image.uploadedBy !== actor.user.id &&
      !actor.permissions.has("media.read-any") &&
      id !== previous) ||
    (image.archivedAt && id !== previous)
  )
    throw new EditorialError(400, "image", "Choose an available private image");
}
export async function saveCollection(
  headers: Headers,
  id: string | null,
  input: unknown,
) {
  const initial = await getEditorialActor(headers);
  const body = collectionInput.parse(input);
  if (id) z.uuid().parse(id);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, collectionPermissions[body.kind]);
    const [existing] = id
      ? await tx
          .select()
          .from(collection)
          .where(eq(collection.id, id))
          .for("update")
      : [];
    if (id && (!existing || existing.kind !== body.kind))
      throw new EditorialError(404, "missing", "Collection unavailable");
    if (body.parentId) {
      if (!["category", "topic"].includes(body.kind))
        throw new Error("This collection has no hierarchy");
      const [parent] = await tx
        .select()
        .from(collection)
        .where(
          and(eq(collection.id, body.parentId), eq(collection.kind, body.kind)),
        );
      if (!parent || parent.archivedAt)
        throw new Error("Choose an active parent of the same kind");
      let cursor: string | null = body.parentId;
      for (let depth = 0; cursor; depth++) {
        if (depth > 100 || cursor === id)
          throw new EditorialError(
            409,
            "cycle",
            "A collection cannot contain itself or create a circular hierarchy",
          );
        const [item] = await tx
          .select({ parent: collection.parentId })
          .from(collection)
          .where(eq(collection.id, cursor));
        cursor = item?.parent ?? null;
      }
    }
    await validateImage(
      tx,
      actor,
      body.featuredImageId,
      existing?.featuredImageId,
    );
    const values = {
      ...body,
      normalizedName: normalizedName(body.name),
      updatedAt: new Date(),
    };
    const resultId = id ?? randomUUID();
    if (existing)
      await tx
        .update(collection)
        .set(values)
        .where(eq(collection.id, resultId));
    else await tx.insert(collection).values({ ...values, id: resultId });
    await recordAudit(
      `${body.kind}.${existing ? "updated" : "created"}`,
      actor.user.id,
      null,
      tx,
      resultId,
    );
    return { id: resultId };
  });
}
async function revisionUses(tx: EditorialDb, id: string) {
  const rows = await tx
    .select({ id: articleRevision.id })
    .from(articleRevision)
    .where(sql`${articleRevision.snapshot}::text LIKE ${"%" + id + "%"}`)
    .limit(1);
  return Boolean(rows.length);
}
export async function collectionAction(headers: Headers, input: unknown) {
  const body = z
    .object({
      action: z.enum([
        "archive",
        "restore",
        "delete",
        "merge",
        "reassign",
        "order",
      ]),
      kind: z.enum(["category", "tag", "topic", "series"]),
      ids: z.array(z.uuid()).min(1).max(50),
      targetId: z.uuid().optional(),
      order: z.array(z.uuid()).max(500).optional(),
    })
    .strict()
    .parse(input);
  const initial = await getEditorialActor(headers);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, collectionPermissions[body.kind]);
    const selected = await tx
      .select()
      .from(collection)
      .where(
        and(inArray(collection.id, body.ids), eq(collection.kind, body.kind)),
      )
      .for("update");
    if (selected.length !== new Set(body.ids).size)
      throw new Error("Collection selection unavailable");
    if (body.action === "order") {
      if (body.kind !== "series" || body.ids.length !== 1 || !body.order)
        throw new Error("Choose a series");
      permit(actor, "articles.read-any");
      const current = await tx
        .select()
        .from(articleCollection)
        .where(eq(articleCollection.collectionId, body.ids[0]));
      if (
        new Set(body.order).size !== body.order.length ||
        current.length !== body.order.length ||
        current.some((row) => !body.order!.includes(row.articleId))
      )
        throw new Error("Chapter order must contain every member exactly once");
      if (body.order.length)
        await reorderSeries(tx, body.ids[0], body.order, actor.user.id);
      await recordAudit(
        "series.reordered",
        actor.user.id,
        null,
        tx,
        body.ids[0],
      );
      return { ok: true };
    }
    if (body.action === "merge") {
      if (
        body.kind !== "tag" ||
        !body.targetId ||
        body.ids.includes(body.targetId)
      )
        throw new Error("Choose a different target tag");
      permit(actor, "articles.edit-any");
      const [target] = await tx
        .select()
        .from(collection)
        .where(
          and(
            eq(collection.id, body.targetId),
            eq(collection.kind, "tag"),
            sql`${collection.archivedAt} IS NULL`,
          ),
        );
      if (!target) throw new Error("Choose an active target tag");
      const memberships = await tx
        .select()
        .from(articleCollection)
        .where(inArray(articleCollection.collectionId, body.ids));
      for (const id of [...new Set(memberships.map((m) => m.articleId))]) {
        const [row] = await tx
          .select()
          .from(article)
          .where(eq(article.id, id))
          .for("update");
        await retainRevision(tx, row, actor.user.id, "before-tag-merge");
      }
      for (const member of memberships)
        await tx
          .insert(articleCollection)
          .values({
            articleId: member.articleId,
            collectionId: target.id,
            kind: "tag",
          })
          .onConflictDoNothing();
      await tx
        .delete(articleCollection)
        .where(inArray(articleCollection.collectionId, body.ids));
      await tx
        .update(collection)
        .set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(inArray(collection.id, body.ids));
      for (const id of [...new Set(memberships.map((m) => m.articleId))]) {
        const [changed] = await tx
          .update(article)
          .set({
            version: sql`${article.version}+1`,
            updatedAt: new Date(),
            updatedBy: actor.user.id,
            lastMutationId: null,
            lastMutationHash: null,
          })
          .where(eq(article.id, id))
          .returning();
        await workingChanged(tx, changed.id, actor.user.id);
        await retainRevision(tx, changed, actor.user.id, "tag-merge");
      }
      await recordAudit("tags.merged", actor.user.id, null, tx, target.id);
      return { ok: true };
    }
    if (body.action === "reassign") {
      if (
        body.kind !== "category" ||
        !body.targetId ||
        body.ids.includes(body.targetId)
      )
        throw new Error("Choose a replacement category");
      permit(actor, "articles.edit-any");
      const [target] = await tx
        .select()
        .from(collection)
        .where(
          and(
            eq(collection.id, body.targetId),
            eq(collection.kind, "category"),
            sql`${collection.archivedAt} IS NULL`,
          ),
        );
      if (!target) throw new Error("Choose an active replacement category");
      const rows = await tx
        .select()
        .from(article)
        .where(inArray(article.categoryId, body.ids))
        .limit(50)
        .for("update");
      for (const row of rows) {
        await retainRevision(
          tx,
          row,
          actor.user.id,
          "before-category-reassignment",
        );
        await workingChanged(tx, row.id, actor.user.id);
        await tx
          .update(article)
          .set({
            categoryId: target.id,
            version: row.version + 1,
            updatedAt: new Date(),
            updatedBy: actor.user.id,
            lastMutationId: null,
            lastMutationHash: null,
          })
          .where(eq(article.id, row.id));
        const [updated] = await tx
          .select()
          .from(article)
          .where(eq(article.id, row.id));
        await retainRevision(
          tx,
          updated,
          actor.user.id,
          "category-reassignment",
        );
        await recordAudit(
          "article.category_reassigned",
          actor.user.id,
          null,
          tx,
          row.id,
        );
      }
      return {
        ok: true,
        changed: rows.length,
        message:
          "Reassigned up to 50 drafts. Repeat if usage remains; retained revisions keep the old category available.",
      };
    }
    for (const item of selected) {
      if (body.action === "delete") {
        const [used] =
          body.kind === "category"
            ? await tx
                .select({ id: article.id })
                .from(article)
                .where(eq(article.categoryId, item.id))
                .limit(1)
            : await tx
                .select({ id: articleCollection.articleId })
                .from(articleCollection)
                .where(eq(articleCollection.collectionId, item.id))
                .limit(1);
        const children = await tx
          .select({ id: collection.id })
          .from(collection)
          .where(eq(collection.parentId, item.id))
          .limit(1);
        if (used || children.length || (await revisionUses(tx, item.id)))
          throw new EditorialError(
            409,
            "retention",
            "This collection is referenced by content, hierarchy or retained revisions. Reassign current content and archive it instead.",
          );
        await tx.delete(collection).where(eq(collection.id, item.id));
      } else
        await tx
          .update(collection)
          .set({
            archivedAt: body.action === "archive" ? new Date() : null,
            updatedAt: new Date(),
          })
          .where(eq(collection.id, item.id));
      await recordAudit(
        `${body.kind}.${body.action}`,
        actor.user.id,
        null,
        tx,
        item.id,
      );
    }
    return { ok: true };
  });
}
export async function seriesMembers(headers: Headers, id: string) {
  z.uuid().parse(id);
  const actor = await getEditorialActor(headers);
  permit(actor, "series.manage");
  const rows = await db
    .select({
      id: article.id,
      title: article.title,
      position: articleCollection.position,
      archivedAt: article.archivedAt,
      createdBy: article.createdBy,
    })
    .from(articleCollection)
    .innerJoin(article, eq(article.id, articleCollection.articleId))
    .where(
      and(
        eq(articleCollection.collectionId, id),
        eq(articleCollection.kind, "series"),
        actor.permissions.has("articles.read-any")
          ? undefined
          : eq(article.createdBy, actor.user.id),
      ),
    )
    .orderBy(asc(articleCollection.position))
    .limit(500);
  return rows.map((r, i) => ({
    id: r.id,
    title: r.title,
    position: r.position,
    previousId: rows[i - 1]?.id ?? null,
    nextId: rows[i + 1]?.id ?? null,
  }));
}
export async function listAuthors(headers: Headers, input: unknown) {
  const actor = await getEditorialActor(headers);
  permit(actor, "authors.manage");
  const query = filters.parse(input);
  const where = and(
    query.q ? sql`${author.name} ILIKE ${like(query.q)}` : undefined,
    query.status === "active"
      ? sql`${author.archivedAt} IS NULL`
      : query.status === "archived"
        ? sql`${author.archivedAt} IS NOT NULL`
        : undefined,
  );
  const total = Number(
    (await db.select({ value: count() }).from(author).where(where))[0].value,
  );
  const rows = await db
    .select()
    .from(author)
    .where(where)
    .orderBy(asc(author.name))
    .limit(20)
    .offset((query.page - 1) * 20);
  const counts = await db
    .select({ id: articleAuthor.authorId, total: count() })
    .from(articleAuthor)
    .groupBy(articleAuthor.authorId);
  return {
    query,
    total,
    pageSize: 20,
    rows: rows.map((row) => ({
      ...row,
      staffUserId: actor.permissions.has("staff.roles")
        ? row.staffUserId
        : null,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      usage: Number(counts.find((c) => c.id === row.id)?.total ?? 0),
    })),
  };
}
export async function saveAuthor(
  headers: Headers,
  id: string | null,
  input: unknown,
) {
  const initial = await getEditorialActor(headers);
  const body = authorInput.parse(input);
  if (id) z.uuid().parse(id);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "authors.manage");
    const [existing] = id
      ? await tx.select().from(author).where(eq(author.id, id)).for("update")
      : [];
    if (id && !existing) throw new Error("Author unavailable");
    if (!actor.permissions.has("staff.roles")) {
      if (body.staffUserId !== null) permit(actor, "staff.roles");
      body.staffUserId = existing?.staffUserId ?? null;
    }
    await validateImage(tx, actor, body.imageId, existing?.imageId);
    const resultId = id ?? randomUUID();
    if (existing)
      await tx
        .update(author)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(author.id, resultId));
    else await tx.insert(author).values({ ...body, id: resultId });
    await recordAudit(
      `author.${existing ? "updated" : "created"}`,
      actor.user.id,
      null,
      tx,
      resultId,
    );
    return { id: resultId };
  });
}
export async function authorAction(headers: Headers, input: unknown) {
  const body = z
    .object({ id: z.uuid(), action: z.enum(["archive", "restore", "delete"]) })
    .strict()
    .parse(input);
  const initial = await getEditorialActor(headers);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "authors.manage");
    const [item] = await tx.select().from(author).where(eq(author.id, body.id));
    if (!item) throw new Error("Author unavailable");
    if (body.action === "delete") {
      const used = await tx
        .select()
        .from(articleAuthor)
        .where(eq(articleAuthor.authorId, body.id))
        .limit(1);
      if (used.length || (await revisionUses(tx, body.id)))
        throw new EditorialError(
          409,
          "retention",
          "This profile is retained for article attribution. Archive it instead.",
        );
      await tx.delete(author).where(eq(author.id, body.id));
    } else
      await tx
        .update(author)
        .set({
          archivedAt: body.action === "archive" ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(author.id, body.id));
    await recordAudit(
      `author.${body.action}`,
      actor.user.id,
      null,
      tx,
      body.id,
    );
    return { ok: true };
  });
}
