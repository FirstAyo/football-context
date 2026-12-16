import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { EditorialDb } from "./db";
import {
  workflow,
  approval,
  publishingJob,
  deliveryEvent,
  publication,
  editorialTask,
} from "./workflow-schema";
import { emitWorkflow } from "./workflow-events";
import { EditorialError } from "./policy";
import { randomUUID } from "node:crypto";
export async function initializeWorkflow(tx: EditorialDb, id: string) {
  await tx.insert(workflow).values({ articleId: id }).onConflictDoNothing();
  const [row] = await tx
    .select()
    .from(workflow)
    .where(eq(workflow.articleId, id))
    .for("update");
  return row;
}
export async function workingChanged(
  tx: EditorialDb,
  id: string,
  actorId: string,
) {
  const state = await initializeWorkflow(tx, id);
  if (["submitted", "reviewing"].includes(state.state))
    throw new EditorialError(
      409,
      "workflow",
      "Withdraw the submitted revision before editing it",
    );
  if (state.state !== "draft") {
    await tx
      .update(workflow)
      .set({
        state: "draft",
        approvalId: null,
        reviewRevisionId: null,
        version: state.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(workflow.articleId, id));
    await emitWorkflow(tx, id, "working-revision-changed", actorId);
  }
}
export async function cancelJobs(
  tx: EditorialDb,
  id: string,
  now = new Date(),
) {
  await tx
    .update(publishingJob)
    .set({
      state: "cancelled",
      claimToken: null,
      leaseUntil: null,
      finishedAt: now,
      updatedAt: now,
      errorCode: "cancelled",
    })
    .where(
      and(
        eq(publishingJob.articleId, id),
        sql`${publishingJob.state} IN ('pending','running')`,
      ),
    );
}
export async function archiveWorkflow(
  tx: EditorialDb,
  id: string,
  actorId: string,
  restore = false,
) {
  const state = await initializeWorkflow(tx, id);
  await cancelJobs(tx, id);
  if (!restore)
    await tx
      .update(editorialTask)
      .set({
        status: "cancelled",
        version: sql`${editorialTask.version}+1`,
        updatedAt: new Date(),
      })
      .where(eq(editorialTask.articleId, id));
  await tx
    .update(approval)
    .set({ invalidatedAt: new Date() })
    .where(eq(approval.articleId, id));
  if (state.publishedId) {
    const [edition] = await tx
      .select()
      .from(publication)
      .where(eq(publication.id, state.publishedId));
    await tx
      .insert(deliveryEvent)
      .values({
        id: randomUUID(),
        articleId: id,
        kind: "unpublished",
        slug: edition.document.slug,
      });
  }
  await tx
    .update(workflow)
    .set({
      state: "draft",
      approvalId: null,
      reviewRevisionId: null,
      publishedId: null,
      version: state.version + 1,
      updatedAt: new Date(),
    })
    .where(eq(workflow.articleId, id));
  await emitWorkflow(tx, id, restore ? "restored" : "archived", actorId);
}
