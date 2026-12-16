import { z } from "zod";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { requireMutation } from "@/server/identity/guards";
import {
  createInvitation,
  setStaffRoles,
  setSuspended,
  revokeStaffSessions,
  createCustomRole,
  manageInvitation,
  manageCustomRole,
} from "@/server/identity/staff";
const payload = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("invite"),
      email: z.email(),
      roles: z.array(z.string()).min(1).max(8),
    })
    .strict(),
  z
    .object({
      action: z.literal("roles"),
      userId: z.uuid(),
      roles: z.array(z.string()).min(1).max(8),
    })
    .strict(),
  z
    .object({
      action: z.literal("suspend"),
      userId: z.uuid(),
      suspended: z.boolean(),
    })
    .strict(),
  z.object({ action: z.literal("revoke"), userId: z.uuid() }).strict(),
  z
    .object({
      action: z.literal("create-role"),
      name: z.string().max(64),
      description: z.string().max(240).optional(),
      permissions: z.array(z.string()).max(32),
    })
    .strict(),
  z
    .object({
      action: z.literal("invitation"),
      id: z.uuid(),
      operation: z.enum(["resend", "revoke"]),
    })
    .strict(),
  z
    .object({
      action: z.literal("update-role"),
      id: z.uuid(),
      name: z.string().max(64),
      description: z.string().max(240),
      permissions: z.array(z.string()).max(32),
    })
    .strict(),
  z.object({ action: z.literal("delete-role"), id: z.uuid() }).strict(),
]);
export async function POST(request: Request) {
  try {
    await adminRequest(request);
    const body = payload.parse(await readBody(request));
    const permission = {
      invite: "staff.invite",
      roles: "staff.roles",
      suspend: "staff.suspend",
      revoke: "staff.revoke",
      "create-role": "roles.manage",
      "update-role": "roles.manage",
      "delete-role": "roles.manage",
      invitation: "staff.invite",
    } as const;
    const actor = await requireMutation(
      request.headers,
      permission[body.action],
    );
    switch (body.action) {
      case "invite":
        await createInvitation(body.email, body.roles, actor.user.id);
        break;
      case "roles":
        await setStaffRoles(actor.user.id, body.userId, body.roles);
        break;
      case "suspend":
        await setSuspended(actor.user.id, body.userId, body.suspended);
        break;
      case "revoke":
        await revokeStaffSessions(actor.user.id, body.userId);
        break;
      case "create-role":
        await createCustomRole(actor.user.id, {
          name: body.name,
          description: body.description,
          permissions: body.permissions,
        });
        break;
      case "invitation":
        await manageInvitation(actor.user.id, body.id, body.operation);
        break;
      case "update-role":
        await manageCustomRole(actor.user.id, body.id, {
          action: "update",
          name: body.name,
          description: body.description,
          permissions: body.permissions,
        });
        break;
      case "delete-role":
        await manageCustomRole(actor.user.id, body.id, { action: "delete" });
        break;
    }
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
