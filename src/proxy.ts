import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { classifyRequest, BoundaryError, adminCSP } from "./server/host-policy";
import { identityConfig } from "./lib/identity-config";
import { searchDeployment } from "./lib/search-policy";

export function proxy(request: NextRequest) {
  try {
    const surface = classifyRequest(
      request.headers,
      request.nextUrl.pathname,
      request.method,
    );
    if (request.nextUrl.pathname === "/_next/image")
      throw new BoundaryError(404);
    const headers = new Headers(request.headers);
    headers.delete("x-identity-surface");
    headers.delete("x-identity-path");
    headers.set("x-identity-surface", surface);
    headers.set("x-identity-path", request.nextUrl.pathname);
    const nonce = randomBytes(18).toString("base64");
    const csp = adminCSP(nonce);
    const sitePreview =
      surface === "admin" &&
      ["/site/preview", "/admin/site/preview"].includes(
        request.nextUrl.pathname,
      );
    const policy = sitePreview
      ? csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'")
      : csp;
    if (surface === "admin") headers.set("Content-Security-Policy", policy);
    const isAsset =
      request.nextUrl.pathname.startsWith("/_next/") ||
      request.nextUrl.pathname === "/icon.svg";
    let response: NextResponse;
    if (
      surface === "admin" &&
      identityConfig().mode === "host" &&
      !isAsset &&
      request.nextUrl.pathname !== "/robots.txt"
    ) {
      const target = request.nextUrl.clone();
      target.pathname =
        "/admin" + (target.pathname === "/" ? "" : target.pathname);
      response = NextResponse.rewrite(target, { request: { headers } });
    } else response = NextResponse.next({ request: { headers } });
    if (surface === "public") {
      const enabled = searchDeployment().enabled;
      if (!enabled || request.nextUrl.pathname.startsWith("/api/"))
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
      else if (request.nextUrl.pathname === "/search")
        response.headers.set("X-Robots-Tag", "noindex, follow");
    }
    if (surface === "admin") {
      response.headers.set("Content-Security-Policy", policy);
      if (sitePreview) {
        response.headers.set("X-Frame-Options", "SAMEORIGIN");
        response.headers.set("Referrer-Policy", "no-referrer");
      }
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
      response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
    }
    return response;
  } catch (error) {
    return new NextResponse("Request denied", {
      status: error instanceof BoundaryError ? error.status : 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
}
