import "server-only";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { and, eq, sql, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db, type IdentityDb } from "./db";
import {
  user,
  role,
  userRole,
  rolePermission,
  invitation,
  session,
  setup,
  verification,
} from "./schema";
import { makeAuth, provisioning, sendVerification } from "./auth";
import { recordAudit } from "./audit";
import { staffPrivileges, AccessError } from "./guards";
import { adminURL } from "../../lib/identity-config";
import { sendIdentityEmail } from "./email";
import { permissions, type Permission } from "./permissions";

export const credentials = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z.string().min(14).max(128),
  })
  .strict();
const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const rolesSchema = z
  .array(z.string().min(1).max(64))
  .min(1)
  .max(8)
  .refine((v) => new Set(v).size === v.length);
const lock = (database: IdentityDb) =>
  database.execute(sql`SELECT pg_advisory_xact_lock(740202)`);

async function activePrivileges(actorId: string, database: IdentityDb) {
  const [actor] = await database
    .select()
    .from(user)
    .where(eq(user.id, actorId));
  if (!actor || actor.suspended) throw new AccessError(403, "permission");
  return staffPrivileges(actorId, database);
}

async function assertAssignment(
  actorId: string,
  roles: string[],
  database: IdentityDb,
) {
  const [actor] = await database
    .select()
    .from(user)
    .where(eq(user.id, actorId));
  const privileges = await staffPrivileges(actorId, database);
  if (!actor || actor.suspended || !privileges.permissions.has("staff.roles"))
    throw new AccessError(403, "permission");
  if (roles.includes("owner") && !privileges.permissions.has("owners.manage"))
    throw new AccessError(403, "permission");
  for (const id of roles) {
    const [target] = await database.select().from(role).where(eq(role.id, id));
    if (!target) throw new AccessError(403, "permission");
    const grants = await database
      .select()
      .from(rolePermission)
      .where(eq(rolePermission.roleId, id));
    if (grants.some((g) => !privileges.permissions.has(g.permissionId)))
      throw new AccessError(403, "permission");
  }
}

export async function bootstrapOwner(input: unknown) {
  const body = credentials.parse(input);
  const created = await db.transaction(async (tx) => {
    await lock(tx);
    if (
      (await tx.select().from(setup)).length ||
      (await tx.select().from(user).limit(1)).length
    )
      throw new Error("Owner setup already completed or staff already exist");
    const result = await provisioning.run(true, () =>
      makeAuth(tx).api.signUpEmail({ body }),
    );
    if (!result.user) throw new Error("Owner creation failed");
    await tx
      .insert(userRole)
      .values({ userId: result.user.id, roleId: "owner" });
    await tx.insert(setup).values({ id: 1, ownerId: result.user.id });
    await recordAudit("owner.bootstrapped", result.user.id, result.user.id, tx);
    return { id: result.user.id, email: result.user.email };
  });
  await sendVerification(created.email);
  return { id: created.id };
}

export async function createInvitation(
  emailInput: unknown,
  rolesInput: unknown,
  actorId: string | null,
) {
  const email = z.email().max(254).parse(emailInput).toLowerCase();
  const roles = rolesSchema.parse(rolesInput);
  const token = randomBytes(32).toString("hex");
  const invitationId = randomUUID();
  await db.transaction(async (tx) => {
    await lock(tx);
    if (!(await tx.select().from(setup).limit(1)).length)
      throw new Error("Owner setup is required before staff invitations");
    if (actorId !== null) {
      z.uuid().parse(actorId);
      const grants = await staffPrivileges(actorId, tx);
      if (!grants.permissions.has("staff.invite"))
        throw new AccessError(403, "permission");
      await assertAssignment(actorId, roles, tx);
    } else {
      const privilege = await tx.execute<{ allowed: boolean }>(
        sql`SELECT has_table_privilege(current_user, 'public.staff_setup', 'INSERT') AS allowed`,
      );
      if (!privilege.rows[0]?.allowed) throw new AccessError(403, "permission");
      for (const id of roles)
        if (!(await tx.select().from(role).where(eq(role.id, id))).length)
          throw new Error("Unknown role");
    }
    if ((await tx.select().from(user).where(eq(user.email, email))).length)
      throw new Error("Account already exists");
    await tx
      .update(invitation)
      .set({ expiresAt: new Date(), revokedAt: new Date() })
      .where(
        and(
          eq(invitation.email, email),
          sql`${invitation.acceptedAt} IS NULL`,
          sql`${invitation.revokedAt} IS NULL`,
        ),
      );
    await tx.insert(invitation).values({
      id: invitationId,
      email,
      roles,
      tokenHash: hashToken(token),
      createdBy: actorId,
      expiresAt: new Date(Date.now() + 48 * 3600000),
    });
    await recordAudit("invitation.created", actorId, null, tx, invitationId);
  });
  await sendIdentityEmail(
    email,
    "Your editorial studio invitation",
    `You have been invited to join the editorial studio. This invitation expires in 48 hours and can be used once.\n${adminURL("/accept-invitation")}#token=${token}`,
  );
}

export async function acceptInvitation(input: unknown) {
  const body = credentials
    .omit({ email: true })
    .extend({ token: tokenSchema })
    .parse(input);
  const email = await db.transaction(async (tx) => {
    await lock(tx);
    const [invite] = await tx
      .select()
      .from(invitation)
      .where(eq(invitation.tokenHash, hashToken(body.token)))
      .for("update");
    if (
      !invite ||
      invite.acceptedAt ||
      invite.revokedAt ||
      invite.expiresAt <= new Date()
    )
      throw new Error("Invalid or expired invitation");
    if (invite.createdBy)
      await assertAssignment(invite.createdBy, invite.roles, tx);
    const result = await provisioning.run(true, () =>
      makeAuth(tx).api.signUpEmail({
        body: { name: body.name, password: body.password, email: invite.email },
      }),
    );
    if (!result.user) throw new Error("Unable to create staff account");
    await tx
      .insert(userRole)
      .values(
        invite.roles.map((roleId) => ({ roleId, userId: result.user.id })),
      );
    await tx
      .update(invitation)
      .set({ acceptedAt: new Date() })
      .where(eq(invitation.id, invite.id));
    await recordAudit(
      "invitation.accepted",
      result.user.id,
      result.user.id,
      tx,
    );
    return invite.email;
  });
  await sendVerification(email);
}

async function protectOwner(
  targetId: string,
  removing: boolean,
  database: IdentityDb,
) {
  if (!removing) return;
  const owners = await database
    .select({
      id: user.id,
      verified: user.emailVerified,
      mfa: user.twoFactorEnabled,
    })
    .from(userRole)
    .innerJoin(user, eq(user.id, userRole.userId))
    .where(and(eq(userRole.roleId, "owner"), eq(user.suspended, false)));
  if (
    owners.some((o) => o.id === targetId) &&
    !owners.some((o) => o.id !== targetId && o.verified && o.mfa)
  )
    throw new AccessError(403, "permission");
}

export async function setStaffRoles(
  actorId: string,
  targetId: string,
  rolesInput: unknown,
) {
  const roles = rolesSchema.parse(rolesInput);
  await db.transaction(async (tx) => {
    await lock(tx);
    await assertAssignment(actorId, roles, tx);
    const target = await staffPrivileges(targetId, tx);
    const actor = await staffPrivileges(actorId, tx);
    if (
      target.roles.some((r) => r.id === "owner") &&
      !actor.permissions.has("owners.manage")
    )
      throw new AccessError(403, "permission");
    await protectOwner(targetId, !roles.includes("owner"), tx);
    await tx
      .insert(userRole)
      .values(roles.map((roleId) => ({ userId: targetId, roleId })))
      .onConflictDoNothing();
    await tx
      .delete(userRole)
      .where(
        and(eq(userRole.userId, targetId), notInArray(userRole.roleId, roles)),
      );
    await tx.delete(session).where(eq(session.userId, targetId));
    await tx.delete(verification).where(eq(verification.value, targetId));
    await recordAudit("roles.changed", actorId, targetId, tx);
    await recordAudit("session.revoked", actorId, targetId, tx);
  });
}

export async function setSuspended(
  actorId: string,
  targetId: string,
  suspended: boolean,
) {
  await db.transaction(async (tx) => {
    await lock(tx);
    const actor = await activePrivileges(actorId, tx);
    const target = await staffPrivileges(targetId, tx);
    if (
      !actor.permissions.has("staff.suspend") ||
      (target.roles.some((r) => r.id === "owner") &&
        !actor.permissions.has("owners.manage"))
    )
      throw new AccessError(403, "permission");
    await protectOwner(targetId, suspended, tx);
    await tx
      .update(user)
      .set({ suspended, updatedAt: new Date() })
      .where(eq(user.id, targetId));
    await tx.delete(session).where(eq(session.userId, targetId));
    await tx.delete(verification).where(eq(verification.value, targetId));
    await recordAudit(
      suspended ? "staff.suspended" : "staff.reactivated",
      actorId,
      targetId,
      tx,
    );
    await recordAudit("session.revoked", actorId, targetId, tx);
  });
}

export async function revokeStaffSessions(actorId: string, targetId: string) {
  await db.transaction(async (tx) => {
    await lock(tx);
    const actor = await activePrivileges(actorId, tx);
    const target = await staffPrivileges(targetId, tx);
    if (
      !actor.permissions.has("staff.revoke") ||
      (target.roles.some((r) => r.id === "owner") &&
        !actor.permissions.has("owners.manage"))
    )
      throw new AccessError(403, "permission");
    await tx.delete(session).where(eq(session.userId, targetId));
    await tx.delete(verification).where(eq(verification.value, targetId));
    await recordAudit("session.revoked", actorId, targetId, tx);
  });
}

export async function createCustomRole(actorId: string, input: unknown) {
  const body = z
    .object({
      name: z.string().trim().min(2).max(64),
      description: z.string().trim().max(240).default(""),
      permissions: z
        .array(
          z.enum(Object.keys(permissions) as [Permission, ...Permission[]]),
        )
        .min(1)
        .max(64),
    })
    .strict()
    .parse(input);
  await db.transaction(async (tx) => {
    await lock(tx);
    const actor = await activePrivileges(actorId, tx);
    if (
      !actor.permissions.has("roles.manage") ||
      body.permissions.some((p) => !actor.permissions.has(p))
    )
      throw new AccessError(403, "permission");
    if (!body.permissions.includes("studio.access"))
      throw new Error("A staff role requires studio access");
    const count = await tx.execute<{ total: number }>(
      sql`SELECT count(*)::int AS total FROM staff_role`,
    );
    if (count.rows[0].total >= 200) throw new Error("Role limit reached");
    const id = randomUUID();
    await tx
      .insert(role)
      .values({
        id,
        name: body.name,
        description: body.description,
        system: false,
        privileged: true,
      });
    await tx.insert(rolePermission).values(
      [...new Set(body.permissions)].map((permissionId) => ({
        roleId: id,
        permissionId,
      })),
    );
    await recordAudit("role.created", actorId, null, tx, id);
  });
}

export async function manageInvitation(
  actorId: string,
  id: string,
  action: "resend" | "revoke",
) {
  z.uuid().parse(id);
  // Rotate in the same transaction as retiring the old token. Delivery occurs
  // after commit; a failed delivery can safely be retried with another rotation.
  const token = randomBytes(32).toString("hex");
  const email = await db.transaction(async (tx) => {
    await lock(tx);
    const actor = await activePrivileges(actorId, tx);
    if (!actor.permissions.has("staff.invite"))
      throw new AccessError(403, "permission");
    const [invite] = await tx
      .select()
      .from(invitation)
      .where(eq(invitation.id, id))
      .for("update");
    if (!invite || invite.acceptedAt || invite.revokedAt)
      throw new Error("Invitation unavailable");
    await assertAssignment(actorId, invite.roles, tx);
    if (action === "resend") {
      await tx
        .update(invitation)
        .set({
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 48 * 3600000),
        })
        .where(eq(invitation.id, id));
    } else {
      await tx
        .update(invitation)
        .set({ revokedAt: new Date() })
        .where(eq(invitation.id, id));
    }
    await recordAudit(
      action === "resend" ? "invitation.resent" : "invitation.revoked",
      actorId,
      null,
      tx,
      id,
    );
    return invite.email;
  });
  if (action === "resend")
    await sendIdentityEmail(
      email,
      "Your editorial studio invitation",
      `Your replacement invitation expires in 48 hours. Previous links no longer work.\n${adminURL("/accept-invitation")}#token=${token}`,
    );
}

export async function manageCustomRole(
  actorId: string,
  id: string,
  input: unknown,
) {
  z.uuid().parse(id);
  const body = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("delete") }).strict(),
      z
        .object({
          action: z.literal("update"),
          name: z.string().trim().min(2).max(64),
          description: z.string().trim().max(240),
          permissions: z
            .array(
              z.enum(Object.keys(permissions) as [Permission, ...Permission[]]),
            )
            .min(1)
            .max(64),
        })
        .strict(),
    ])
    .parse(input);
  if (body.action === "update" && !body.permissions.includes("studio.access"))
    throw new Error("A staff role requires studio access");
  await db.transaction(async (tx) => {
    await lock(tx);
    const actor = await activePrivileges(actorId, tx);
    const [target] = await tx.select().from(role).where(eq(role.id, id));
    const existing = await tx
      .select()
      .from(rolePermission)
      .where(eq(rolePermission.roleId, id));
    if (
      !target ||
      target.system ||
      !actor.permissions.has("roles.manage") ||
      existing.some((p) => !actor.permissions.has(p.permissionId)) ||
      (body.action === "update" &&
        body.permissions.some((p) => !actor.permissions.has(p)))
    )
      throw new AccessError(403, "permission");
    const assigned = await tx
      .select()
      .from(userRole)
      .where(eq(userRole.roleId, id));
    if (body.action === "delete") {
      if (assigned.length) throw new Error("Assigned role cannot be deleted");
      await tx.delete(rolePermission).where(eq(rolePermission.roleId, id));
      await tx.delete(role).where(eq(role.id, id));
    } else {
      await tx
        .update(role)
        .set({ name: body.name, description: body.description })
        .where(eq(role.id, id));
      await tx.delete(rolePermission).where(eq(rolePermission.roleId, id));
      await tx
        .insert(rolePermission)
        .values(
          [...new Set(body.permissions)].map((permissionId) => ({
            roleId: id,
            permissionId,
          })),
        );
      for (const assignment of assigned) {
        await tx.delete(session).where(eq(session.userId, assignment.userId));
        await tx
          .delete(verification)
          .where(eq(verification.value, assignment.userId));
      }
    }
    await recordAudit(
      body.action === "delete" ? "role.deleted" : "role.updated",
      actorId,
      null,
      tx,
      id,
    );
  });
}
