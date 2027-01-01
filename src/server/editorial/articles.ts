import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db, type EditorialDb } from "./db";
import {
  article,
  articleAuthor,
  articleCollection,
  articleSource,
  articleRevision,
  slugHistory,
  mediaUsage,
  mediaAsset,
  collection,
  author,
} from "./schema";
import {
  articleInput,
  type ArticleInput,
  slugify,
  documentFacts,
} from "../../lib/editorial/content";
import { renderDocument } from "./render";
import {
  getEditorialActor,
  lockActor,
  permit,
  canEditArticle,
  assertReadArticle,
  EditorialError,
  type EditorialActor,
} from "./policy";
import { recordAudit } from "../identity/audit";
import { identityConfig } from "../../lib/identity-config";
import {
  initializeWorkflow,
  workingChanged,
  archiveWorkflow,
} from "./workflow-hooks";
import { workflow } from "./workflow-schema";
import {
  footballSnapshot,
  syncFootball,
  retainFootball,
} from "../football/associations";

const ids = z
  .array(z.uuid())
  .min(1)
  .max(50)
  .refine((v) => new Set(v).size === v.length);
export async function articleSnapshot(
  database: EditorialDb,
  row: typeof article.$inferSelect,
): Promise<ArticleInput> {
  const memberships = await database
    .select()
    .from(articleCollection)
    .where(eq(articleCollection.articleId, row.id));
  const bylines = await database
    .select()
    .from(articleAuthor)
    .where(eq(articleAuthor.articleId, row.id))
    .orderBy(asc(articleAuthor.position));
  const sources = await database
    .select()
    .from(articleSource)
    .where(eq(articleSource.articleId, row.id))
    .orderBy(asc(articleSource.position));
  return {
    football: await footballSnapshot(database, row.id),
    title: row.title,
    subtitle: row.subtitle,
    excerpt: row.excerpt,
    slug: row.slug,
    contentType: row.contentType,
    categoryId: row.categoryId,
    schemaVersion: 1,
    body: row.body,
    tagIds: memberships
      .filter((m) => m.kind === "tag")
      .map((m) => m.collectionId),
    topicIds: memberships
      .filter((m) => m.kind === "topic")
      .map((m) => m.collectionId),
    series: memberships
      .filter((m) => m.kind === "series")
      .map((m) => ({ id: m.collectionId, position: m.position! })),
    authors: bylines.map((a) => ({
      id: a.authorId,
      contribution: a.contribution,
    })),
    sources: sources.map((s) => ({
      label: s.label,
      url: s.url,
      accessedOn: s.accessedOn,
    })),
    featuredImageId: row.featuredImageId,
    featuredAlt: row.featuredAlt,
    socialImageId: row.socialImageId,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    socialTitle: row.socialTitle,
    socialDescription: row.socialDescription,
    canonicalOverride: row.canonicalOverride,
    canonicalReason: row.canonicalReason,
    intendedIndexing: row.intendedIndexing,
  };
}
export const articleFilters = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  category: z.union([z.uuid(), z.literal("")]).default(""),
  author: z.union([z.uuid(), z.literal("")]).default(""),
  tag: z.union([z.uuid(), z.literal("")]).default(""),
  status: z
    .enum([
      "draft",
      "submitted",
      "reviewing",
      "changes-requested",
      "approved",
      "scheduled",
      "published",
      "unpublished",
      "archived",
      "trash",
      "all",
    ])
    .default("draft"),
  availability: z
    .enum(["all", "published", "unpublished", "never-published"])
    .default("all"),
  staff: z.union([z.uuid(), z.literal("")]).default(""),
  deadlineFrom: z.union([z.iso.date(), z.literal("")]).default(""),
  deadlineTo: z.union([z.iso.date(), z.literal("")]).default(""),
  sort: z.enum(["updated", "oldest", "title", "created"]).default("updated"),
  from: z.union([z.iso.date(), z.literal("")]).default(""),
  to: z.union([z.iso.date(), z.literal("")]).default(""),
});
export async function listArticles(headers: Headers, input: unknown) {
  const actor = await getEditorialActor(headers);
  const query = articleFilters.parse(input);
  if (
    !["articles.create", "articles.edit-own", "articles.read-any"].some((p) =>
      actor.permissions.has(p),
    )
  )
    permit(actor, "articles.create");
  if (query.status === "trash") permit(actor, "articles.delete");
  const match = and(
    actor.permissions.has("articles.read-any")
      ? undefined
      : sql`(${article.createdBy}=${actor.user.id} OR ${article.id} IN (SELECT article_id FROM editorial_task WHERE status IN ('open','in-progress') AND (writer_id=${actor.user.id} OR reviewer_id=${actor.user.id} OR collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`,
    actor.permissions.has("articles.delete")
      ? undefined
      : sql`${article.deletedAt} IS NULL`,
    query.q
      ? sql`(to_tsvector('simple',${article.title} || ' ' || ${article.plainText}) @@ plainto_tsquery('simple',${query.q}) OR ${article.title} ILIKE ${"%" + query.q.replace(/[\\%_]/g, "\\$&") + "%"})`
      : undefined,
    query.category ? eq(article.categoryId, query.category) : undefined,
    query.author
      ? sql`EXISTS(SELECT 1 FROM ${articleAuthor} WHERE ${articleAuthor.articleId}=${article.id} AND ${articleAuthor.authorId}=${query.author})`
      : undefined,
    query.tag
      ? sql`EXISTS(SELECT 1 FROM ${articleCollection} WHERE ${articleCollection.articleId}=${article.id} AND ${articleCollection.collectionId}=${query.tag})`
      : undefined,
    query.status === "trash"
      ? sql`${article.deletedAt} IS NOT NULL`
      : query.status === "archived"
        ? and(
            sql`${article.deletedAt} IS NULL`,
            sql`${article.archivedAt} IS NOT NULL`,
          )
        : query.status !== "all"
          ? and(
              sql`${article.deletedAt} IS NULL`,
              sql`${article.archivedAt} IS NULL`,
              sql`COALESCE((SELECT w.state FROM editorial_workflow w WHERE w.article_id=${article.id}),'draft')=${query.status}`,
            )
          : undefined,
    query.availability === "published"
      ? sql`EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.article_id=${article.id} AND w.published_id IS NOT NULL)`
      : query.availability === "unpublished"
        ? sql`EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.article_id=${article.id} AND w.published_id IS NULL AND w.first_published_at IS NOT NULL)`
        : query.availability === "never-published"
          ? sql`NOT EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.article_id=${article.id} AND w.first_published_at IS NOT NULL)`
          : undefined,
    query.staff
      ? sql`EXISTS(SELECT 1 FROM editorial_task t WHERE t.article_id=${article.id} AND (t.writer_id=${query.staff} OR t.reviewer_id=${query.staff} OR t.collaborators @> ${JSON.stringify([query.staff])}::jsonb))`
      : undefined,
    query.deadlineFrom
      ? sql`EXISTS(SELECT 1 FROM editorial_task t WHERE t.article_id=${article.id} AND t.deadline>=${query.deadlineFrom}::date)`
      : undefined,
    query.deadlineTo
      ? sql`EXISTS(SELECT 1 FROM editorial_task t WHERE t.article_id=${article.id} AND t.deadline<${query.deadlineTo}::date+interval '1 day')`
      : undefined,
    query.from
      ? sql`${article.updatedAt} >= ${query.from + "T00:00:00.000Z"}::timestamptz`
      : undefined,
    query.to
      ? sql`${article.updatedAt} < ${query.to + "T00:00:00.000Z"}::timestamptz + INTERVAL '1 day'`
      : undefined,
  );
  const total = Number(
    (await db.select({ value: count() }).from(article).where(match))[0].value,
  );
  const rows = await db
    .select({
      id: article.id,
      title: article.title,
      slug: article.slug,
      categoryId: article.categoryId,
      categoryName: collection.name,
      createdBy: article.createdBy,
      version: article.version,
      archivedAt: article.archivedAt,
      deletedAt: article.deletedAt,
      updatedAt: article.updatedAt,
      wordCount: article.wordCount,
      workflowState: sql<string>`COALESCE((SELECT w.state FROM editorial_workflow w WHERE w.article_id=${article.id}),'draft')`,
      workflowVersion: sql<number>`COALESCE((SELECT w.version FROM editorial_workflow w WHERE w.article_id=${article.id}),0)`,
      publicAvailability: sql<string>`CASE WHEN EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.article_id=${article.id} AND w.published_id IS NOT NULL) THEN 'published' WHEN EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.article_id=${article.id} AND w.first_published_at IS NOT NULL) THEN 'unpublished' ELSE 'never-published' END`,
      publicationDate: sql<
        string | null
      >`(SELECT w.first_published_at::text FROM editorial_workflow w WHERE w.article_id=${article.id})`,
      deadline: sql<
        string | null
      >`(SELECT t.deadline::text FROM editorial_task t WHERE t.article_id=${article.id})`,
      assignedWriter: sql<
        string | null
      >`(SELECT u.name FROM editorial_task t JOIN staff_user u ON u.id=t.writer_id WHERE t.article_id=${article.id})`,
    })
    .from(article)
    .innerJoin(collection, eq(collection.id, article.categoryId))
    .where(match)
    .orderBy(
      query.sort === "title"
        ? asc(article.title)
        : query.sort === "oldest"
          ? asc(article.updatedAt)
          : query.sort === "created"
            ? desc(article.createdAt)
            : desc(article.updatedAt),
      asc(article.id),
    )
    .limit(20)
    .offset((query.page - 1) * 20);
  const bylines = rows.length
    ? await db
        .select({ articleId: articleAuthor.articleId, name: author.name })
        .from(articleAuthor)
        .innerJoin(author, eq(author.id, articleAuthor.authorId))
        .where(
          inArray(
            articleAuthor.articleId,
            rows.map((r) => r.id),
          ),
        )
        .orderBy(asc(articleAuthor.position))
    : [];
  return {
    query,
    total,
    pageSize: 20,
    rows: rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
      archivedAt: row.archivedAt?.toISOString() ?? null,
      deletedAt: row.deletedAt?.toISOString() ?? null,
      authors: bylines.filter((b) => b.articleId === row.id).map((b) => b.name),
      canEdit: canEditArticle(actor, row),
    })),
  };
}
export async function readArticle(
  headers: Headers,
  id: string,
  revisionId?: string,
) {
  z.uuid().parse(id);
  const actor = await getEditorialActor(headers);
  const [row] = await db.select().from(article).where(eq(article.id, id));
  assertReadArticle(actor, row);
  if (row.deletedAt && !actor.permissions.has("articles.delete"))
    permit(actor, "articles.delete");
  let snapshot = await articleSnapshot(db, row);
  if (revisionId) {
    permit(actor, "revisions.read");
    z.uuid().parse(revisionId);
    const [revision] = await db
      .select()
      .from(articleRevision)
      .where(
        and(
          eq(articleRevision.id, revisionId),
          eq(articleRevision.articleId, id),
        ),
      );
    if (!revision)
      throw new EditorialError(404, "missing", "Revision unavailable");
    snapshot = revision.snapshot;
  }
  const rendered = renderDocument(snapshot.body);
  const mediaIds = [
    ...new Set(
      [
        ...rendered.mediaIds,
        snapshot.featuredImageId,
        snapshot.socialImageId,
      ].filter((v): v is string => Boolean(v)),
    ),
  ];
  const images = mediaIds.length
    ? await db
        .select({
          id: mediaAsset.id,
          alt: mediaAsset.alt,
          caption: mediaAsset.caption,
          credit: mediaAsset.credit,
          width: mediaAsset.width,
          height: mediaAsset.height,
          state: mediaAsset.state,
        })
        .from(mediaAsset)
        .where(inArray(mediaAsset.id, mediaIds))
    : [];
  const authors = snapshot.authors.length
    ? await db
        .select({
          id: author.id,
          name: author.name,
          slug: author.slug,
          biography: author.biography,
          expertise: author.expertise,
          credentials: author.credentials,
          links: author.links,
          imageId: author.imageId,
        })
        .from(author)
        .where(
          inArray(
            author.id,
            snapshot.authors.map((a) => a.id),
          ),
        )
    : [];
  const revisions = actor.permissions.has("revisions.read")
    ? await db
        .select({
          id: articleRevision.id,
          version: articleRevision.version,
          authorId: articleRevision.authorId,
          reason: articleRevision.reason,
          createdAt: articleRevision.createdAt,
        })
        .from(articleRevision)
        .where(eq(articleRevision.articleId, id))
        .orderBy(desc(articleRevision.version))
        .limit(100)
    : [];
  // Revision bylines expose display names only, never staff emails or auth state.
  const { user } = await import("../identity/schema");
  const revisionAuthors = revisions.length
    ? await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, [...new Set(revisions.map((r) => r.authorId))]))
    : [];
  return {
    selectedRevisionId: revisionId ?? null,
    id: row.id,
    version: row.version,
    createdBy: row.createdBy,
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    snapshot,
    rendered: {
      html: rendered.html,
      headings: rendered.headings,
      wordCount: rendered.wordCount,
      readingMinutes: rendered.readingMinutes,
    },
    images,
    authors,
    revisions: revisions.map((r) => ({
      id: r.id,
      version: r.version,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
      author: revisionAuthors.find((a) => a.id === r.authorId)?.name ?? "Staff",
    })),
    canEdit: canEditArticle(actor, row),
    canSeo: actor.permissions.has("seo.edit"),
    canRestore:
      actor.permissions.has("revisions.restore") && canEditArticle(actor, row),
    canonicalUrl: identityConfig().origin + "/articles/" + snapshot.slug,
  };
}
export async function retainRevision(
  tx: EditorialDb,
  row: typeof article.$inferSelect,
  actorId: string,
  reason: string,
) {
  const [retained] = await tx
    .select({ id: articleRevision.id })
    .from(articleRevision)
    .where(
      and(
        eq(articleRevision.articleId, row.id),
        eq(articleRevision.version, row.version),
      ),
    )
    .limit(1);
  if (retained) return;
  const revisionId = randomUUID();
  const snapshot = await articleSnapshot(tx, row);
  await tx.insert(articleRevision).values({
    id: revisionId,
    articleId: row.id,
    version: row.version,
    authorId: actorId,
    reason,
    snapshot,
  });
  await retainFootball(tx, revisionId, snapshot.football);
  const mediaIds = [
    ...new Set(
      [
        ...documentFacts(snapshot.body).mediaIds,
        snapshot.featuredImageId,
        snapshot.socialImageId,
      ].filter((v): v is string => Boolean(v)),
    ),
  ];
  if (mediaIds.length)
    await tx.insert(mediaUsage).values(
      mediaIds.map((mediaId) => ({
        id: randomUUID(),
        mediaId,
        revisionId,
        kind: "revision",
      })),
    );
  const old = await tx
    .select({ id: articleRevision.id })
    .from(articleRevision)
    .where(
      and(
        eq(articleRevision.articleId, row.id),
        sql`NOT EXISTS(SELECT 1 FROM editorial_approval a WHERE a.revision_id=${articleRevision.id}) AND NOT EXISTS(SELECT 1 FROM editorial_workflow_event e WHERE e.revision_id=${articleRevision.id}) AND NOT EXISTS(SELECT 1 FROM editorial_workflow w WHERE w.review_revision_id=${articleRevision.id})`,
      ),
    )
    .orderBy(desc(articleRevision.version))
    .offset(100);
  if (old.length)
    await tx.delete(articleRevision).where(
      inArray(
        articleRevision.id,
        old.map((r) => r.id),
      ),
    );
}
export async function reorderSeries(
  tx: EditorialDb,
  seriesId: string,
  ordered: string[],
  actorId: string,
  skipArticleId?: string,
) {
  z.array(z.uuid()).min(1).max(500).parse(ordered);
  if (new Set(ordered).size !== ordered.length)
    throw new Error("Duplicate chapter");
  const previous = await tx
    .select()
    .from(articleCollection)
    .where(
      and(
        eq(articleCollection.collectionId, seriesId),
        eq(articleCollection.kind, "series"),
      ),
    );
  for (const [i, id] of ordered.entries())
    if (
      id !== skipArticleId &&
      previous.find((p) => p.articleId === id)?.position !== i + 1
    ) {
      const [row] = await tx
        .select()
        .from(article)
        .where(eq(article.id, id))
        .for("update");
      await retainRevision(tx, row, actorId, "before-series-order");
    }
  await tx
    .update(articleCollection)
    .set({ position: sql`${articleCollection.position}+10000` })
    .where(
      and(
        eq(articleCollection.collectionId, seriesId),
        eq(articleCollection.kind, "series"),
      ),
    );
  for (const [i, id] of ordered.entries())
    await tx
      .update(articleCollection)
      .set({ position: i + 1 })
      .where(
        and(
          eq(articleCollection.collectionId, seriesId),
          eq(articleCollection.articleId, id),
        ),
      );
  for (const [i, id] of ordered.entries())
    if (
      id !== skipArticleId &&
      previous.find((p) => p.articleId === id)?.position !== i + 1
    ) {
      const [row] = await tx
        .update(article)
        .set({
          version: sql`${article.version}+1`,
          updatedAt: new Date(),
          updatedBy: actorId,
          lastMutationId: null,
          lastMutationHash: null,
        })
        .where(eq(article.id, id))
        .returning();
      await workingChanged(tx, row.id, actorId);
      await retainRevision(tx, row, actorId, "series-order");
    }
}
async function syncAssociations(
  tx: EditorialDb,
  id: string,
  input: ArticleInput,
  actor: EditorialActor,
  previous?: ArticleInput,
  historical = false,
) {
  const selected = [
    { id: input.categoryId, kind: "category" },
    ...input.tagIds.map((id) => ({ id, kind: "tag" })),
    ...input.topicIds.map((id) => ({ id, kind: "topic" })),
    ...input.series.map((s) => ({ id: s.id, kind: "series" })),
  ];
  const previousSelections = previous
    ? [
        previous.categoryId,
        ...previous.tagIds,
        ...previous.topicIds,
        ...previous.series.map((s) => s.id),
      ]
    : [];
  for (const item of selected) {
    const [target] = await tx
      .select()
      .from(collection)
      .where(and(eq(collection.id, item.id), eq(collection.kind, item.kind)));
    if (!target) throw new Error("Collection unavailable");
    if (
      target.archivedAt &&
      !historical &&
      !previousSelections.includes(item.id)
    )
      throw new Error("Choose an active collection");
  }
  const seriesChanged =
    JSON.stringify(input.series) !== JSON.stringify(previous?.series ?? []);
  if (seriesChanged) {
    permit(actor, "series.manage");
    permit(actor, "articles.read-any");
  }
  await tx
    .delete(articleCollection)
    .where(
      and(
        eq(articleCollection.articleId, id),
        sql`${articleCollection.kind}<>'series'`,
      ),
    );
  const links = [
    ...input.tagIds.map((collectionId) => ({
      articleId: id,
      collectionId,
      kind: "tag",
    })),
    ...input.topicIds.map((collectionId) => ({
      articleId: id,
      collectionId,
      kind: "topic",
    })),
  ];
  if (links.length) await tx.insert(articleCollection).values(links);
  if (seriesChanged) {
    const old = await tx
      .select()
      .from(articleCollection)
      .where(
        and(
          eq(articleCollection.articleId, id),
          eq(articleCollection.kind, "series"),
        ),
      );
    await tx
      .delete(articleCollection)
      .where(
        and(
          eq(articleCollection.articleId, id),
          eq(articleCollection.kind, "series"),
        ),
      );
    for (const oldSeries of old) {
      const rows = await tx
        .select()
        .from(articleCollection)
        .where(eq(articleCollection.collectionId, oldSeries.collectionId))
        .orderBy(asc(articleCollection.position));
      if (rows.length)
        await reorderSeries(
          tx,
          oldSeries.collectionId,
          rows.map((r) => r.articleId),
          actor.user.id,
          id,
        );
    }
    for (const member of input.series) {
      const rows = await tx
        .select()
        .from(articleCollection)
        .where(eq(articleCollection.collectionId, member.id))
        .orderBy(asc(articleCollection.position))
        .limit(500);
      if (rows.length >= 500) throw new Error("Series chapter limit reached");
      const order = rows.map((r) => r.articleId);
      order.splice(Math.min(member.position - 1, order.length), 0, id);
      await tx.insert(articleCollection).values({
        articleId: id,
        collectionId: member.id,
        kind: "series",
        position: 20000,
      });
      await reorderSeries(tx, member.id, order, actor.user.id, id);
    }
  }
  await tx.delete(articleAuthor).where(eq(articleAuthor.articleId, id));
  for (const [position, byline] of input.authors.entries()) {
    const [person] = await tx
      .select()
      .from(author)
      .where(eq(author.id, byline.id));
    if (!person) throw new Error("Author unavailable");
    if (
      person.archivedAt &&
      !historical &&
      !previous?.authors.some((a) => a.id === byline.id)
    )
      throw new Error("Choose active authors");
    await tx.insert(articleAuthor).values({
      articleId: id,
      authorId: byline.id,
      contribution: byline.contribution,
      position,
    });
  }
  await tx.delete(articleSource).where(eq(articleSource.articleId, id));
  if (input.sources.length)
    await tx.insert(articleSource).values(
      input.sources.map((source, position) => ({
        ...source,
        id: randomUUID(),
        articleId: id,
        position,
      })),
    );
}
async function checkMedia(
  tx: EditorialDb,
  actor: EditorialActor,
  mediaIds: string[],
  previousIds: string[] = [],
) {
  for (const id of mediaIds) {
    const [asset] = await tx
      .select()
      .from(mediaAsset)
      .where(eq(mediaAsset.id, id))
      .for("update");
    if (
      !asset ||
      asset.state !== "ready" ||
      (asset.uploadedBy !== actor.user.id &&
        !actor.permissions.has("media.read-any") &&
        !previousIds.includes(id))
    )
      throw new Error("Image unavailable");
    if (asset.archivedAt && !previousIds.includes(id))
      throw new Error("Choose an active image");
  }
}
const seoKeys = [
  "seoTitle",
  "seoDescription",
  "socialTitle",
  "socialDescription",
  "socialImageId",
  "canonicalOverride",
  "canonicalReason",
  "intendedIndexing",
] as const;
export async function saveArticle(
  headers: Headers,
  id: string | null,
  input: unknown,
  expectedVersion: number | null,
  reason: "manual" | "autosave" | "restore" = "manual",
  mutationId: string = randomUUID(),
  provenMediaIds: string[] = [],
) {
  const initial = await getEditorialActor(headers);
  const parsed = articleInput.parse(input);
  const rendered = renderDocument(parsed.body);
  parsed.body = rendered.body;
  if (id) z.uuid().parse(id);
  z.uuid().parse(mutationId);
  const mutationHash = createHash("sha256")
    .update(JSON.stringify(parsed))
    .digest("hex");
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    const [existing] = id
      ? await tx.select().from(article).where(eq(article.id, id)).for("update")
      : await tx
          .select()
          .from(article)
          .where(
            and(
              eq(article.lastMutationId, mutationId),
              eq(article.createdBy, actor.user.id),
            ),
          )
          .for("update");
    if (existing?.lastMutationId === mutationId) {
      if (existing.lastMutationHash !== mutationHash)
        throw new EditorialError(
          409,
          "mutation",
          "This save identifier was already used with different content",
        );
      assertReadArticle(actor, existing);
      return {
        id: existing.id,
        version: existing.version,
        updatedAt: existing.updatedAt.toISOString(),
        slug: existing.slug,
      };
    }
    if (id && !existing)
      throw new EditorialError(404, "missing", "Draft unavailable");
    if (!existing) permit(actor, "articles.create");
    if (existing) {
      assertReadArticle(actor, existing);
      if (existing.archivedAt || existing.deletedAt)
        throw new EditorialError(
          409,
          "archived",
          "Restore the archived draft before editing",
        );
      if (existing.version !== expectedVersion)
        throw new EditorialError(
          409,
          "conflict",
          "A newer version exists. Reload or compare before saving; your changes were not overwritten.",
        );
    }
    const previous = existing
      ? articleInput.parse(await articleSnapshot(tx, existing))
      : undefined;
    if (parsed.canonicalOverride && (parsed.canonicalOverride !== previous?.canonicalOverride ||
      parsed.canonicalReason !== previous?.canonicalReason))
      throw new EditorialError(400, "canonical", "The published canonical is derived from the article slug.");
    // Older clients do not express an intent to remove football relationships.
    if (
      previous &&
      input &&
      typeof input === "object" &&
      !("football" in input)
    )
      parsed.football = previous.football;
    const coreChanged =
      !previous ||
      JSON.stringify({
        ...parsed,
        ...Object.fromEntries(seoKeys.map((k) => [k, null])),
      }) !==
        JSON.stringify({
          ...previous,
          ...Object.fromEntries(seoKeys.map((k) => [k, null])),
        });
    if (existing && coreChanged && !canEditArticle(actor, existing))
      permit(actor, "articles.edit-any");
    if (
      previous &&
      seoKeys.some(
        (k) => JSON.stringify(parsed[k]) !== JSON.stringify(previous[k]),
      )
    )
      permit(actor, "seo.edit");
    if (
      !previous &&
      (seoKeys
        .filter((k) => k !== "intendedIndexing")
        .some((k) => parsed[k] !== "" && parsed[k] !== null) ||
        !parsed.intendedIndexing)
    )
      permit(actor, "seo.edit");
    const articleId = existing?.id ?? randomUUID();
    const [usedSlug] = await tx
      .select()
      .from(slugHistory)
      .where(eq(slugHistory.slug, parsed.slug));
    if (usedSlug && usedSlug.articleId !== articleId)
      throw new EditorialError(
        409,
        "slug",
        "This slug is reserved by another article or its history",
      );
    const mediaIds = [
      ...new Set(
        [
          ...rendered.mediaIds,
          parsed.featuredImageId,
          parsed.socialImageId,
        ].filter((v): v is string => Boolean(v)),
      ),
    ];
    const previousIds = [
      ...(previous
        ? [
            ...documentFacts(previous.body).mediaIds,
            previous.featuredImageId,
            previous.socialImageId,
          ].filter((v): v is string => Boolean(v))
        : []),
      ...provenMediaIds,
    ];
    await checkMedia(tx, actor, mediaIds, previousIds);
    if (existing && reason !== "autosave")
      await retainRevision(tx, existing, actor.user.id, "before-" + reason);
    for (const linked of rendered.articleLinks) {
      const [target] = await tx
        .select()
        .from(article)
        .where(eq(article.id, linked));
      assertReadArticle(actor, target);
    }
    const version = (existing?.version ?? 0) + 1;
    const { tagIds, topicIds, series, authors, sources, football, ...columns } =
      parsed;
    void tagIds;
    void topicIds;
    void series;
    void authors;
    void sources;
    void football;
    const values = {
      ...columns,
      updatedBy: actor.user.id,
      body: rendered.body,
      plainText: rendered.plainText,
      wordCount: rendered.wordCount,
      readingMinutes: rendered.readingMinutes,
      headings: rendered.headings,
      version,
      updatedAt: new Date(),
      lastMutationId: mutationId,
      lastMutationHash: mutationHash,
    };
    if (existing)
      await tx.update(article).set(values).where(eq(article.id, articleId));
    else
      await tx
        .insert(article)
        .values({ ...values, id: articleId, createdBy: actor.user.id });
    const [claimedSlug] = await tx
      .insert(slugHistory)
      .values({ slug: parsed.slug, articleId })
      .onConflictDoNothing()
      .returning({ slug: slugHistory.slug });
    if (!claimedSlug && !usedSlug) {
      // Another transaction claimed the slug after the initial read.
      const [claim] = await tx.select({ articleId: slugHistory.articleId })
        .from(slugHistory).where(eq(slugHistory.slug, parsed.slug));
      if (claim?.articleId !== articleId)
        throw new EditorialError(
          409, "slug", "This slug is reserved by another article or its history",
        );
    }
    await syncAssociations(
      tx,
      articleId,
      parsed,
      actor,
      previous,
      reason === "restore",
    );
    await syncFootball(
      tx,
      articleId,
      parsed.football,
      actor,
      previous?.football,
      reason === "restore",
    );
    await tx.delete(mediaUsage).where(eq(mediaUsage.articleId, articleId));
    if (mediaIds.length)
      await tx.insert(mediaUsage).values(
        mediaIds.map((mediaId) => ({
          id: randomUUID(),
          mediaId,
          articleId,
          kind: "draft",
        })),
      );
    const [latest] = await tx
      .select()
      .from(articleRevision)
      .where(eq(articleRevision.articleId, articleId))
      .orderBy(desc(articleRevision.version))
      .limit(1);
    const changed =
      !previous ||
      createHash("sha256").update(JSON.stringify(previous)).digest("hex") !==
        createHash("sha256").update(JSON.stringify(parsed)).digest("hex");
    await initializeWorkflow(tx, articleId);
    if (existing && changed) await workingChanged(tx, articleId, actor.user.id);
    if (
      !existing ||
      reason === "restore" ||
      (changed &&
        (reason !== "autosave" ||
          !latest ||
          Date.now() - latest.createdAt.getTime() >= 300000))
    ) {
      const [stored] = await tx
        .select()
        .from(article)
        .where(eq(article.id, articleId));
      await retainRevision(tx, stored, actor.user.id, reason);
    }
    if (reason !== "autosave" || !existing)
      await recordAudit(
        !existing
          ? "article.created"
          : reason === "restore"
            ? "article.revision_restored"
            : "article.saved",
        actor.user.id,
        null,
        tx,
        articleId,
      );
    return {
      id: articleId,
      version,
      updatedAt: values.updatedAt.toISOString(),
      slug: parsed.slug,
    };
  });
}
export async function articleAction(headers: Headers, input: unknown) {
  const body = z
    .object({
      action: z.enum([
        "archive",
        "restore",
        "delete",
        "duplicate",
        "restore-revision",
      ]),
      ids,
      versions: z.record(z.string(), z.number().int().positive()).default({}),
      revisionId: z.uuid().optional(),
    })
    .strict()
    .parse(input);
  const initial = await getEditorialActor(headers);
  if (body.action === "duplicate") {
    if (body.ids.length !== 1) throw new Error("Duplicate one draft at a time");
    const original = await readArticle(headers, body.ids[0]);
    return saveArticle(
      headers,
      null,
      {
        ...original.snapshot,
        title: (original.snapshot.title + " — copy").slice(0, 240),
        slug: slugify(
          original.snapshot.slug + "-copy-" + randomUUID().slice(0, 8),
        ),
        series: [],
        canonicalOverride: "",
        canonicalReason: "",
      },
      null,
      "manual",
      randomUUID(),
      [
        ...documentFacts(original.snapshot.body).mediaIds,
        original.snapshot.featuredImageId,
        original.snapshot.socialImageId,
      ].filter((v): v is string => Boolean(v)),
    );
  }
  if (body.action === "restore-revision") {
    if (body.ids.length !== 1 || !body.revisionId)
      throw new Error("Choose a revision");
    permit(initial, "revisions.restore");
    const original = await readArticle(headers, body.ids[0], body.revisionId);
    if (!original.canEdit) permit(initial, "articles.edit-any");
    return saveArticle(
      headers,
      original.id,
      original.snapshot,
      body.versions[original.id],
      "restore",
      randomUUID(),
      [
        ...documentFacts(original.snapshot.body).mediaIds,
        original.snapshot.featuredImageId,
        original.snapshot.socialImageId,
      ].filter((v): v is string => Boolean(v)),
    );
  }
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    for (const id of body.ids) {
      const [row] = await tx
        .select()
        .from(article)
        .where(eq(article.id, id))
        .for("update");
      assertReadArticle(actor, row);
      if (row.deletedAt) permit(actor, "articles.delete");
      const [publicationState] = await tx
        .select({ publishedId: workflow.publishedId })
        .from(workflow)
        .where(eq(workflow.articleId, id));
      if (publicationState?.publishedId) permit(actor, "articles.unpublish");
      if (row.version !== body.versions[id])
        throw new EditorialError(
          409,
          "conflict",
          "A selected draft changed; reload before retrying",
        );
      if (body.action === "delete") {
        permit(actor, "articles.delete");
        if (!row.archivedAt)
          throw new EditorialError(
            409,
            "retention",
            "Archive a draft before moving it to retained trash",
          );
      } else
        permit(
          actor,
          row.createdBy === actor.user.id
            ? "articles.archive-own"
            : "articles.archive-any",
        );
      await tx
        .update(article)
        .set({
          archivedAt:
            body.action === "archive"
              ? new Date()
              : body.action === "restore" && !row.deletedAt
                ? null
                : row.archivedAt,
          deletedAt:
            body.action === "delete"
              ? new Date()
              : body.action === "restore"
                ? null
                : row.deletedAt,
          version: row.version + 1,
          updatedAt: new Date(),
          updatedBy: actor.user.id,
          lastMutationId: null,
          lastMutationHash: null,
        })
        .where(eq(article.id, id));
      await recordAudit(`article.${body.action}`, actor.user.id, null, tx, id);
      await archiveWorkflow(tx, id, actor.user.id, body.action === "restore");
    }
    return { ok: true };
  });
}
