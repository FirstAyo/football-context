import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { user, session, userRole, rolePermission } from "../identity/schema";
import { requireStaff, AccessError } from "../identity/guards";
import type { EditorialDb } from "./db";
import type { Permission } from "../identity/permissions";
import { editorialDb } from "./db";
import { editorialTask } from "./workflow-schema";
export class EditorialError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export type EditorialActor = Awaited<ReturnType<typeof requireStaff>> & {
  assignments?: Map<string, boolean>;
};
async function assignmentAccess(tx: EditorialDb, userId: string) {
  const rows = await tx
    .select({
      articleId: editorialTask.articleId,
      writerId: editorialTask.writerId,
    })
    .from(editorialTask)
    .where(
      and(
        sql`${editorialTask.status} IN ('open','in-progress')`,
        sql`(${editorialTask.writerId}=${userId} OR ${editorialTask.reviewerId}=${userId} OR ${editorialTask.collaborators} @> ${JSON.stringify([userId])}::jsonb)`,
      ),
    )
    .limit(1000);
  return new Map(rows.map((r) => [r.articleId, r.writerId === userId]));
}
export const getEditorialActor = async (
  headers: Headers,
): Promise<EditorialActor> => {
  const actor = await requireStaff(headers);
  return {
    ...actor,
    assignments: await assignmentAccess(editorialDb, actor.user.id),
  };
};
export function permit(
  actor: { permissions: Set<string> },
  permission: Permission,
) {
  if (!actor.permissions.has(permission))
    throw new AccessError(403, "permission");
}
export const canReadArticle = (
  actor: {
    user: { id: string };
    permissions: Set<string>;
    assignments?: Map<string, boolean>;
  },
  row: { createdBy: string; id?: string },
) =>
  row.createdBy === actor.user.id ||
  actor.permissions.has("articles.read-any") ||
  Boolean(row.id && actor.assignments?.has(row.id));
export const canEditArticle = (
  actor: {
    user: { id: string };
    permissions: Set<string>;
    assignments?: Map<string, boolean>;
  },
  row: { createdBy: string; id?: string },
) =>
  actor.permissions.has("articles.edit-any") ||
  ((row.createdBy === actor.user.id ||
    Boolean(row.id && actor.assignments?.get(row.id))) &&
    actor.permissions.has("articles.edit-own"));
export function assertReadArticle(
  actor: EditorialActor,
  row: { createdBy: string; id?: string } | undefined,
) {
  if (!row || !canReadArticle(actor, row))
    throw new AccessError(403, "permission");
}
export async function lockActor(tx: EditorialDb, actor: EditorialActor) {
  // Coordinate identity mutations and owner policy without holding another pool connection.
  await tx.execute(sql`SELECT pg_advisory_xact_lock(740202)`);
  const [current] = await tx
    .select({ id: user.id })
    .from(user)
    .innerJoin(session, eq(session.userId, user.id))
    .where(
      and(
        eq(user.id, actor.user.id),
        eq(user.suspended, false),
        eq(session.id, actor.session.id),
        eq(session.mfaVerified, true),
        gt(session.expiresAt, new Date()),
      ),
    );
  if (!current) throw new AccessError(401, "session");
  const grants = await tx
    .select({ id: rolePermission.permissionId })
    .from(userRole)
    .innerJoin(rolePermission, eq(userRole.roleId, rolePermission.roleId))
    .where(eq(userRole.userId, actor.user.id));
  return {
    ...actor,
    permissions: new Set(grants.map((g) => g.id)),
    assignments: await assignmentAccess(tx, actor.user.id),
  };
}
export function safeEditorialError(error: unknown) {
  const cause =
    error && typeof error === "object" && "cause" in error
      ? error.cause
      : error;
  if (
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    cause.code === "23505"
  )
    return Response.json(
      {
        code: "duplicate",
        error:
          "A record already uses this name, slug or position. Choose another value, or merge duplicate tags.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  if (
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    cause.code === "23503"
  )
    return Response.json(
      {
        code: "reference",
        error:
          "This item is referenced by another record. Reassign it or archive it instead.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  if (error instanceof EditorialError)
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  return null;
}
