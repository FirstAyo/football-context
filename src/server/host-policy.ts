import { timingSafeEqual } from "node:crypto";
import {
  identityConfig,
  type IdentityEnvironment,
} from "../lib/identity-config";

export class BoundaryError extends Error {
  constructor(
    public status = 403,
    message = "Request denied",
  ) {
    super(message);
  }
}

function equalSecret(actual: string, expected: string) {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function classifyRequest(
  headers: Headers,
  pathname: string,
  method = "GET",
  env: IdentityEnvironment = process.env,
) {
  if (/%(?:2f|5c|25|00)/i.test(pathname) || pathname.startsWith("/_next/data/"))
    throw new BoundaryError();
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    throw new BoundaryError();
  }
  const config = identityConfig(env);
  const host = headers.get("host")?.toLowerCase();
  if (!host || /[\s,@/\\#?]/.test(host) || host.endsWith("."))
    throw new BoundaryError();
  for (const key of [
    "x-middleware-subrequest",
    "x-invoke-path",
    "x-matched-path",
    "x-original-url",
    "x-rewrite-url",
  ])
    if (headers.has(key)) throw new BoundaryError();
  // A loopback readiness probe is the only production exception, and cannot set cookies.
  const sameForwardedHost =
    !headers.has("x-forwarded-host") ||
    headers.get("x-forwarded-host")?.toLowerCase() === host;
  const localProtocol =
    !headers.has("x-forwarded-proto") ||
    headers.get("x-forwarded-proto") === "http";
  // Next.js populates matching x-forwarded-host/proto headers even for direct
  // loopback HTTP. They confer no authority and are accepted only when equal.
  if (
    pathname === "/api/health" &&
    ["GET", "HEAD"].includes(method) &&
    ["127.0.0.1:3000", "localhost:3000"].includes(host) &&
    !headers.has("forwarded") &&
    sameForwardedHost &&
    localProtocol
  )
    return "health" as const;
  if (config.mode === "host") {
    if (
      !equalSecret(
        headers.get("x-internal-proxy-key") ?? "",
        env.TRUSTED_PROXY_TOKEN ?? "",
      )
    )
      throw new BoundaryError();
    if (
      headers.has("forwarded") ||
      headers.get("x-forwarded-proto") !== "https" ||
      headers.get("x-forwarded-host")?.toLowerCase() !== host
    )
      throw new BoundaryError();
  } else if (
    headers.has("forwarded") ||
    !sameForwardedHost ||
    headers.has("x-internal-proxy-key") ||
    !localProtocol
  )
    throw new BoundaryError();
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  if (config.mode === "host") {
    if (host === config.adminHost) {
      if (isAdminPath) throw new BoundaryError(404);
      return "admin" as const;
    }
    if (
      host !== config.publicHost ||
      isAdminPath ||
      pathname.startsWith("/api/auth") ||
      pathname.startsWith("/api/staff") ||
      headers.has("next-action") ||
      headers.get("next-url")?.startsWith("/admin")
    )
      throw new BoundaryError();
    return "public" as const;
  }
  const publicOnly = ["foundation.test:3000", "app:3000", "127.0.0.1:3000"];
  if (
    host !== config.publicHost &&
    !(
      config.deployment === "local" &&
      publicOnly.includes(host) &&
      !isAdminPath
    )
  )
    throw new BoundaryError();
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/api/staff"))
    throw new BoundaryError(404);
  return isAdminPath ? ("admin" as const) : ("public" as const);
}

export function requireAdminOrigin(
  headers: Headers,
  env: IdentityEnvironment = process.env,
) {
  if (headers.get("origin") !== identityConfig(env).adminOrigin)
    throw new BoundaryError();
  if (headers.get("sec-fetch-site") === "cross-site") throw new BoundaryError();
}

export function rejectDuplicateSessionCookies(headers: Headers) {
  const name = identityConfig().secure
    ? "__Host-staff.session_token"
    : "local-staff.session_token";
  if (
    (headers.get("cookie") ?? "")
      .split(";")
      .filter((part) => part.trim().startsWith(name + "=")).length > 1
  )
    throw new BoundaryError();
}

export function adminCSP(nonce: string) {
  const development = process.env.NODE_ENV === "development";
  return `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'${development ? " ws: wss:" : ""}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`;
}
