import "server-only";
import { randomUUID, createHash } from "node:crypto";
import sharp from "sharp";
import { and, asc, desc, eq, sql, count, inArray, type SQL } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db, type EditorialDb } from "./db";
import { hub as footballHub } from "../football/schema";
import {
  mediaAsset,
  mediaVariants,
  mediaFolder,
  mediaUsage,
  article,
  articleRevision,
} from "./schema";
import {
  getEditorialActor,
  lockActor,
  permit,
  EditorialError,
  type EditorialActor,
} from "./policy";
import {
  mediaConfig,
  getImage,
  objectStorage,
  type MediaStorage,
} from "./storage";
import { urlField } from "../../lib/editorial/content";
import { recordAudit } from "../identity/audit";
import { publishedMediaEligibility } from "./published";
import { requireMutation } from "../identity/guards";
sharp.cache({ memory: 32, files: 0, items: 20 });
sharp.concurrency(1);
let processing = 0;
export async function processImage(bytes: Buffer) {
  const config = mediaConfig();
  if (bytes.length > config.maxBytes)
    throw new EditorialError(
      413,
      "size",
      "The image exceeds the configured upload limit",
    );
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  const avif =
    bytes.toString("ascii", 4, 8) === "ftyp" &&
    bytes.subarray(8, 40).includes(Buffer.from("avif"));
  if (!png && !jpeg && !webp && !avif)
    throw new EditorialError(
      415,
      "type",
      "Upload a decodable JPEG, PNG, WebP or AVIF image",
    );
  if (processing >= 2)
    throw new EditorialError(
      429,
      "busy",
      "Image processing is busy. Retry shortly.",
    );
  processing++;
  try {
    const input = () =>
      sharp(bytes, {
        limitInputPixels: config.maxPixels,
        failOn: "warning",
        sequentialRead: true,
      }).timeout({ seconds: 10 });
    const metadata = await input().metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      Math.max(metadata.width, metadata.height) > config.maxDimension ||
      metadata.width * metadata.height > config.maxPixels ||
      (metadata.pages ?? 1) > 1
    )
      throw new EditorialError(
        413,
        "dimensions",
        "Image dimensions or animation exceed the allowed limits",
      );
    const display = await input()
      .rotate()
      .resize({
        width: 2560,
        height: 2560,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await input()
      .rotate()
      .resize({
        width: 512,
        height: 512,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 78 })
      .toBuffer();
    const master = config.retainMaster
      ? await input().rotate().webp({ quality: 90 }).toBuffer()
      : null;
    return {
      display: display.data,
      thumb,
      master,
      width: display.info.width,
      height: display.info.height,
      sourceWidth: metadata.width,
      sourceHeight: metadata.height,
      bytes: display.data.length + thumb.length + (master?.length ?? 0),
    };
  } catch (error) {
    if (error instanceof EditorialError) throw error;
    throw new EditorialError(
      400,
      "decode",
      "The image could not be safely decoded",
    );
  } finally {
    processing--;
  }
}
const canManage = (
  actor: EditorialActor,
  asset: typeof mediaAsset.$inferSelect,
) =>
  actor.permissions.has("media.manage") ||
  (asset.uploadedBy === actor.user.id && actor.permissions.has("media.upload"));
export async function uploadMedia(
  headers: Headers,
  bytes: Buffer,
  fileName: string,
  folderId: string | null = null,
  storage: MediaStorage = objectStorage,
) {
  const initial = await getEditorialActor(headers);
  permit(initial, "media.upload");
  if (folderId) z.uuid().parse(folderId);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const [duplicate] = await db
    .select({ id: mediaAsset.id })
    .from(mediaAsset)
    .where(
      and(
        eq(mediaAsset.hash, hash),
        eq(mediaAsset.uploadedBy, initial.user.id),
        eq(mediaAsset.state, "ready"),
        sql`${mediaAsset.archivedAt} IS NULL`,
      ),
    )
    .limit(1);
  if (duplicate) return { id: duplicate.id, reused: true };
  const processed = await processImage(bytes);
  const id = randomUUID();
  await db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "media.upload");
    const used = await tx
      .select({
        bytes: sql<number>`COALESCE(sum(${mediaAsset.bytes}),0)::bigint`,
      })
      .from(mediaAsset);
    if (Number(used[0].bytes) + processed.bytes > mediaConfig().quota)
      throw new EditorialError(
        413,
        "quota",
        "The private media storage quota is full",
      );
    if (
      folderId &&
      !(await tx.select().from(mediaFolder).where(eq(mediaFolder.id, folderId)))
        .length
    )
      throw new Error("Folder unavailable");
    const name =
      (fileName.replaceAll("\\", "/").split("/").at(-1) ?? "image")
        .replace(/\.[^.]*$/, "")
        .replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 120) || "image";
    await tx.insert(mediaAsset).values({
      id,
      uploadedBy: actor.user.id,
      folderId,
      name: name + ".webp",
      hash,
      objectPrefix: `media/${id}`,
      bytes: processed.bytes,
      width: processed.width,
      height: processed.height,
      sourceWidth: processed.sourceWidth,
      sourceHeight: processed.sourceHeight,
      retainedMaster: Boolean(processed.master),
    });
  });
  try {
    await storage.put(id, "display", processed.display);
    await storage.put(id, "thumb", processed.thumb);
    if (processed.master) await storage.put(id, "master", processed.master);
    await db.transaction(async (tx) => {
      const actor = await lockActor(tx, initial);
      permit(actor, "media.upload");
      const completed = await tx
        .update(mediaAsset)
        .set({ state: "ready", updatedAt: new Date() })
        .where(and(eq(mediaAsset.id, id), eq(mediaAsset.state, "uploading")))
        .returning({ id: mediaAsset.id });
      if (!completed.length)
        throw new EditorialError(
          409,
          "uploading",
          "Upload state changed; retry safely",
        );
      await tx.insert(mediaVariants).values({ assetId: id }).onConflictDoNothing();
      await recordAudit("media.uploaded", actor.user.id, null, tx, id);
    });
    return { id, reused: false };
  } catch {
    await db
      .update(mediaAsset)
      .set({ state: "cleanup", updatedAt: new Date() })
      .where(eq(mediaAsset.id, id));
    try {
      await storage.remove(id);
      await db.delete(mediaAsset).where(eq(mediaAsset.id, id));
    } catch {
      /* A durable cleanup row retains the reserved bytes for an authorized retry. */
    }
    throw new EditorialError(
      503,
      "storage",
      "Storage did not complete the upload. Any pending cleanup is retained for retry; no successful upload is claimed.",
    );
  }
}
export async function authorizedAsset(headers: Headers, id: string) {
  z.uuid().parse(id);
  const actor = await getEditorialActor(headers);
  const [asset] = await db
    .select()
    .from(mediaAsset)
    .where(eq(mediaAsset.id, id));
  if (!asset) throw new EditorialError(404, "missing", "Image unavailable");
  if (
    asset.uploadedBy !== actor.user.id &&
    !actor.permissions.has("media.read-any")
  ) {
    const draftRefs = await db
      .select({ id: article.id })
      .from(mediaUsage)
      .innerJoin(article, eq(mediaUsage.articleId, article.id))
      .where(
        and(
          eq(mediaUsage.mediaId, id),
          sql`(${article.createdBy}=${actor.user.id} OR ${article.id} IN (SELECT article_id FROM editorial_task WHERE status IN ('open','in-progress') AND (writer_id=${actor.user.id} OR reviewer_id=${actor.user.id} OR collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`,
        ),
      )
      .limit(1);
    const historyRefs = await db
      .select({ id: article.id })
      .from(mediaUsage)
      .innerJoin(articleRevision, eq(mediaUsage.revisionId, articleRevision.id))
      .innerJoin(article, eq(articleRevision.articleId, article.id))
      .where(
        and(
          eq(mediaUsage.mediaId, id),
          sql`(${article.createdBy}=${actor.user.id} OR ${article.id} IN (SELECT article_id FROM editorial_task WHERE status IN ('open','in-progress') AND (writer_id=${actor.user.id} OR reviewer_id=${actor.user.id} OR collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`,
        ),
      )
      .limit(1);
    const entityRefs = actor.permissions.has("football.view")
      ? await db
          .select({ id: footballHub.id })
          .from(footballHub)
          .where(
            sql`${footballHub.logoId}=${id} OR ${footballHub.coverId}=${id}`,
          )
          .limit(1)
      : [];
    if (!draftRefs.length && !historyRefs.length && !entityRefs.length)
      permit(actor, "media.read-any");
  }
  return { actor, asset };
}
export async function deliverMedia(
  headers: Headers,
  id: string,
  variant: "display" | "thumb" | "master",
) {
  const { asset } = await authorizedAsset(headers, id);
  if (
    asset.state !== "ready" ||
    (variant === "master" && !asset.retainedMaster)
  )
    throw new EditorialError(404, "missing", "Image unavailable");
  return getImage(id, variant);
}

export async function renditionDetails(headers: Headers, id: string) {
  const { actor, asset } = await authorizedAsset(headers, id);
  const [job] = await db.select().from(mediaVariants).where(eq(mediaVariants.assetId, id)).limit(1);
  const eligible = asset.state === "ready" && await publishedMediaEligibility(id);
  const uses = eligible ? (await db.execute<{ slug: string; title: string }>(sql`
    SELECT p.document->>'slug' AS slug,p.document->>'title' AS title
    FROM editorial_workflow w JOIN editorial_article a ON a.id=w.article_id
    JOIN editorial_publication p ON p.id=w.published_id
    WHERE a.archived_at IS NULL AND a.deleted_at IS NULL AND p.published_at<=now()
      AND p.document->'media' @> jsonb_build_array(jsonb_build_object('id',${id}::text))
    ORDER BY p.published_at DESC,p.id DESC LIMIT 20`)).rows : [];
  return {
    asset, job, eligible, uses,
    canRetry: canManage(actor, asset) && asset.state === "ready" && !asset.archivedAt &&
      (!job || job.state === "failed"),
  };
}

export async function retryRenditions(headers: Headers, id: string, expected: string | null) {
  await requireMutation(headers, "studio.access");
  const { actor: initial } = await authorizedAsset(headers, id);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    const [asset] = await tx.select().from(mediaAsset).where(eq(mediaAsset.id, id)).for("update");
    if (!asset || asset.state !== "ready" || asset.archivedAt)
      throw new EditorialError(404, "image", "Image unavailable");
    if (!canManage(actor, asset)) permit(actor, "media.manage");
    const [job] = await tx.select().from(mediaVariants).where(eq(mediaVariants.assetId, id)).for("update");
    if ((job?.updatedAt.toISOString() ?? null) !== expected || (job && job.state !== "failed"))
      throw new EditorialError(409, "image-processing", "The image processing state changed. Reload to review.");
    await tx.insert(mediaVariants).values({ assetId: id }).onConflictDoUpdate({
      target: mediaVariants.assetId, set: { state: "queued", attempts: 0, updatedAt: new Date() },
    });
    await recordAudit("media.variants-queued", actor.user.id, null, tx, id);
    return { ok: true };
  });
}
const editorialReferenceCount = (id: SQL) =>
  sql<number>`((SELECT count(*) FROM editorial_approval_media am WHERE am.media_id=${id})+(SELECT count(*) FROM editorial_media_usage u WHERE u.media_id=${id})+(SELECT count(*) FROM editorial_collection c WHERE c.featured_image_id=${id})+(SELECT count(*) FROM editorial_author a WHERE a.image_id=${id})+(SELECT count(*) FROM editorial_article a WHERE (a.featured_image_id=${id} OR a.social_image_id=${id}) AND NOT EXISTS(SELECT 1 FROM editorial_media_usage u WHERE u.media_id=${id} AND u.article_id=a.id)))::int`;
const referenceCount = (id: SQL) =>
  sql<number>`(${editorialReferenceCount(id)}+(SELECT count(*) FROM football_hub h WHERE h.logo_id=${id} OR h.cover_id=${id}))::int`;
export async function mediaReferences(tx: EditorialDb, id: string) {
  const [row] = await tx
    .select({ total: referenceCount(sql`${mediaAsset.id}`) })
    .from(mediaAsset)
    .where(eq(mediaAsset.id, id));
  return Number(row?.total ?? 0);
}
export const mediaMetadata = z
  .object({
    name: z.string().trim().min(1).max(160),
    alt: z.string().max(500),
    caption: z.string().max(1000),
    credit: z.string().max(300),
    sourceUrl: urlField,
    license: z.string().max(300),
    rights: z.string().max(1000),
    folderId: z.uuid().nullable(),
  })
  .strict();
export async function updateMedia(
  headers: Headers,
  id: string,
  input: unknown,
) {
  const initial = await getEditorialActor(headers);
  z.uuid().parse(id);
  const body = mediaMetadata.parse(input);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    const [asset] = await tx
      .select()
      .from(mediaAsset)
      .where(eq(mediaAsset.id, id))
      .for("update");
    if (!asset) throw new EditorialError(404, "missing", "Image unavailable");
    if (!canManage(actor, asset)) permit(actor, "media.manage");
    if (asset.state !== "ready")
      throw new Error("Finish pending cleanup first");
    await tx
      .update(mediaAsset)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(mediaAsset.id, id));
    await recordAudit("media.updated", actor.user.id, null, tx, id);
    return { ok: true };
  });
}
export async function mediaAction(
  headers: Headers,
  id: string,
  action: "archive" | "restore" | "delete" | "cleanup",
  storage: MediaStorage = objectStorage,
) {
  const initial = await getEditorialActor(headers);
  z.uuid().parse(id);
  await db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    const imageLock = await tx.execute<{ locked: boolean }>(sql`SELECT pg_try_advisory_xact_lock(hashtextextended(${id},77001)) AS locked`);
    if (!imageLock.rows[0]?.locked)
      throw new EditorialError(409, "image-processing", "Image variants are processing. Try again shortly.");
    const [asset] = await tx
      .select()
      .from(mediaAsset)
      .where(eq(mediaAsset.id, id))
      .for("update");
    if (!asset) throw new EditorialError(404, "missing", "Image unavailable");
    if (!canManage(actor, asset)) permit(actor, "media.manage");
    if (["delete", "cleanup"].includes(action)) {
      if (await mediaReferences(tx, id))
        throw new EditorialError(
          409,
          "in-use",
          "This image is referenced by content or retained revisions. Archive it instead; referenced files cannot be deleted.",
        );
      if (
        asset.state === "uploading" &&
        Date.now() - asset.createdAt.getTime() < 120000
      )
        throw new EditorialError(
          409,
          "uploading",
          "Upload is still in progress; retry cleanup later",
        );
      if (action === "cleanup" && asset.state === "ready")
        throw new Error("No cleanup is pending");
      await tx
        .update(mediaAsset)
        .set({ state: "deleting", updatedAt: new Date() })
        .where(eq(mediaAsset.id, id));
    } else {
      if (asset.state !== "ready") throw new Error("Image unavailable");
      await tx
        .update(mediaAsset)
        .set({
          archivedAt: action === "archive" ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(mediaAsset.id, id));
    }
    await recordAudit(`media.${action}`, actor.user.id, null, tx, id);
  });
  if (["delete", "cleanup"].includes(action)) {
    try {
      await storage.remove(id);
      await db
        .delete(mediaAsset)
        .where(and(eq(mediaAsset.id, id), eq(mediaAsset.state, "deleting")));
    } catch {
      throw new EditorialError(
        503,
        "cleanup",
        "Object cleanup did not finish. The record and quota are retained; retry cleanup.",
      );
    }
  }
  return { ok: true };
}
export async function listMedia(headers: Headers, input: unknown) {
  const actor = await getEditorialActor(headers);
  if (
    !["media.upload", "media.manage", "media.read-any"].some((p) =>
      actor.permissions.has(p),
    )
  )
    permit(actor, "media.upload");
  const query = z
    .object({
      q: z.string().trim().max(80).default(""),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      status: z
        .enum(["active", "archived", "pending", "all"])
        .default("active"),
      folder: z.union([z.uuid(), z.literal("")]).default(""),
      sort: z.enum(["newest", "oldest", "name", "size"]).default("newest"),
    })
    .parse(input);
  const where = and(
    actor.permissions.has("media.read-any")
      ? undefined
      : eq(mediaAsset.uploadedBy, actor.user.id),
    query.q
      ? sql`(${mediaAsset.name} ILIKE ${"%" + query.q.replace(/[\\%_]/g, "\\$&") + "%"} OR ${mediaAsset.alt} ILIKE ${"%" + query.q.replace(/[\\%_]/g, "\\$&") + "%"})`
      : undefined,
    query.folder ? eq(mediaAsset.folderId, query.folder) : undefined,
    query.status === "active"
      ? and(
          eq(mediaAsset.state, "ready"),
          sql`${mediaAsset.archivedAt} IS NULL`,
        )
      : query.status === "archived"
        ? sql`${mediaAsset.archivedAt} IS NOT NULL`
        : query.status === "pending"
          ? sql`${mediaAsset.state}<>'ready'`
          : undefined,
  );
  const total = Number(
    (await db.select({ value: count() }).from(mediaAsset).where(where))[0]
      .value,
  );
  const rows = await db
    .select({ asset: mediaAsset, usage: referenceCount(sql`${mediaAsset.id}`) })
    .from(mediaAsset)
    .where(where)
    .orderBy(
      query.sort === "name"
        ? asc(mediaAsset.name)
        : query.sort === "size"
          ? desc(mediaAsset.bytes)
          : query.sort === "oldest"
            ? asc(mediaAsset.createdAt)
            : desc(mediaAsset.createdAt),
      asc(mediaAsset.id),
    )
    .limit(24)
    .offset((query.page - 1) * 24);
  const folders = await db
    .select()
    .from(mediaFolder)
    .orderBy(asc(mediaFolder.name))
    .limit(200);
  const references = rows.length
    ? await db
        .select({
          mediaId: mediaUsage.mediaId,
          articleId: article.id,
          title: article.title,
        })
        .from(mediaUsage)
        .innerJoin(article, eq(mediaUsage.articleId, article.id))
        .where(
          and(
            inArray(
              mediaUsage.mediaId,
              rows.map((r) => r.asset.id),
            ),
            actor.permissions.has("articles.read-any")
              ? undefined
              : sql`(${article.createdBy}=${actor.user.id} OR ${article.id} IN (SELECT article_id FROM editorial_task WHERE status IN ('open','in-progress') AND (writer_id=${actor.user.id} OR reviewer_id=${actor.user.id} OR collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`,
          ),
        )
        .limit(500)
    : [];
  const projected = [];
  for (const { asset: row, usage } of rows)
    projected.push({
      id: row.id,
      name: row.name,
      alt: row.alt,
      caption: row.caption,
      credit: row.credit,
      sourceUrl: row.sourceUrl,
      license: row.license,
      rights: row.rights,
      folderId: row.folderId,
      state: row.state,
      width: row.width,
      height: row.height,
      sourceWidth: row.sourceWidth,
      sourceHeight: row.sourceHeight,
      bytes: row.bytes,
      retainedMaster: row.retainedMaster,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      canManage: canManage(actor, row),
      usage,
      articles: references
        .filter((r) => r.mediaId === row.id)
        .map((r) => ({ id: r.articleId, title: r.title })),
    });
  return {
    query,
    total,
    pageSize: 24,
    rows: projected,
    folders: folders.map((f) => ({ id: f.id, name: f.name })),
    canUpload: actor.permissions.has("media.upload"),
    canManageFolders: actor.permissions.has("media.manage"),
    limits: {
      maxBytes: mediaConfig().maxBytes,
      maxPixels: mediaConfig().maxPixels,
      maxDimension: mediaConfig().maxDimension,
    },
  };
}
export async function folderAction(headers: Headers, input: unknown) {
  const body = z
    .object({
      action: z.enum(["create", "rename", "delete"]),
      id: z.uuid().optional(),
      name: z.string().trim().min(1).max(80).optional(),
    })
    .strict()
    .parse(input);
  const initial = await getEditorialActor(headers);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "media.manage");
    const id = body.id ?? randomUUID();
    if (
      body.action !== "create" &&
      !(
        await tx
          .select({ id: mediaFolder.id })
          .from(mediaFolder)
          .where(eq(mediaFolder.id, id))
          .limit(1)
      ).length
    )
      throw new EditorialError(404, "missing", "Folder unavailable");
    if (body.action === "create") {
      const [folders] = await tx.select({ total: count() }).from(mediaFolder);
      if (Number(folders.total) >= 200)
        throw new EditorialError(409, "limit", "The media folder limit is 200");
      if (!body.name) throw new Error("Name required");
      await tx.insert(mediaFolder).values({ id, name: body.name });
    } else if (body.action === "rename") {
      if (!body.id || !body.name) throw new Error("Folder required");
      await tx
        .update(mediaFolder)
        .set({ name: body.name })
        .where(eq(mediaFolder.id, id));
    } else {
      if (!body.id) throw new Error("Folder required");
      if (
        (
          await tx
            .select()
            .from(mediaAsset)
            .where(eq(mediaAsset.folderId, id))
            .limit(1)
        ).length
      )
        throw new EditorialError(
          409,
          "in-use",
          "Move images out of this folder before deleting it",
        );
      await tx.delete(mediaFolder).where(eq(mediaFolder.id, id));
    }
    await recordAudit(
      `media.folder_${body.action}`,
      actor.user.id,
      null,
      tx,
      id,
    );
    return { id };
  });
}
