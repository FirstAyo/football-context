import { z } from "zod";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import {
  safeEditorialError,
  getEditorialActor,
} from "@/server/editorial/policy";
import { workflowDetails, workflowMutation } from "@/server/editorial/workflow";
import {
  workflowWorkspace,
  saveAssignment,
  personalWorkflow,
} from "@/server/editorial/workspace";
import { editorialDb } from "@/server/editorial/db";
import { notification } from "@/server/editorial/workflow-schema";
import { and, eq, sql, count } from "drizzle-orm";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ operation: string[] }> };
const json = (value: unknown) =>
  Response.json(value, { headers: { "Cache-Control": "no-store" } });
export async function GET(request: Request, context: Context) {
  try {
    await adminRequest(request, 120);
    const parts = (await context.params).operation;
    const query = Object.fromEntries(new URL(request.url).searchParams);
    if (parts[0] === "articles" && parts.length === 2)
      return json(await workflowDetails(request.headers, parts[1]));
    if (parts[0] === "workspace" && parts.length === 1) {
      const screen = z
        .enum(["review", "calendar", "tasks", "jobs", "notifications"])
        .parse(query.screen);
      return json(await workflowWorkspace(request.headers, screen, query));
    }
    if (parts[0] === "unread" && parts.length === 1) {
      const actor = await getEditorialActor(request.headers);
      const [row] = await editorialDb
        .select({ total: count() })
        .from(notification)
        .where(
          and(
            eq(notification.userId, actor.user.id),
            sql`${notification.readAt} IS NULL`,
          ),
        );
      return json({ unread: Number(row.total) });
    }
    return new Response(null, { status: 404 });
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    await adminRequest(request);
    const parts = (await context.params).operation;
    const body = await readBody(request, 32768);
    if (parts.length !== 1) return new Response(null, { status: 404 });
    if (parts[0] === "actions")
      return json(await workflowMutation(request.headers, body));
    if (parts[0] === "assignments")
      return json(await saveAssignment(request.headers, body));
    if (parts[0] === "personal")
      return json(await personalWorkflow(request.headers, body));
    if (parts[0] === "bulk") {
      const input = z
        .object({
          action: z.enum(["submit", "withdraw", "unpublish"]),
          items: z
            .array(
              z.object({
                articleId: z.uuid(),
                articleVersion: z.number().int().positive(),
                workflowVersion: z.number().int().nonnegative(),
              }),
            )
            .min(1)
            .max(20),
        })
        .strict()
        .parse(body);
      const results = [];
      for (const item of input.items)
        try {
          await workflowMutation(request.headers, {
            ...item,
            action: input.action,
          });
          results.push({ id: item.articleId, ok: true });
        } catch {
          results.push({
            id: item.articleId,
            ok: false,
            error: "Denied, invalid transition or stale version",
          });
        }
      return json({ results, atomic: false });
    }
    return new Response(null, { status: 404 });
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export function OPTIONS() {
  return new Response(null, { status: 403 });
}
