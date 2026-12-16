import "server-only";
import { randomUUID } from "node:crypto";
import { db, type IdentityDb } from "./db";
import { audit } from "./schema";
import { z } from "zod";

export async function recordAudit(
  event: string,
  actorId: string | null = null,
  subjectId: string | null = null,
  database: Pick<IdentityDb, "insert"> = db,
  resourceId?: string,
) {
  // Callers supply fixed event names and identifiers only. No request bodies/tokens.
  await database.insert(audit).values({
    id: randomUUID(),
    event,
    actorId,
    subjectId,
    metadata: resourceId ? { resourceId: z.uuid().parse(resourceId) } : {},
  });
}
