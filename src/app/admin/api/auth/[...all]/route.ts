import { getAuth } from "@/server/identity/auth";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { identityConfig } from "@/lib/identity-config";
import { BoundaryError } from "@/server/host-policy";
import { requireStaff } from "@/server/identity/guards";
import { requireRecentStaff } from "@/server/admin/account";
import { recordAudit } from "@/server/identity/audit";
import { db } from "@/server/identity/db";
import { verification } from "@/server/identity/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const endpoints = new Set([
  "sign-in/email",
  "sign-out",
  "request-password-reset",
  "reset-password",
  "send-verification-email",
  "two-factor/enable",
  "two-factor/verify-totp",
  "two-factor/verify-backup-code",
  "two-factor/get-totp-uri",
  "two-factor/generate-backup-codes",
  "revoke-session",
  "revoke-sessions",
  "change-password",
]);

async function handler(
  request: Request,
  context: { params: Promise<{ all: string[] }> },
) {
  try {
    await adminRequest(request);
    const path = (await context.params).all.join("/");
    if (!endpoints.has(path)) throw new BoundaryError(403);
    // Enrollment endpoints may be used by a password-authenticated pending member.
    if (["two-factor/enable", "two-factor/get-totp-uri"].includes(path)) {
      const enrollment = await requireStaff(
        request.headers,
        "studio.access",
        true,
      );
      if (enrollment.user.twoFactorEnabled) await requireStaff(request.headers);
    }
    let securityActor:
      Awaited<ReturnType<typeof requireRecentStaff>> | undefined;
    if (
      [
        "two-factor/generate-backup-codes",
        "change-password",
        "revoke-session",
        "revoke-sessions",
      ].includes(path)
    )
      securityActor = await requireRecentStaff(request.headers);
    const config = identityConfig();
    const url = new URL(config.authPath + "/" + path, config.adminOrigin);
    url.search = new URL(request.url).search;
    let input = request.method === "POST" ? await readBody(request) : undefined;
    if (path === "change-password" && input && typeof input === "object")
      input = { ...input, revokeOtherSessions: true };
    if (
      path.startsWith("two-factor/") &&
      input &&
      typeof input === "object" &&
      "trustDevice" in input &&
      input.trustDevice === true
    )
      throw new BoundaryError(400);
    const body = input === undefined ? undefined : JSON.stringify(input);
    const response = await getAuth().handler(
      new Request(url, {
        method: request.method,
        headers: request.headers,
        body,
      }),
    );
    if (response.ok && path === "change-password") {
      if (securityActor) {
        await db.delete(verification).where(eq(verification.value, securityActor.user.id));
        await recordAudit(
          "password.changed",
          securityActor.user.id,
          securityActor.user.id,
        );
      }
    }
    response.headers.set("Cache-Control", "no-store");
    if (
      response.ok &&
      response.headers.get("content-type")?.includes("application/json")
    ) {
      const result: Record<string, unknown> = await response.json();
      delete result.token; // The browser needs HttpOnly cookies, never a raw session token.
      response.headers.delete("content-length");
      return Response.json(result, {
        status: response.status,
        headers: response.headers,
      });
    }
    return response;
  } catch (error) {
    return safeError(error);
  }
}
export const GET = handler;
export const POST = handler;
export function OPTIONS() {
  return new Response(null, { status: 403 });
}
