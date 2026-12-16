import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { EditorialDb } from "./db";
import { workflowEvent, notification, editorialTask } from "./workflow-schema";
import { article } from "./schema";
import { recordAudit } from "../identity/audit";
export async function emitWorkflow(
  tx: EditorialDb,
  articleId: string,
  kind: string,
  actorId: string | null,
  options: {
    revisionId?: string | null;
    note?: string;
    jobId?: string | null;
    recipients?: string[];
    notify?: boolean;
    now?: Date;
  } = {},
) {
  const id = randomUUID();
  await tx.insert(workflowEvent).values({
    id,
    articleId,
    kind,
    actorId,
    revisionId: options.revisionId,
    note: options.note ?? "",
    jobId: options.jobId,
    createdAt: options.now ?? new Date(),
  });
  const [row] = await tx
    .select({ createdBy: article.createdBy })
    .from(article)
    .where(eq(article.id, articleId));
  const [task] = await tx
    .select()
    .from(editorialTask)
    .where(eq(editorialTask.articleId, articleId));
  const recipients = [
    ...new Set(
      [
        row.createdBy,
        task?.writerId,
        task?.reviewerId,
        ...(task?.collaborators ?? []),
        ...(options.recipients ?? []),
      ].filter((v): v is string => Boolean(v) && v !== actorId),
    ),
  ];
  if (options.notify !== false && recipients.length)
    await tx
      .insert(notification)
      .values(
        recipients.map((userId) => ({
          id: randomUUID(),
          userId,
          articleId,
          eventId: id,
          kind,
        })),
      )
      .onConflictDoNothing();
  await recordAudit("editorial." + kind, actorId, null, tx, id);
  return id;
}
