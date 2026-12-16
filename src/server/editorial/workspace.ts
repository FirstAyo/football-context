import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql, count } from "drizzle-orm";
import { z } from "zod";
import { editorialDb as db } from "./db";
import { article, collection, author } from "./schema";
import {
  editorialTask,
  workflow,
  publishingJob,
  notification,
  staffPreference,
  workerHeartbeat,
} from "./workflow-schema";
import {
  getEditorialActor,
  lockActor,
  permit,
  assertReadArticle,
  canReadArticle,
  EditorialError,
} from "./policy";
import { emitWorkflow } from "./workflow-events";
import { initializeWorkflow } from "./workflow-hooks";
import {
  resolveLocalTime,
  timeZoneSchema,
  localDateTime,
} from "../../lib/editorial/workflow";
import { user, userRole, rolePermission } from "../identity/schema";
const like = (value: string) => "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
export const publicationFilters = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  status: z.string().max(32).default(""),
  category: z.union([z.uuid(), z.literal("")]).default(""),
  author: z.union([z.uuid(), z.literal("")]).default(""),
  staff: z.union([z.uuid(), z.literal("")]).default(""),
  sort: z.enum(["updated", "oldest", "title", "deadline"]).default("updated"),
  date: z.iso
    .date()
    .refine(
      (value) =>
        Number(value.slice(0, 4)) >= 2000 && Number(value.slice(0, 4)) <= 2100,
    )
    .optional(),
  view: z.enum(["month", "agenda"]).default("month"),
});
export async function workflowWorkspace(
  headers: Headers,
  screen: "review" | "tasks" | "calendar" | "jobs" | "notifications",
  input: unknown = {},
) {
  const actor = await getEditorialActor(headers);
  if (screen === "review") permit(actor, "articles.review");
  if (screen === "calendar") permit(actor, "calendar.read");
  if (screen === "jobs") permit(actor, "jobs.manage");
  const query = publicationFilters.parse(input);
  const [preference] = await db
    .select()
    .from(staffPreference)
    .where(eq(staffPreference.userId, actor.user.id));
  const timeZone = preference?.timeZone ?? "UTC";
  const access = actor.permissions.has("articles.read-any")
    ? undefined
    : sql`(${article.createdBy}=${actor.user.id} OR ${article.id} IN (SELECT article_id FROM editorial_task WHERE status IN ('open','in-progress') AND (writer_id=${actor.user.id} OR reviewer_id=${actor.user.id} OR collaborators @> ${JSON.stringify([actor.user.id])}::jsonb)))`;
  const common = and(
    access,
    sql`${article.deletedAt} IS NULL`,
    query.q ? sql`${article.title} ILIKE ${like(query.q)}` : undefined,
    query.category ? eq(article.categoryId, query.category) : undefined,
    query.author
      ? sql`EXISTS(SELECT 1 FROM editorial_article_author a WHERE a.article_id=${article.id} AND a.author_id=${query.author})`
      : undefined,
    query.staff
      ? sql`(${editorialTask.writerId}=${query.staff} OR ${editorialTask.reviewerId}=${query.staff} OR ${editorialTask.collaborators} @> ${JSON.stringify([query.staff])}::jsonb)`
      : undefined,
  );
  const [unread] = await db
    .select({ total: count() })
    .from(notification)
    .where(
      and(
        eq(notification.userId, actor.user.id),
        sql`${notification.readAt} IS NULL`,
      ),
    );
  const staff = actor.permissions.has("tasks.assign")
    ? await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(eq(user.suspended, false))
        .orderBy(asc(user.name))
        .limit(500)
    : [];
  const categories = await db
    .select({ id: collection.id, name: collection.name })
    .from(collection)
    .where(eq(collection.kind, "category"))
    .orderBy(asc(collection.name))
    .limit(500);
  const authors = await db
    .select({ id: author.id, name: author.name })
    .from(author)
    .orderBy(author.name)
    .limit(500);
  const calendarDate =
    query.date ?? localDateTime(new Date(), timeZone).slice(0, 10);
  const [calendarYear, calendarMonth] = calendarDate.split("-").map(Number);
  const first = new Date(Date.UTC(calendarYear, calendarMonth - 1, 1));
  const rangeStart = new Date(
    first.getTime() - first.getUTCDay() * 86400000 - 2 * 86400000,
  );
  const rangeEnd = new Date(rangeStart.getTime() + 46 * 86400000);
  if (
    screen === "tasks" &&
    query.status === "team" &&
    !actor.permissions.has("tasks.read-team")
  )
    permit(actor, "tasks.read-team");
  const base = {
    checkedAt: new Date().toISOString(),
    screen,
    query: { ...query, date: calendarDate },
    authors,
    timeZone,
    unread: Number(unread.total),
    staff,
    categories,
    canAssign: actor.permissions.has("tasks.assign"),
    canTeam: actor.permissions.has("tasks.read-team"),
    pageSize: 20,
  };
  if (screen === "notifications") {
    const where = and(
      eq(notification.userId, actor.user.id),
      query.status === "unread"
        ? sql`${notification.readAt} IS NULL`
        : undefined,
    );
    const [{ total }] = await db
      .select({ total: count() })
      .from(notification)
      .where(where);
    const rows = await db
      .select({
        notice: notification,
        title: article.title,
        createdBy: article.createdBy,
      })
      .from(notification)
      .innerJoin(article, eq(article.id, notification.articleId))
      .where(where)
      .orderBy(desc(notification.createdAt), desc(notification.id))
      .limit(20)
      .offset((query.page - 1) * 20);
    return {
      ...base,
      total: Number(total),
      rows: [],
      events: [],
      jobs: [],
      notices: rows.map((r) => ({
        id: r.notice.id,
        kind: r.notice.kind,
        articleId: canReadArticle(actor, {
          id: r.notice.articleId,
          createdBy: r.createdBy,
        })
          ? r.notice.articleId
          : null,
        title: canReadArticle(actor, {
          id: r.notice.articleId,
          createdBy: r.createdBy,
        })
          ? r.title
          : "Editorial event",
        createdAt: r.notice.createdAt.toISOString(),
        read: Boolean(r.notice.readAt),
      })),
      heartbeat: [],
    };
  }
  if (screen === "jobs") {
    const where = and(
      access,
      query.status ? eq(publishingJob.state, query.status) : undefined,
      query.q ? sql`${article.title} ILIKE ${like(query.q)}` : undefined,
    );
    const [{ total }] = await db
      .select({ total: count() })
      .from(publishingJob)
      .innerJoin(article, eq(article.id, publishingJob.articleId))
      .where(where);
    const rows = await db
      .select({ job: publishingJob, title: article.title })
      .from(publishingJob)
      .innerJoin(article, eq(article.id, publishingJob.articleId))
      .where(where)
      .orderBy(desc(publishingJob.updatedAt))
      .limit(20)
      .offset((query.page - 1) * 20);
    const heartbeat = await db
      .select({
        id: workerHeartbeat.id,
        lastSeenAt: workerHeartbeat.lastSeenAt,
        stopping: workerHeartbeat.stopping,
      })
      .from(workerHeartbeat)
      .orderBy(desc(workerHeartbeat.lastSeenAt))
      .limit(10);
    return {
      ...base,
      total: Number(total),
      rows: [],
      events: [],
      notices: [],
      jobs: rows.map((r) => ({
        id: r.job.id,
        articleId: r.job.articleId,
        title: r.title,
        state: r.job.state,
        runAt: r.job.runAt.toISOString(),
        attempts: r.job.attempts,
        errorCode: r.job.errorCode,
        timeZone: r.job.timeZone,
      })),
      heartbeat: heartbeat.map((h) => ({
        ...h,
        lastSeenAt: h.lastSeenAt.toISOString(),
      })),
    };
  }
  const where = and(
    common,
    screen === "tasks" ? sql`${editorialTask.id} IS NOT NULL` : undefined,
    screen === "calendar" && query.status
      ? sql`${workflow.state}=${query.status}`
      : undefined,
    screen === "calendar"
      ? sql`((${editorialTask.deadline}>=${rangeStart} AND ${editorialTask.deadline}<${rangeEnd}) OR EXISTS(SELECT 1 FROM editorial_publishing_job j WHERE j.article_id=${article.id} AND j.state IN ('pending','running') AND j.run_at>=${rangeStart} AND j.run_at<${rangeEnd}))`
      : undefined,
    screen === "review"
      ? sql`${workflow.state} IN ('submitted','reviewing','changes-requested','approved')`
      : undefined,
    screen === "review" && query.status
      ? sql`${workflow.state}=${query.status}`
      : undefined,
    screen === "tasks"
      ? query.status === "team"
        ? actor.permissions.has("tasks.read-team")
          ? undefined
          : sql`false`
        : sql`(${editorialTask.writerId}=${actor.user.id} OR ${editorialTask.reviewerId}=${actor.user.id} OR ${editorialTask.collaborators} @> ${JSON.stringify([actor.user.id])}::jsonb)`
      : undefined,
    screen === "tasks" &&
      query.status &&
      !["team", "mine"].includes(query.status)
      ? eq(editorialTask.status, query.status)
      : undefined,
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(article)
    .innerJoin(workflow, eq(workflow.articleId, article.id))
    .leftJoin(editorialTask, eq(editorialTask.articleId, article.id))
    .where(where);
  const rows = await db
    .select({
      id: article.id,
      title: article.title,
      articleVersion: article.version,
      reviewRevisionId: workflow.reviewRevisionId,
      writerName: sql<
        string | null
      >`(SELECT name FROM staff_user WHERE id=${editorialTask.writerId})`,
      reviewerName: sql<
        string | null
      >`(SELECT name FROM staff_user WHERE id=${editorialTask.reviewerId})`,
      state: workflow.state,
      workflowVersion: workflow.version,
      publishedId: workflow.publishedId,
      submittedAt: workflow.submittedAt,
      updatedAt: article.updatedAt,
      category: collection.name,
      task: editorialTask,
    })
    .from(article)
    .innerJoin(workflow, eq(workflow.articleId, article.id))
    .innerJoin(collection, eq(collection.id, article.categoryId))
    .leftJoin(editorialTask, eq(editorialTask.articleId, article.id))
    .where(where)
    .orderBy(
      query.sort === "title"
        ? asc(article.title)
        : query.sort === "deadline"
          ? asc(editorialTask.deadline)
          : query.sort === "oldest"
            ? asc(article.updatedAt)
            : desc(article.updatedAt),
      asc(article.id),
    )
    .limit(screen === "calendar" ? 501 : 20)
    .offset(screen === "calendar" ? 0 : (query.page - 1) * 20);
  const ids = rows.map((r) => r.id);
  const schedules =
    screen === "calendar" && ids.length
      ? await db
          .select({
            id: publishingJob.id,
            articleId: publishingJob.articleId,
            runAt: publishingJob.runAt,
            state: publishingJob.state,
            timeZone: publishingJob.timeZone,
          })
          .from(publishingJob)
          .where(
            and(
              inArray(publishingJob.articleId, ids),
              sql`${publishingJob.state} IN ('pending','running')`,
            ),
          )
          .limit(501)
      : [];
  const events =
    screen === "calendar"
      ? [
          ...schedules.map((job) => ({
            id: job.id,
            articleId: job.articleId,
            title: rows.find((r) => r.id === job.articleId)!.title,
            kind: "Publication",
            at: job.runAt.toISOString(),
            date: localDateTime(job.runAt, timeZone).slice(0, 10),
            status: job.state,
          })),
          ...rows
            .filter(
              (r) =>
                r.task?.deadline &&
                !["completed", "cancelled"].includes(r.task.status),
            )
            .map((r) => ({
              id: r.task!.id,
              articleId: r.id,
              title: r.title,
              kind: "Deadline",
              at: r.task!.deadline!.toISOString(),
              date: localDateTime(r.task!.deadline!, timeZone).slice(0, 10),
              status: r.task!.status,
            })),
        ]
      : [];
  return {
    ...base,
    total: Number(total),
    truncated: screen === "calendar" && rows.length > 500,
    rows: rows.slice(0, screen === "calendar" ? 500 : 20).map((r) => ({
      ...r,
      submittedAt: r.submittedAt?.toISOString() ?? null,
      updatedAt: r.updatedAt.toISOString(),
      task: r.task
        ? {
            ...r.task,
            deadline: r.task.deadline?.toISOString() ?? null,
            updatedAt: r.task.updatedAt.toISOString(),
          }
        : null,
    })),
    events: events.slice(0, 500),
    jobs: [],
    notices: [],
    heartbeat: [],
  };
}
const taskInput = z
  .object({
    articleId: z.uuid(),
    version: z.number().int().nonnegative(),
    writerId: z.uuid().nullable(),
    reviewerId: z.uuid().nullable(),
    collaborators: z
      .array(z.uuid())
      .max(10)
      .refine((ids) => new Set(ids).size === ids.length),
    description: z.string().trim().max(4000),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    status: z.enum(["open", "in-progress", "completed", "cancelled"]),
    deadlineLocal: z.string().max(16).default(""),
    timeZone: timeZoneSchema,
    fold: z.enum(["earlier", "later", "reject"]).default("reject"),
  })
  .strict();
export async function saveAssignment(headers: Headers, input: unknown) {
  const body = taskInput.parse(input);
  const initial = await getEditorialActor(headers);
  permit(initial, "tasks.assign");
  let deadline: Date | null = null;
  if (body.deadlineLocal)
    try {
      deadline = resolveLocalTime(body.deadlineLocal, body.timeZone, body.fold);
    } catch (error) {
      throw new EditorialError(
        400,
        "time",
        error instanceof Error ? error.message : "Invalid deadline",
      );
    }
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "tasks.assign");
    const [row] = await tx
      .select()
      .from(article)
      .where(eq(article.id, body.articleId))
      .for("update");
    assertReadArticle(actor, row);
    if (row.archivedAt || row.deletedAt)
      throw new EditorialError(
        409,
        "archived",
        "Restore this article before assigning work",
      );
    const [current] = await tx
      .select()
      .from(editorialTask)
      .where(eq(editorialTask.articleId, row.id))
      .for("update");
    if ((current?.version ?? 0) !== body.version)
      throw new EditorialError(
        409,
        "conflict",
        "This assignment changed; reload before saving",
      );
    const assignees = [
      ...new Set(
        [body.writerId, body.reviewerId, ...body.collaborators].filter(
          (v): v is string => Boolean(v),
        ),
      ),
    ];
    for (const id of assignees) {
      const [person] = await tx
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.id, id), eq(user.suspended, false)));
      const grants = await tx
        .select({ id: rolePermission.permissionId })
        .from(userRole)
        .innerJoin(rolePermission, eq(rolePermission.roleId, userRole.roleId))
        .where(eq(userRole.userId, id));
      const permissions = new Set(grants.map((g) => g.id));
      if (
        !person ||
        !permissions.has("studio.access") ||
        (id === body.writerId &&
          !permissions.has("articles.edit-own") &&
          !permissions.has("articles.edit-any")) ||
        (id === body.reviewerId && !permissions.has("articles.review"))
      )
        throw new EditorialError(
          400,
          "assignee",
          "Choose an active staff member with the required editorial permission",
        );
      const [{ total }] = await tx
        .select({ total: count() })
        .from(editorialTask)
        .where(
          and(
            sql`${editorialTask.status} IN ('open','in-progress')`,
            sql`(${editorialTask.writerId}=${id} OR ${editorialTask.reviewerId}=${id} OR ${editorialTask.collaborators} @> ${JSON.stringify([id])}::jsonb)`,
          ),
        );
      if (
        Number(total) >= 1000 &&
        (!current ||
          ![
            current.writerId,
            current.reviewerId,
            ...current.collaborators,
          ].includes(id))
      )
        throw new EditorialError(
          409,
          "capacity",
          "A staff member has reached 1000 active assignments",
        );
    }
    const values = {
      writerId: body.writerId,
      reviewerId: body.reviewerId,
      collaborators: body.collaborators,
      description: body.description,
      priority: body.priority,
      status: body.status,
      deadline,
      timeZone: body.timeZone,
      version: body.version + 1,
      updatedAt: new Date(),
    };
    const id = current?.id ?? randomUUID();
    if (current)
      await tx
        .update(editorialTask)
        .set(values)
        .where(eq(editorialTask.id, id));
    else
      await tx
        .insert(editorialTask)
        .values({ ...values, id, articleId: row.id });
    const state = await initializeWorkflow(tx, row.id);
    await tx
      .update(workflow)
      .set({
        reviewerId: body.reviewerId,
        version: state.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(workflow.articleId, row.id));
    await emitWorkflow(tx, row.id, "assignment-updated", actor.user.id, {
      recipients: assignees,
      note: body.description,
    });
    return { id };
  });
}
export async function personalWorkflow(headers: Headers, input: unknown) {
  const body = z
    .discriminatedUnion("action", [
      z
        .object({ action: z.literal("time-zone"), timeZone: timeZoneSchema })
        .strict(),
      z
        .object({
          action: z.literal("read-notification"),
          id: z.uuid().optional(),
          all: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          action: z.literal("task-status"),
          id: z.uuid(),
          version: z.number().int().positive(),
          status: z.enum(["open", "in-progress", "completed", "cancelled"]),
        })
        .strict(),
    ])
    .parse(input);
  const initial = await getEditorialActor(headers);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    if (body.action === "time-zone") {
      await tx
        .insert(staffPreference)
        .values({ userId: actor.user.id, timeZone: body.timeZone })
        .onConflictDoUpdate({
          target: staffPreference.userId,
          set: { timeZone: body.timeZone },
        });
      return { ok: true };
    }
    if (body.action === "read-notification") {
      if (!body.all && !body.id)
        throw new EditorialError(400, "notification", "Choose a notification");
      const rows = await tx
        .update(notification)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notification.userId, actor.user.id),
            body.all ? undefined : eq(notification.id, body.id!),
          ),
        )
        .returning({ id: notification.id });
      if (!body.all && !rows.length)
        throw new EditorialError(
          404,
          "notification",
          "Notification unavailable",
        );
      return { ok: true };
    }
    const [task] = await tx
      .select()
      .from(editorialTask)
      .where(eq(editorialTask.id, body.id))
      .for("update");
    if (
      !task ||
      (![task.writerId, task.reviewerId, ...task.collaborators].includes(
        actor.user.id,
      ) &&
        !actor.permissions.has("tasks.assign"))
    )
      throw new EditorialError(403, "task", "Assignment unavailable");
    const [row] = await tx
      .select()
      .from(article)
      .where(eq(article.id, task.articleId));
    assertReadArticle(actor, row);
    if (task.version !== body.version)
      throw new EditorialError(
        409,
        "conflict",
        "Assignment changed; reload before updating",
      );
    await tx
      .update(editorialTask)
      .set({
        status: body.status,
        version: task.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(editorialTask.id, task.id));
    await emitWorkflow(
      tx,
      task.articleId,
      "task-" + body.status,
      actor.user.id,
    );
    return { ok: true };
  });
}
