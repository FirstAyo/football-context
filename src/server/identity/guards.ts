import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { getAuth } from "./auth";
import { db, type IdentityDb } from "./db";
import { user, role, userRole, rolePermission, session } from "./schema";
import {
  BoundaryError,
  classifyRequest,
  requireAdminOrigin,
  rejectDuplicateSessionCookies,
} from "../host-policy";
import { identityConfig } from "../../lib/identity-config";
import type { Permission } from "./permissions";

export class AccessError extends Error {
  constructor(
    public status: 401 | 403,
    public code: "session" | "suspended" | "permission" | "mfa" | "mfa-enroll",
  ) {
    super("Access denied");
  }
}
export async function staffPrivileges(
  userId: string,
  database: IdentityDb = db,
) {
  const roles = await database
    .select({ id: role.id, name: role.name, privileged: role.privileged })
    .from(userRole)
    .innerJoin(role, eq(role.id, userRole.roleId))
    .where(eq(userRole.userId, userId));
  const grants = await database
    .select({ id: rolePermission.permissionId })
    .from(userRole)
    .innerJoin(rolePermission, eq(userRole.roleId, rolePermission.roleId))
    .where(eq(userRole.userId, userId));
  return { roles, permissions: new Set(grants.map((g) => g.id)) };
}
export async function requireStaff(
  headers: Headers,
  permission: Permission = "studio.access",
  allowEnrollment = false,
) {
  try {
    const config = identityConfig();
    const surface = classifyRequest(
      headers,
      headers.get("x-identity-path") ??
        (config.mode === "host" ? "/" : "/admin"),
    );
    if (surface !== "admin") throw new BoundaryError();
    rejectDuplicateSessionCookies(headers);
    const current = await getAuth().api.getSession({
      headers,
      query: { disableCookieCache: true },
    });
    if (!current) throw new AccessError(401, "session");
    const [liveSession] = await db
      .select()
      .from(session)
      .where(
        and(
          eq(session.id, current.session.id),
          eq(session.userId, current.user.id),
          gt(session.expiresAt, new Date()),
        ),
      );
    if (!liveSession) throw new AccessError(401, "session");
    const [staff] = await db
      .select()
      .from(user)
      .where(eq(user.id, current.user.id));
    if (!staff || staff.suspended) throw new AccessError(403, "suspended");
    const privileges = await staffPrivileges(staff.id);
    if (!privileges.permissions.has(permission))
      throw new AccessError(403, "permission");
    if (
      !allowEnrollment &&
      privileges.roles.some((r) => r.privileged) &&
      (!staff.twoFactorEnabled || !liveSession.mfaVerified)
    )
      throw new AccessError(403, staff.twoFactorEnabled ? "mfa" : "mfa-enroll");
    return { user: staff, session: current.session, ...privileges };
  } catch (error) {
    if (error instanceof AccessError || error instanceof BoundaryError)
      throw error;
    // Database adapter errors can contain query values. Never let those reach
    // framework error logging from a server-rendered page.
    throw new Error("Identity service unavailable");
  }
}
export async function requireMutation(
  headers: Headers,
  permission: Permission,
) {
  requireAdminOrigin(headers);
  return requireStaff(headers, permission);
}
