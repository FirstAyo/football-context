import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { activateFootball } from "../football/publication";
import { desc, eq, inArray } from "drizzle-orm";
import type { EditorialDb } from "./db";
import { article, mediaAsset } from "./schema";
import {
  approval,
  approvalMedia,
  publication,
  workflow,
  publishingJob,
  deliveryEvent,
  type PublishedDocument,
} from "./workflow-schema";
import { EditorialError } from "./policy";
import { emitWorkflow } from "./workflow-events";
import { revisionReadiness } from "./readiness";
export async function validateApproved(tx: EditorialDb, id: string) {
  const [approved] = await tx
    .select()
    .from(approval)
    .where(eq(approval.id, id));
  if (!approved || approved.invalidatedAt)
    throw new EditorialError(
      409,
      "approval",
      "The approved revision is no longer eligible",
    );
  const result = await revisionReadiness(
    approved.articleId,
    approved.revisionId,
    approved.document.correction,
    tx,
  );
  if (result.blockers.length)
    throw new EditorialError(409, "readiness", result.blockers.join(". "));
  const media = approved.document.media;
  if (media.length) {
    const current = await tx
      .select()
      .from(mediaAsset)
      .where(
        inArray(
          mediaAsset.id,
          media.map((m) => m.id),
        ),
      );
    if (
      current.some(
        (m) =>
          m.state !== "ready" ||
          m.archivedAt ||
          !m.credit.trim() ||
          !m.license.trim() ||
          !m.rights.trim(),
      ) ||
      current.length !== media.length
    )
      throw new EditorialError(
        409,
        "media",
        "Approved images are no longer publication-ready",
      );
  }
  return approved;
}
export async function createApproval(
  tx: EditorialDb,
  articleId: string,
  revisionId: string,
  actorId: string,
  method: "direct" | "review",
  document: PublishedDocument,
) {
  const id = randomUUID();
  await tx
    .insert(approval)
    .values({ id, articleId, revisionId, actorId, method, document });
  if (document.media.length)
    await tx.insert(approvalMedia).values(
      document.media.map((image) => ({
        id: randomUUID(),
        approvalId: id,
        mediaId: image.id,
      })),
    );
  return id;
}
export async function publishApproved(
  tx: EditorialDb,
  articleId: string,
  approvalId: string,
  actorId: string | null,
  now: Date,
  jobId?: string,
) {
  if (jobId) {
    const [existing] = await tx
      .select()
      .from(publication)
      .where(eq(publication.jobId, jobId));
    if (existing) return existing;
  }
  const [row] = await tx
    .select()
    .from(article)
    .where(eq(article.id, articleId));
  if (!row || row.archivedAt || row.deletedAt)
    throw new EditorialError(
      409,
      "archived",
      "Archived or retained articles cannot be published",
    );
  const approved = await validateApproved(tx, approvalId);
  if (approved.articleId !== articleId)
    throw new EditorialError(
      409,
      "approval",
      "Approval does not belong to this article",
    );
  const [state] = await tx
    .select()
    .from(workflow)
    .where(eq(workflow.articleId, articleId))
    .for("update");
  const [previous] = state.publishedId
    ? await tx
        .select()
        .from(publication)
        .where(eq(publication.id, state.publishedId))
    : await tx
        .select()
        .from(publication)
        .where(eq(publication.articleId, articleId))
        .orderBy(desc(publication.publishedAt))
        .limit(1);
  const firstPublishedAt = state.firstPublishedAt ?? now;
  const hash = (value: PublishedDocument) =>
    createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const meaningful =
    !previous || hash(previous.document) !== hash(approved.document);
  const edition = {
    id: randomUUID(),
    articleId,
    approvalId,
    jobId: jobId ?? null,
    actorId,
    document: approved.document,
    firstPublishedAt,
    publishedAt: now,
    modifiedAt: meaningful ? now : previous.modifiedAt,
  };
  await tx.insert(publication).values(edition);
  await activateFootball(
    tx,
    edition.id,
    articleId,
    approved.revisionId,
    approved.document.football,
  );
  await tx
    .update(workflow)
    .set({
      publishedId: edition.id,
      firstPublishedAt,
      state: state.approvalId === approvalId ? "published" : state.state,
      version: state.version + 1,
      updatedAt: now,
    })
    .where(eq(workflow.articleId, articleId));
  await tx.insert(deliveryEvent).values({
    id: randomUUID(),
    articleId,
    publicationId: edition.id,
    kind: previous ? "updated" : "published",
    slug: approved.document.slug,
    previousSlug: previous?.document.slug ?? null,
    createdAt: now,
  });
  const [job] = jobId
    ? await tx
        .select({ requestedBy: publishingJob.requestedBy })
        .from(publishingJob)
        .where(eq(publishingJob.id, jobId))
    : [];
  await emitWorkflow(
    tx,
    articleId,
    jobId ? "automatically-published" : previous ? "republished" : "published",
    actorId,
    {
      revisionId: approved.revisionId,
      jobId,
      now,
      recipients: job ? [job.requestedBy] : [],
    },
  );
  return edition;
}
