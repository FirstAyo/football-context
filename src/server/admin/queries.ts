import "server-only";
import { article } from "../editorial/schema";
import {
  workflow,
  editorialTask,
  publishingJob,
} from "../editorial/workflow-schema";
import { and, asc, desc, eq, gt, ilike, or, sql, count } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "../identity/db";
import {
  user,
  role,
  userRole,
  rolePermission,
  invitation,
  audit,
  session,
} from "../identity/schema";
import { requireStaff, AccessError } from "../identity/guards";
import { workspacePermissions } from "../../lib/admin-navigation";
import { permissions } from "../identity/permissions";

export const directoryQuery = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  status: z
    .enum([
      "all",
      "active",
      "suspended",
      "unverified",
      "pending",
      "accepted",
      "expired",
      "revoked",
    ])
    .default("all"),
  role: z.string().max(64).default(""),
  sort: z.enum(["newest", "oldest", "name", "email"]).default("newest"),
  event: z
    .string()
    .max(80)
    .regex(/^[a-zA-Z0-9._-]*$/)
    .default(""),
  from: z.union([z.iso.date(), z.literal("")]).default(""),
  to: z.union([z.iso.date(), z.literal("")]).default(""),
});
const pageSize = 20;
const iso = (value: Date) => value.toISOString();
const pattern = (value: string) => "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
export function sanitizedAuditMetadata(
  input: unknown,
): Record<string, string | number> {
  if (!input || typeof input !== "object") return {};
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(input)) {
    if (
      ["count", "affectedSessions"].includes(key) &&
      typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
    )
      result[key] = value;
    if (
      key === "resourceId" &&
      typeof value === "string" &&
      z.uuid().safeParse(value).success
    )
      result[key] = value;
  }
  return result;
}
async function queryWorkspace(
  headers: Headers,
  screen: string,
  input: unknown = {},
  detailId?: string,
) {
  const permission = workspacePermissions[screen];
  if (!permission) throw new AccessError(403, "permission");
  const actor = await requireStaff(headers, permission);
  const query = directoryQuery.parse(input);
  if (query.from && query.to && query.from > query.to)
    throw new Error("Invalid date range");
  const grantList = [...actor.permissions];
  const can = (permission: string) => actor.permissions.has(permission);
  const profile = {
    id: actor.user.id,
    name: actor.user.name,
    email: actor.user.email,
    roles: actor.roles.map((r) => r.name),
    mfa: actor.user.twoFactorEnabled,
    verified: actor.user.emailVerified,
    createdAt: iso(actor.user.createdAt),
  };
  const roleRows = ["staff", "roles", "invitations"].includes(screen)
    ? await db.select().from(role).orderBy(asc(role.name)).limit(200)
    : [];
  const grants = roleRows.length
    ? await db
        .select()
        .from(rolePermission)
        .where(
          sql`${rolePermission.roleId} IN (${sql.join(
            roleRows.map((r) => sql`${r.id}`),
            sql`,`,
          )})`,
        )
    : [];
  const assignmentCounts =
    screen === "roles"
      ? await db
          .select({ roleId: userRole.roleId, value: count() })
          .from(userRole)
          .groupBy(userRole.roleId)
      : [];
  const roles = roleRows.map((r) => ({
    ...r,
    permissions: grants
      .filter((g) => g.roleId === r.id)
      .map((g) => g.permissionId),
    assignments: Number(
      assignmentCounts.find((a) => a.roleId === r.id)?.value ?? 0,
    ),
  }));
  const assignableRoles = roles.filter(
    (r) =>
      (!r.permissions.includes("owners.manage") || can("owners.manage")) &&
      r.permissions.every(can),
  );
  const stats: { label: string; value: number; path: string }[] = [];
  if (screen === "home" && can("articles.read-any")) {
    const [counts] = await db
      .select({
        review: sql<number>`count(*) FILTER(WHERE ${workflow.state} IN ('submitted','reviewing'))::int`,
        published: sql<number>`count(*) FILTER(WHERE ${workflow.publishedId} IS NOT NULL)::int`,
      })
      .from(workflow)
      .innerJoin(article, eq(article.id, workflow.articleId))
      .where(
        sql`${article.archivedAt} IS NULL AND ${article.deletedAt} IS NULL`,
      );
    stats.push(
      { label: "Awaiting review", value: counts.review, path: "/review" },
      {
        label: "Published articles",
        value: counts.published,
        path: "/articles?status=all&availability=published",
      },
    );
    const [tasks] = await db
      .select({ value: count() })
      .from(editorialTask)
      .where(
        sql`${editorialTask.status} IN ('open','in-progress') AND ${editorialTask.deadline}<now()`,
      );
    stats.push({
      label: "Overdue assignments",
      value: Number(tasks.value),
      path: "/tasks?status=team&sort=deadline",
    });
    if (can("jobs.manage")) {
      const [jobs] = await db
        .select({ value: count() })
        .from(publishingJob)
        .where(eq(publishingJob.state, "failed"));
      stats.push({
        label: "Failed publication jobs",
        value: Number(jobs.value),
        path: "/publishing-jobs?status=failed",
      });
    }
  }
  if (screen === "home" && can("staff.roles")) {
    const rows = await db
      .select({
        total: count(),
        suspended: sql<number>`count(*) FILTER (WHERE ${user.suspended})::int`,
      })
      .from(user);
    stats.push(
      {
        label: "Active staff",
        value: Number(rows[0].total) - rows[0].suspended,
        path: "/staff?status=active",
      },
      {
        label: "Suspended accounts",
        value: rows[0].suspended,
        path: "/staff?status=suspended",
      },
    );
  }
  if (screen === "home" && can("staff.invite"))
    stats.push({
      label: "Pending invitations",
      value: Number(
        (
          await db
            .select({ value: count() })
            .from(invitation)
            .where(
              and(
                sql`${invitation.acceptedAt} IS NULL`,
                sql`${invitation.revokedAt} IS NULL`,
                gt(invitation.expiresAt, new Date()),
              ),
            )
        )[0].value,
      ),
      path: "/invitations?status=pending",
    });

  const staffRows: {
    id: string;
    name: string;
    email: string;
    status: string;
    verified: boolean;
    mfa: boolean;
    createdAt: string;
    updatedAt: string;
    roles: { id: string; name: string }[];
  }[] = [];
  let total = 0;
  if (screen === "staff") {
    if (detailId) z.uuid().parse(detailId);
    const where = and(
      detailId ? eq(user.id, detailId) : undefined,
      query.q
        ? or(
            ilike(user.name, pattern(query.q)),
            ilike(user.email, pattern(query.q)),
          )
        : undefined,
      query.status === "active"
        ? eq(user.suspended, false)
        : query.status === "suspended"
          ? eq(user.suspended, true)
          : query.status === "unverified"
            ? eq(user.emailVerified, false)
            : undefined,
      query.role
        ? sql`EXISTS (SELECT 1 FROM ${userRole} WHERE ${userRole.userId}=${user.id} AND ${userRole.roleId}=${query.role})`
        : undefined,
    );
    total = Number(
      (await db.select({ value: count() }).from(user).where(where))[0].value,
    );
    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        suspended: user.suspended,
        verified: user.emailVerified,
        mfa: user.twoFactorEnabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(where)
      .orderBy(
        query.sort === "name"
          ? asc(user.name)
          : query.sort === "email"
            ? asc(user.email)
            : query.sort === "oldest"
              ? asc(user.createdAt)
              : desc(user.createdAt),
        asc(user.id),
      )
      .limit(pageSize)
      .offset((query.page - 1) * pageSize);
    const assignments = rows.length
      ? await db
          .select({ userId: userRole.userId, id: role.id, name: role.name })
          .from(userRole)
          .innerJoin(role, eq(role.id, userRole.roleId))
          .where(
            sql`${userRole.userId} IN (${sql.join(
              rows.map((r) => sql`${r.id}`),
              sql`,`,
            )})`,
          )
      : [];
    for (const row of rows)
      staffRows.push({
        ...row,
        status: row.suspended
          ? "Suspended"
          : row.verified
            ? "Active"
            : "Unverified",
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
        roles: assignments
          .filter((r) => r.userId === row.id)
          .map((r) => ({ id: r.id, name: r.name })),
      });
  }
  const invitations: {
    id: string;
    email: string;
    roles: string[];
    status: string;
    createdAt: string;
    expiresAt: string;
  }[] = [];
  if (screen === "invitations") {
    const state = sql<string>`CASE WHEN ${invitation.acceptedAt} IS NOT NULL THEN 'accepted' WHEN ${invitation.revokedAt} IS NOT NULL THEN 'revoked' WHEN ${invitation.expiresAt} <= now() THEN 'expired' ELSE 'pending' END`;
    const where = and(
      query.q ? ilike(invitation.email, pattern(query.q)) : undefined,
      query.status !== "all" ? sql`${state}=${query.status}` : undefined,
    );
    total = Number(
      (await db.select({ value: count() }).from(invitation).where(where))[0]
        .value,
    );
    const rows = await db
      .select({
        id: invitation.id,
        email: invitation.email,
        roles: invitation.roles,
        status: state,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
      })
      .from(invitation)
      .where(where)
      .orderBy(
        query.sort === "oldest"
          ? asc(invitation.createdAt)
          : query.sort === "email"
            ? asc(invitation.email)
            : desc(invitation.createdAt),
        asc(invitation.id),
      )
      .limit(pageSize)
      .offset((query.page - 1) * pageSize);
    invitations.push(
      ...rows.map((r) => ({
        ...r,
        createdAt: iso(r.createdAt),
        expiresAt: iso(r.expiresAt),
      })),
    );
  }
  const activity: {
    id: string;
    event: string;
    actor: string;
    subject: string;
    createdAt: string;
    metadata: Record<string, string | number>;
  }[] = [];
  if ((screen === "home" || screen === "audit") && can("audit.read")) {
    const actorUser = alias(user, "audit_actor");
    const subjectUser = alias(user, "audit_subject");
    const where =
      screen === "audit"
        ? and(
            query.event ? eq(audit.event, query.event) : undefined,
            query.q
              ? or(
                  ilike(audit.event, pattern(query.q)),
                  ilike(actorUser.name, pattern(query.q)),
                  ilike(subjectUser.name, pattern(query.q)),
                )
              : undefined,
            query.from
              ? sql`${audit.createdAt} >= ${query.from}::date`
              : undefined,
            query.to
              ? sql`${audit.createdAt} < ${query.to}::date + INTERVAL '1 day'`
              : undefined,
          )
        : undefined;
    if (screen === "audit")
      total = Number(
        (
          await db
            .select({ value: count() })
            .from(audit)
            .leftJoin(actorUser, eq(audit.actorId, actorUser.id))
            .leftJoin(subjectUser, eq(audit.subjectId, subjectUser.id))
            .where(where)
        )[0].value,
      );
    const rows = await db
      .select({
        id: audit.id,
        event: audit.event,
        actor: actorUser.name,
        subject: subjectUser.name,
        createdAt: audit.createdAt,
        metadata: audit.metadata,
      })
      .from(audit)
      .leftJoin(actorUser, eq(audit.actorId, actorUser.id))
      .leftJoin(subjectUser, eq(audit.subjectId, subjectUser.id))
      .where(where)
      .orderBy(desc(audit.createdAt), desc(audit.id))
      .limit(screen === "home" ? 6 : pageSize)
      .offset(screen === "home" ? 0 : (query.page - 1) * pageSize);
    activity.push(
      ...rows.map((r) => ({
        ...r,
        actor: r.actor ?? "System",
        subject: r.subject ?? "—",
        createdAt: iso(r.createdAt),
        metadata: sanitizedAuditMetadata(r.metadata),
      })),
    );
  }
  const sessions =
    screen === "account"
      ? (
          await db
            .select({
              id: session.id,
              createdAt: session.createdAt,
              expiresAt: session.expiresAt,
              userAgent: session.userAgent,
            })
            .from(session)
            .where(
              and(
                eq(session.userId, actor.user.id),
                gt(session.expiresAt, new Date()),
              ),
            )
            .orderBy(desc(session.createdAt))
            .limit(50)
        ).map((r) => ({
          id: r.id,
          current: r.id === actor.session.id,
          createdAt: iso(r.createdAt),
          expiresAt: iso(r.expiresAt),
          device: r.userAgent?.slice(0, 180) || "Unknown device",
        }))
      : [];
  return {
    screen,
    detailId,
    profile,
    permissions: grantList,
    permissionCatalog: Object.entries(permissions).map(([id, description]) => ({
      id,
      description,
    })),
    query,
    pageSize,
    total,
    roles,
    assignableRoles,
    stats,
    staff: staffRows,
    invitations,
    activity,
    sessions,
  };
}
export async function loadWorkspace(
  headers: Headers,
  screen: string,
  input: unknown = {},
  detailId?: string,
) {
  try {
    return await queryWorkspace(headers, screen, input, detailId);
  } catch (error) {
    if (error instanceof AccessError) throw error;
    throw new Error("Workspace unavailable. Check filters or try again.");
  }
}
export type WorkspaceData = Awaited<ReturnType<typeof loadWorkspace>>;
