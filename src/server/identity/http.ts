import "server-only";
import {
  BoundaryError,
  classifyRequest,
  requireAdminOrigin,
  rejectDuplicateSessionCookies,
} from "../host-policy";
import { AccessError } from "./guards";
import { checkRateLimit } from "./rate-limit";

export async function adminRequest(request: Request, budget = 20) {
  const externalPath =
    request.headers.get("x-identity-path") ?? new URL(request.url).pathname;
  if (
    classifyRequest(request.headers, externalPath, request.method) !== "admin"
  )
    throw new BoundaryError();
  rejectDuplicateSessionCookies(request.headers);
  if (
    !["GET", "HEAD"].includes(request.method) ||
    request.headers.has("origin")
  )
    requireAdminOrigin(request.headers);
  if (
    !(await checkRateLimit(
      request.headers,
      externalPath,
      externalPath.includes("reset") ? 5 : budget,
    ))
  )
    throw new BoundaryError(429, "Too many requests");
}

export async function readBody(
  request: Request,
  maxBytes = 16384,
): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new BoundaryError(415);
  const reader = request.body?.getReader();
  if (!reader) throw new BoundaryError(400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxBytes) {
        await reader.cancel();
        throw new BoundaryError(413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new BoundaryError(400);
  }
}

export function safeError(error: unknown) {
  const status =
    error instanceof BoundaryError || error instanceof AccessError
      ? error.status
      : 400;
  return Response.json(
    {
      error:
        status === 429
          ? "Too many attempts. Please try again later."
          : "Unable to complete this request. Check your details or contact your platform owner.",
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}
