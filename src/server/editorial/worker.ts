import "server-only";
import { randomUUID } from "node:crypto";
import { asc, eq, sql } from "drizzle-orm";
import { editorialDb as db } from "./db";
import {
  publishingJob,
  approval,
  workflow,
  workerHeartbeat,
} from "./workflow-schema";
import { article } from "./schema";
import { user, userRole, rolePermission } from "../identity/schema";
import { publishApproved } from "./publication";
import { verifyMediaObjects } from "./storage";
import { emitWorkflow } from "./workflow-events";
import { EditorialError } from "./policy";
export const jobMaxAttempts = 5;
export const retryDelay = (attempt: number) =>
  Math.min(300, 5 * 2 ** (attempt - 1)) * 1000;
export async function claimPublication(now = new Date(), leaseMs = 180000) {
  return db.transaction(async (tx) => {
    const [job] = await tx
      .select()
      .from(publishingJob)
      .where(
        sql`(${publishingJob.state}='pending' AND ${publishingJob.runAt}<=${now} AND ${publishingJob.nextAttemptAt}<=${now}) OR (${publishingJob.state}='running' AND ${publishingJob.leaseUntil}<=${now})`,
      )
      .orderBy(asc(publishingJob.runAt), asc(publishingJob.id))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!job) return null;
    if (job.attempts >= jobMaxAttempts) {
      await tx
        .update(publishingJob)
        .set({
          state: "failed",
          errorCode: "attempts-exhausted",
          claimToken: null,
          leaseUntil: null,
          finishedAt: now,
          updatedAt: now,
        })
        .where(eq(publishingJob.id, job.id));
      await emitWorkflow(tx, job.articleId, "publication-failed", null, {
        jobId: job.id,
        recipients: [job.requestedBy],
        now,
      });
      return null;
    }
    const token = randomUUID();
    const [claimed] = await tx
      .update(publishingJob)
      .set({
        state: "running",
        attempts: job.attempts + 1,
        claimToken: token,
        leaseUntil: new Date(now.getTime() + leaseMs),
        updatedAt: now,
      })
      .where(eq(publishingJob.id, job.id))
      .returning();
    return claimed;
  });
}
async function failClaim(
  job: typeof publishingJob.$inferSelect,
  code: string,
  permanent: boolean,
  now: Date,
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(740202)`);
    const [current] = await tx
      .select()
      .from(publishingJob)
      .where(eq(publishingJob.id, job.id))
      .for("update");
    if (
      !current ||
      current.state !== "running" ||
      current.claimToken !== job.claimToken
    )
      return;
    const exhausted = permanent || current.attempts >= jobMaxAttempts;
    await tx
      .update(publishingJob)
      .set({
        state: exhausted ? "failed" : "pending",
        errorCode: code,
        claimToken: null,
        leaseUntil: null,
        nextAttemptAt: new Date(now.getTime() + retryDelay(current.attempts)),
        finishedAt: exhausted ? now : null,
        updatedAt: now,
      })
      .where(eq(publishingJob.id, job.id));
    await emitWorkflow(
      tx,
      job.articleId,
      exhausted ? "publication-failed" : "publication-retry",
      null,
      {
        jobId: job.id,
        recipients: exhausted ? [job.requestedBy] : [],
        notify: exhausted,
        now,
      },
    );
  });
}
export async function executePublication(
  job: typeof publishingJob.$inferSelect,
  options: {
    clock?: () => Date;
    verifyObjects?: (ids: readonly string[]) => Promise<unknown>;
  } = {},
) {
  const clock = options.clock ?? (() => new Date());
  try {
    const [approved] = await db
      .select()
      .from(approval)
      .where(eq(approval.id, job.approvalId));
    if (!approved || approved.invalidatedAt)
      throw new EditorialError(
        409,
        "approval-invalid",
        "Approval is no longer valid",
      );
    try {
      await (options.verifyObjects ?? verifyMediaObjects)(
        approved.document.media.map((image) => image.id),
      );
    } catch {
      throw new Error("storage-unavailable");
    }
    return await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(740202)`);
      const [row] = await tx
        .select()
        .from(article)
        .where(eq(article.id, job.articleId));
      const [state] = await tx
        .select()
        .from(workflow)
        .where(eq(workflow.articleId, job.articleId))
        .for("update");
      const [current] = await tx
        .select()
        .from(publishingJob)
        .where(eq(publishingJob.id, job.id))
        .for("update");
      const now = clock();
      if (
        !current ||
        current.state !== "running" ||
        current.claimToken !== job.claimToken ||
        !current.leaseUntil ||
        current.leaseUntil <= now
      )
        return { published: false, code: "claim-lost" };
      if (current.runAt > now)
        throw new EditorialError(409, "not-due", "Publication is not due");
      if (!row || !state || row.archivedAt || row.deletedAt)
        throw new EditorialError(
          409,
          "article-ineligible",
          "Article is archived or unavailable",
        );
      const [publisher] = await tx
        .select({
          id: user.id,
          suspended: user.suspended,
          verified: user.emailVerified,
          mfa: user.twoFactorEnabled,
        })
        .from(user)
        .where(eq(user.id, current.requestedBy));
      const grants = await tx
        .select({ id: rolePermission.permissionId })
        .from(userRole)
        .innerJoin(rolePermission, eq(rolePermission.roleId, userRole.roleId))
        .where(eq(userRole.userId, current.requestedBy));
      const allowed = new Set(grants.map((g) => g.id));
      if (
        !publisher ||
        publisher.suspended ||
        !publisher.verified ||
        !publisher.mfa ||
        !["studio.access", "articles.publish", "articles.schedule"].every((p) =>
          allowed.has(p),
        ) ||
        (approved.method === "direct" &&
          !allowed.has("articles.publish-direct"))
      )
        throw new EditorialError(
          403,
          "publisher-ineligible",
          "Scheduling authority is no longer eligible",
        );
      const edition = await publishApproved(
        tx,
        job.articleId,
        current.approvalId,
        null,
        now,
        current.id,
      );
      await tx
        .update(publishingJob)
        .set({
          state: "completed",
          claimToken: null,
          leaseUntil: null,
          errorCode: null,
          finishedAt: now,
          updatedAt: now,
        })
        .where(eq(publishingJob.id, current.id));
      return { published: true, publicationId: edition.id };
    });
  } catch (error) {
    const permanent = error instanceof EditorialError;
    const code = permanent
      ? error.code
      : error instanceof Error && error.message === "storage-unavailable"
        ? "storage-unavailable"
        : "database-or-runtime";
    await failClaim(job, code, permanent, clock());
    return { published: false, code };
  }
}
export async function runPublicationCycle(
  options: {
    clock?: () => Date;
    verifyObjects?: (ids: readonly string[]) => Promise<unknown>;
    leaseMs?: number;
  } = {},
) {
  const job = await claimPublication(
    options.clock?.() ?? new Date(),
    options.leaseMs,
  );
  return job
    ? { jobId: job.id, ...(await executePublication(job, options)) }
    : { published: false, code: "idle" };
}
export async function heartbeat(id: string, startedAt: Date, stopping = false) {
  await db
    .insert(workerHeartbeat)
    .values({ id, startedAt, lastSeenAt: new Date(), stopping })
    .onConflictDoUpdate({
      target: workerHeartbeat.id,
      set: { lastSeenAt: new Date(), stopping },
    });
}
