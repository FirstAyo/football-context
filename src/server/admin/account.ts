import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../identity/db";
import { session, verification } from "../identity/schema";
import { getAuth } from "../identity/auth";
import { requireMutation, requireStaff, AccessError } from "../identity/guards";
import { recordAudit } from "../identity/audit";

export async function requireRecentStaff(headers: Headers) {
  const actor = await requireStaff(headers);
  if (Date.now() - new Date(actor.session.createdAt).getTime() > 15 * 60 * 1000)
    throw new AccessError(401, "session");
  return actor;
}
export async function manageAccount(headers: Headers, input: unknown) {
  const actor = await requireMutation(headers, "studio.access");
  const body = z
    .discriminatedUnion("action", [
      z
        .object({
          action: z.literal("profile"),
          name: z.string().trim().min(2).max(80),
        })
        .strict(),
      z.object({ action: z.literal("revoke-session"), id: z.uuid() }).strict(),
      z.object({ action: z.literal("revoke-others") }).strict(),
    ])
    .parse(input);
  if (body.action === "profile") {
    await getAuth().api.updateUser({ headers, body: { name: body.name } });
    await recordAudit("profile.updated", actor.user.id, actor.user.id);
  } else {
    await requireRecentStaff(headers);
    if (body.action === "revoke-others") {
      await getAuth().api.revokeOtherSessions({ headers });
    } else {
      const [target] = await db
        .select({ token: session.token })
        .from(session)
        .where(and(eq(session.id, body.id), eq(session.userId, actor.user.id)));
      if (!target || body.id === actor.session.id)
        throw new AccessError(403, "permission");
      await getAuth().api.revokeSession({
        headers,
        body: { token: target.token },
      });
    }
    await db.delete(verification).where(eq(verification.value, actor.user.id));
    await recordAudit("account.sessions_revoked", actor.user.id, actor.user.id);
  }
}
