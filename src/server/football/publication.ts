import "server-only";
import { and, eq } from "drizzle-orm";
import type { EditorialDb } from "../editorial/db";
import {
  publicationHub,
  publicationSection,
  publicationFixture,
  primarySelection,
  hubSection,
} from "./schema";
import { articleRevision } from "../editorial/schema";
import { user, userRole, rolePermission } from "../identity/schema";
import type { PublishedFootball } from "../../lib/football/contracts";
import { recordAudit } from "../identity/audit";
export async function activateFootball(
  tx: EditorialDb,
  publicationId: string,
  articleId: string,
  revisionId: string,
  football?: PublishedFootball,
) {
  if (!football) return;
  const hubs = [...football.competitions, ...football.teams];
  if (hubs.length) {
    await tx
      .insert(publicationHub)
      .values(hubs.map((item) => ({ publicationId, hubId: item.id })));
    await tx.insert(publicationSection).values(
      hubs.flatMap((item) =>
        item.sections.map((sectionKey) => ({
          publicationId,
          hubId: item.id,
          sectionKey,
        })),
      ),
    );
  }
  if (football.fixtures.length)
    await tx.insert(publicationFixture).values(
      football.fixtures.map((item) => ({
        publicationId,
        fixtureId: item.id,
        type: item.type,
      })),
    );
  const pending = await tx
    .select()
    .from(primarySelection)
    .where(eq(primarySelection.pendingArticleId, articleId))
    .for("update");
  if (!pending.length) return;
  const [revision] = await tx
    .select({ version: articleRevision.version })
    .from(articleRevision)
    .where(eq(articleRevision.id, revisionId));
  for (const selection of pending) {
    if (selection.pendingVersion !== revision.version || !selection.pendingBy)
      continue;
    const [curator] = await tx
      .select({
        suspended: user.suspended,
        verified: user.emailVerified,
        mfa: user.twoFactorEnabled,
      })
      .from(user)
      .where(eq(user.id, selection.pendingBy));
    const allowed = await tx
      .select({ permission: rolePermission.permissionId })
      .from(userRole)
      .innerJoin(rolePermission, eq(rolePermission.roleId, userRole.roleId))
      .where(
        and(
          eq(userRole.userId, selection.pendingBy),
          eq(rolePermission.permissionId, "placements.manage"),
        ),
      )
      .limit(1);
    if (
      !curator ||
      curator.suspended ||
      !curator.verified ||
      !curator.mfa ||
      !allowed.length
    )
      continue;
    const appropriate = selection.hubId
      ? hubs.some(
          (h) => h.id === selection.hubId && h.sections.includes("about"),
        )
      : football.fixtures.some(
          (f) =>
            f.id === selection.fixtureId && f.type === "pre-match-analysis",
        );
    if (!appropriate) continue;
    if (selection.hubId) {
      const [about] = await tx
        .select()
        .from(hubSection)
        .where(
          and(
            eq(hubSection.hubId, selection.hubId),
            eq(hubSection.key, "about"),
            eq(hubSection.enabled, true),
          ),
        );
      if (!about) continue;
    }
    await tx
      .update(primarySelection)
      .set({
        articleId,
        pendingArticleId: null,
        pendingVersion: null,
        pendingBy: null,
        version: selection.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(primarySelection.id, selection.id));
    await recordAudit(
      "football.primary_activated",
      null,
      null,
      tx,
      selection.id,
    );
  }
}
export const footballPublicationTables = [
  publicationHub,
  publicationSection,
  publicationFixture,
] as const;
