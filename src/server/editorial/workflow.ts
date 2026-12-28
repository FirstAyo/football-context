import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { editorialDb as db } from "./db";
import { article, articleRevision } from "./schema";
import {
  workflow,
  approval,
  publishingJob,
  workflowEvent,
  editorialTask,
  publication,
  deliveryEvent,
  staffPreference,
} from "./workflow-schema";
import {
  getEditorialActor,
  lockActor,
  assertReadArticle,
  canEditArticle,
  permit,
  EditorialError,
} from "./policy";
import { articleSnapshot, retainRevision } from "./articles";
import { initializeWorkflow, cancelJobs } from "./workflow-hooks";
import {
  workflowCommand,
  actionPermissions,
  transitionRules,
  resolveLocalTime,
  type WorkflowAction,
} from "../../lib/editorial/workflow";
import { revisionReadiness, readinessWithStorage } from "./readiness";
import { verifyMediaObjects } from "./storage";
import {
  createApproval,
  publishApproved,
  validateApproved,
} from "./publication";
import { emitWorkflow } from "./workflow-events";
import { z } from "zod";
import { user } from "../identity/schema";
function independentReview() {
  const value = process.env.EDITORIAL_INDEPENDENT_REVIEW ?? "true";
  if (!["true", "false"].includes(value))
    throw new Error("Invalid editorial review policy");
  return value === "true";
}
export async function workflowDetails(headers: Headers, id: string) {
  z.uuid().parse(id);
  const actor = await getEditorialActor(headers);
  const [row] = await db.select().from(article).where(eq(article.id, id));
  assertReadArticle(actor, row);
  const [stored] = await db
    .select()
    .from(workflow)
    .where(eq(workflow.articleId, id));
  const state = stored ?? {
    articleId: id,
    state: "draft" as const,
    version: 0,
    reviewRevisionId: null,
    approvalId: null,
    publishedId: null,
    firstPublishedAt: null,
    reviewerId: null,
    submittedAt: null,
    updatedAt: row.updatedAt,
  };
  const revisions = await db
    .select({ id: articleRevision.id, version: articleRevision.version })
    .from(articleRevision)
    .where(eq(articleRevision.articleId, id))
    .orderBy(desc(articleRevision.version))
    .limit(100);
  const readiness = await revisionReadiness(
    id,
    "",
    "",
    db,
    await articleSnapshot(db, row),
  );
  const history = await db
    .select()
    .from(workflowEvent)
    .where(eq(workflowEvent.articleId, id))
    .orderBy(desc(workflowEvent.createdAt))
    .limit(100);
  const jobs = await db
    .select({
      id: publishingJob.id,
      approvalId: publishingJob.approvalId,
      state: publishingJob.state,
      runAt: publishingJob.runAt,
      timeZone: publishingJob.timeZone,
      localTime: publishingJob.localTime,
      attempts: publishingJob.attempts,
      errorCode: publishingJob.errorCode,
      createdAt: publishingJob.createdAt,
    })
    .from(publishingJob)
    .where(eq(publishingJob.articleId, id))
    .orderBy(desc(publishingJob.createdAt))
    .limit(30);
  const [task] = await db
    .select()
    .from(editorialTask)
    .where(eq(editorialTask.articleId, id));
  const [preference] = await db
    .select()
    .from(staffPreference)
    .where(eq(staffPreference.userId, actor.user.id));
  let actions = (Object.keys(actionPermissions) as WorkflowAction[])
    .filter(
      (action) =>
        !row.archivedAt &&
        !row.deletedAt &&
        actor.permissions.has(actionPermissions[action]) &&
        transitionRules[action].includes(state.state),
    )
    .filter(
      (action) =>
        !["submit", "withdraw"].includes(action) ||
        canEditArticle(actor, row) ||
        actor.permissions.has("articles.review"),
    )
    .filter((action) => !(action === "unpublish" && !state.publishedId))
    .filter(
      (action) =>
        !["reschedule", "cancel-schedule"].includes(action) ||
        jobs.some((j) => ["pending", "running"].includes(j.state)),
    )
    .filter(
      (action) =>
        action !== "retry-job" || jobs.some((j) => j.state === "failed"),
    );
  const [reviewed] = state.reviewRevisionId
    ? await db
        .select({ authorId: articleRevision.authorId })
        .from(articleRevision)
        .where(eq(articleRevision.id, state.reviewRevisionId))
    : [];
  const staff = actor.permissions.has("tasks.assign")
    ? await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(eq(user.suspended, false))
        .orderBy(user.name)
        .limit(500)
    : [];
  actions = actions
    .filter(
      (action) =>
        !["publish", "schedule"].includes(action) ||
        (actor.permissions.has("articles.publish") &&
          (state.approvalId ||
            (actor.permissions.has("articles.publish-direct") &&
              !readiness.blockers.length))),
    )
    .filter(
      (action) =>
        action !== "approve" ||
        (!readiness.blockers.length &&
          (!independentReview() ||
            ![row.createdBy, reviewed?.authorId, task?.writerId].includes(
              actor.user.id,
            ))),
    )
    .filter(
      (action) =>
        !["approve", "request-changes", "take-review"].includes(action) ||
        !state.reviewerId ||
        state.reviewerId === actor.user.id ||
        actor.permissions.has("tasks.assign"),
    );
  const [edition] = state.publishedId
    ? await db
        .select({
          slug: publication.document,
          publishedAt: publication.publishedAt,
          modifiedAt: publication.modifiedAt,
        })
        .from(publication)
        .where(eq(publication.id, state.publishedId))
    : [];
  return {
    staff,
    canAssign: actor.permissions.has("tasks.assign"),
    articleId: id,
    articleVersion: row.version,
    state: row.archivedAt ? "archived" : state.state,
    version: state.version,
    reviewRevisionId: state.reviewRevisionId,
    approvalId: state.approvalId,
    availability: state.publishedId
      ? "published"
      : state.firstPublishedAt
        ? "unpublished"
        : "never-published",
    firstPublishedAt: state.firstPublishedAt?.toISOString() ?? null,
    modifiedAt: edition?.modifiedAt.toISOString() ?? null,
    reviewerId: state.reviewerId,
    submittedAt: state.submittedAt?.toISOString() ?? null,
    actions,
    readiness: {
      blockers: readiness.blockers,
      recommendations: readiness.recommendations,
    },
    revisions,
    timeZone: preference?.timeZone ?? "UTC",
    task: task
      ? {
          ...task,
          deadline: task.deadline?.toISOString() ?? null,
          updatedAt: task.updatedAt.toISOString(),
        }
      : null,
    history: history.map((event) => ({
      id: event.id,
      kind: event.kind,
      actorId: event.actorId,
      revisionId: event.revisionId,
      jobId: event.jobId,
      note: actor.permissions.has("articles.notes") ? event.note : "",
      createdAt: event.createdAt.toISOString(),
    })),
    jobs: jobs.map((job) => ({
      ...job,
      runAt: job.runAt.toISOString(),
      createdAt: job.createdAt.toISOString(),
    })),
  };
}
export async function workflowMutation(
  headers: Headers,
  input: unknown,
  demoDate?: Date,
) {
  if (
    demoDate &&
    (process.env.DEPLOYMENT_ENV !== "local" ||
      process.env.POSTGRES_DB !== "reader_demo" ||
      !process.env.DEMO_PROJECT ||
      demoDate.getTime() > Date.now())
  )
    throw new Error("Invalid demonstration clock");
  const command = workflowCommand.parse(input);
  const initial = await getEditorialActor(headers);
  permit(initial, actionPermissions[command.action]);
  let runAt: Date | undefined;
  if (["schedule", "reschedule"].includes(command.action)) {
    if (!command.localTime || !command.timeZone)
      throw new EditorialError(
        400,
        "time",
        "Choose a date, time and IANA zone",
      );
    try {
      runAt = resolveLocalTime(
        command.localTime,
        command.timeZone,
        command.fold,
      );
    } catch (error) {
      throw new EditorialError(
        400,
        "time",
        error instanceof Error ? error.message : "Invalid local time",
      );
    }
    if (
      runAt.getTime() <= Date.now() + 60000 ||
      runAt.getTime() > Date.now() + 2 * 366 * 86400000
    )
      throw new EditorialError(
        400,
        "time",
        "Schedule at least a minute ahead and within two years",
      );
  }
  const prepare = await db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, actionPermissions[command.action]);
    const [row] = await tx
      .select()
      .from(article)
      .where(eq(article.id, command.articleId))
      .for("update");
    assertReadArticle(actor, row);
    const state = await initializeWorkflow(tx, row.id);
    if (
      row.version !== command.articleVersion ||
      state.version !== command.workflowVersion
    )
      throw new EditorialError(
        409,
        "conflict",
        "The draft or workflow changed. Save and reload before confirming an exact revision",
      );
    if (row.archivedAt || row.deletedAt)
      throw new EditorialError(
        409,
        "archived",
        "Restore the article before changing workflow",
      );
    if (["submit", "publish", "schedule"].includes(command.action))
      await retainRevision(tx, row, actor.user.id, "workflow-checkpoint");
    const [current] = await tx
      .select()
      .from(articleRevision)
      .where(
        and(
          eq(articleRevision.articleId, row.id),
          eq(articleRevision.version, row.version),
        ),
      );
    return { row, state, currentId: current?.id };
  });
  const targetRevision =
    command.action === "approve" || command.action === "request-changes"
      ? prepare.state.reviewRevisionId
      : prepare.currentId;
  if (command.revisionId && command.revisionId !== targetRevision)
    throw new EditorialError(
      409,
      "revision",
      "The selected revision is no longer the intended workflow revision",
    );
  const docActions = ["approve", "publish", "schedule"].includes(
    command.action,
  );
  const ready =
    docActions && targetRevision
      ? await readinessWithStorage(
          command.articleId,
          targetRevision,
          command.correction,
        )
      : null;
  if (docActions && prepare.state.approvalId) {
    const [frozen] = await db
      .select()
      .from(approval)
      .where(eq(approval.id, prepare.state.approvalId));
    if (!frozen)
      throw new EditorialError(409, "approval", "Approval unavailable");
    try {
      await verifyMediaObjects(frozen.document.media.map((image) => image.id));
    } catch {
      throw new EditorialError(
        409,
        "storage",
        "Approved image objects could not be verified",
      );
    }
  }
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, actionPermissions[command.action]);
    const [row] = await tx
      .select()
      .from(article)
      .where(eq(article.id, command.articleId))
      .for("update");
    assertReadArticle(actor, row);
    const state = await initializeWorkflow(tx, row.id);
    if (
      row.version !== command.articleVersion ||
      state.version !== command.workflowVersion
    )
      throw new EditorialError(
        409,
        "conflict",
        "The article or workflow changed while validating. Reload before retrying",
      );
    if (row.archivedAt || row.deletedAt)
      throw new EditorialError(
        409,
        "archived",
        "Archived content cannot enter publishing workflow",
      );
    if (!transitionRules[command.action].includes(state.state))
      throw new EditorialError(
        409,
        "transition",
        "This action is not valid in the current workflow state",
      );
    const changes: Partial<typeof workflow.$inferInsert> = {
      version: state.version + 1,
      updatedAt: new Date(),
    };
    let revisionId = targetRevision ?? null;
    let jobId: string | undefined;
    if (command.action === "submit") {
      if (!canEditArticle(actor, row)) permit(actor, "articles.edit-any");
      if (!targetRevision)
        throw new EditorialError(
          409,
          "revision",
          "Save a working revision first",
        );
      changes.state = "submitted";
      changes.reviewRevisionId = targetRevision;
      changes.submittedAt = new Date();
    } else if (command.action === "withdraw") {
      if (
        !canEditArticle(actor, row) &&
        !actor.permissions.has("articles.review")
      )
        permit(actor, "articles.edit-any");
      await cancelJobs(tx, row.id);
      await tx
        .update(approval)
        .set({ invalidatedAt: new Date() })
        .where(eq(approval.articleId, row.id));
      changes.state = "draft";
      changes.reviewRevisionId = null;
      changes.approvalId = null;
    } else if (command.action === "take-review") {
      if (
        state.reviewerId &&
        state.reviewerId !== actor.user.id &&
        !actor.permissions.has("tasks.assign")
      )
        permit(actor, "tasks.assign");
      changes.reviewerId = actor.user.id;
      changes.state = "reviewing";
    } else if (["approve", "request-changes"].includes(command.action)) {
      if (!state.reviewRevisionId)
        throw new EditorialError(
          409,
          "review",
          "No submitted revision is available",
        );
      if (
        state.reviewerId &&
        state.reviewerId !== actor.user.id &&
        !actor.permissions.has("tasks.assign")
      )
        permit(actor, "tasks.assign");
      if (command.action === "request-changes") {
        if (command.note.length < 3)
          throw new EditorialError(
            400,
            "feedback",
            "Describe the requested changes",
          );
        changes.state = "changes-requested";
        changes.approvalId = null;
      } else {
        const [revision] = await tx
          .select()
          .from(articleRevision)
          .where(eq(articleRevision.id, state.reviewRevisionId));
        const [task] = await tx
          .select()
          .from(editorialTask)
          .where(eq(editorialTask.articleId, row.id));
        if (
          independentReview() &&
          [row.createdBy, revision.authorId, task?.writerId].includes(
            actor.user.id,
          )
        )
          throw new EditorialError(
            403,
            "self-approval",
            "Independent review is required. Direct publishers may use the explicit direct publishing action instead",
          );
        if (!ready?.document || ready.blockers.length)
          throw new EditorialError(
            409,
            "readiness",
            ready?.blockers.join(". ") ?? "Review readiness unavailable",
          );
        const live = await revisionReadiness(
          row.id,
          state.reviewRevisionId,
          command.correction,
          tx,
        );
        if (
          live.blockers.length ||
          JSON.stringify(live.document) !== JSON.stringify(ready.document)
        )
          throw new EditorialError(
            409,
            "readiness",
            "Related editorial data changed during readiness checks. Retry after review",
          );
        changes.approvalId = await createApproval(
          tx,
          row.id,
          state.reviewRevisionId,
          actor.user.id,
          "review",
          ready.document,
        );
        changes.state = "approved";
      }
    } else if (["publish", "schedule"].includes(command.action)) {
      permit(actor, "articles.publish");
      let approvalId = state.approvalId;
      if (!approvalId) {
        permit(actor, "articles.publish-direct");
        if (!ready?.document || !targetRevision || ready.blockers.length)
          throw new EditorialError(
            409,
            "readiness",
            ready?.blockers.join(". ") ?? "Publication readiness unavailable",
          );
        const live = await revisionReadiness(
          row.id,
          targetRevision,
          command.correction,
          tx,
        );
        if (
          live.blockers.length ||
          JSON.stringify(live.document) !== JSON.stringify(ready.document)
        )
          throw new EditorialError(
            409,
            "readiness",
            "Related data changed during readiness checks",
          );
        approvalId = await createApproval(
          tx,
          row.id,
          targetRevision,
          actor.user.id,
          "direct",
          ready.document,
        );
        changes.approvalId = approvalId;
      }
      const approved = await validateApproved(tx, approvalId);
      revisionId = approved.revisionId;
      if (command.action === "publish") {
        await cancelJobs(tx, row.id);
        await tx
          .update(workflow)
          .set({ ...changes, state: "approved" })
          .where(eq(workflow.articleId, row.id));
        const edition = await publishApproved(
          tx,
          row.id,
          approvalId,
          actor.user.id,
          demoDate ?? new Date(),
        );
        return { ok: true, publicationId: edition.id };
      }
      await cancelJobs(tx, row.id);
      jobId = randomUUID();
      await tx.insert(publishingJob).values({
        id: jobId,
        articleId: row.id,
        approvalId,
        requestedBy: actor.user.id,
        runAt: runAt!,
        nextAttemptAt: runAt!,
        timeZone: command.timeZone!,
        localTime: command.localTime!,
        fold: command.fold,
      });
      changes.state = "scheduled";
    } else if (
      command.action === "reschedule" ||
      command.action === "cancel-schedule"
    ) {
      const [job] = await tx
        .select()
        .from(publishingJob)
        .where(
          and(
            eq(publishingJob.id, z.uuid().parse(command.jobId)),
            eq(publishingJob.articleId, row.id),
          ),
        )
        .for("update");
      if (!job || !["pending", "running"].includes(job.state))
        throw new EditorialError(
          409,
          "job",
          "The selected schedule is no longer pending",
        );
      jobId = job.id;
      if (command.action === "cancel-schedule") {
        await cancelJobs(tx, row.id);
        if (state.state === "scheduled") changes.state = "approved";
      } else {
        permit(actor, "articles.publish");
        await tx
          .update(publishingJob)
          .set({
            runAt: runAt!,
            nextAttemptAt: runAt!,
            localTime: command.localTime!,
            timeZone: command.timeZone!,
            fold: command.fold,
            claimToken: null,
            leaseUntil: null,
            state: "pending",
            attempts: 0,
            errorCode: null,
            updatedAt: new Date(),
          })
          .where(eq(publishingJob.id, job.id));
      }
    } else if (command.action === "retry-job") {
      permit(actor, "articles.publish");
      const [job] = await tx
        .select()
        .from(publishingJob)
        .where(
          and(
            eq(publishingJob.id, z.uuid().parse(command.jobId)),
            eq(publishingJob.articleId, row.id),
          ),
        )
        .for("update");
      if (!job || job.state !== "failed")
        throw new EditorialError(409, "job", "Choose a failed job");
      const [approved] = await tx
        .select()
        .from(approval)
        .where(eq(approval.id, job.approvalId));
      if (!approved || approved.invalidatedAt)
        throw new EditorialError(
          409,
          "approval",
          "Approve an eligible revision before scheduling again",
        );
      jobId = job.id;
      await cancelJobs(tx, row.id);
      await tx
        .update(publishingJob)
        .set({
          state: "pending",
          attempts: 0,
          nextAttemptAt: new Date(),
          claimToken: null,
          leaseUntil: null,
          errorCode: null,
          updatedAt: new Date(),
        })
        .where(eq(publishingJob.id, job.id));
    } else if (command.action === "unpublish") {
      if (!state.publishedId)
        throw new EditorialError(
          409,
          "availability",
          "This article is not publicly available",
        );
      const [edition] = await tx
        .select()
        .from(publication)
        .where(eq(publication.id, state.publishedId));
      await cancelJobs(tx, row.id);
      changes.publishedId = null;
      changes.state = "unpublished";
      await tx.insert(deliveryEvent).values({
        id: randomUUID(),
        articleId: row.id,
        kind: "unpublished",
        slug: edition.document.slug,
      });
    } else if (command.action === "note" && command.note.length < 1)
      throw new EditorialError(400, "note", "Write a private editorial note");
    await tx
      .update(workflow)
      .set(changes)
      .where(eq(workflow.articleId, row.id));
    await emitWorkflow(tx, row.id, command.action, actor.user.id, {
      revisionId,
      note: command.note,
      jobId,
    });
    return { ok: true };
  });
}
