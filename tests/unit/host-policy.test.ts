import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyRequest,
  requireAdminOrigin,
} from "../../src/server/host-policy";
import { identityConfig, adminPath } from "../../src/lib/identity-config";

const production = {
  DEPLOYMENT_ENV: "production",
  ADMIN_ROUTING_MODE: "host",
  PUBLIC_ORIGIN: "https://public.example.test",
  ADMIN_ORIGIN: "https://admin.example.test",
  TRUSTED_PROXY_TOKEN: "x".repeat(64),
};
const proxy = (host: string) =>
  new Headers({
    host,
    "x-forwarded-host": host,
    "x-forwarded-proto": "https",
    "x-internal-proxy-key": production.TRUSTED_PROXY_TOKEN,
  });
test("production configuration requires dedicated HTTPS origins and a proxy secret", () => {
  assert.equal(identityConfig(production).mode, "host");
  for (const invalid of [
    { ADMIN_ORIGIN: production.PUBLIC_ORIGIN },
    { ADMIN_ORIGIN: "http://admin.example.test" },
    { ADMIN_ROUTING_MODE: "path" },
    { TRUSTED_PROXY_TOKEN: "" },
    { DEPLOYMENT_ENV: "unknown" },
  ])
    assert.throws(() => identityConfig({ ...production, ...invalid }));
  assert.equal(adminPath("/login", production), "/login");
  assert.throws(() => adminPath("//elsewhere", production));
});
test("local path mode remains explicit with production-style Node runtime", () => {
  const local = {
    NODE_ENV: "production" as const,
    PUBLIC_ORIGIN: "http://localhost:3000",
  };
  assert.equal(
    classifyRequest(
      new Headers({ host: "localhost:3000" }),
      "/admin/login",
      "GET",
      local,
    ),
    "admin",
  );
  assert.equal(adminPath("/login", local), "/admin/login");
});
test("public/unknown/direct and encoded host/path bypasses are denied", () => {
  assert.equal(
    classifyRequest(proxy("admin.example.test"), "/login", "GET", production),
    "admin",
  );
  assert.equal(
    classifyRequest(proxy("public.example.test"), "/", "GET", production),
    "public",
  );
  for (const path of [
    "/admin",
    "/admin/login",
    "/%61dmin/login",
    "/admin%2fapi/me",
    "/api/auth/sign-in/email",
    "/_next/data/build/admin.json",
  ])
    assert.throws(() =>
      classifyRequest(proxy("public.example.test"), path, "POST", production),
    );
  assert.throws(() =>
    classifyRequest(
      proxy("admin.example.test"),
      "/admin/login",
      "GET",
      production,
    ),
  );
  assert.throws(() =>
    classifyRequest(
      proxy("admin.example.test.attacker.test"),
      "/",
      "GET",
      production,
    ),
  );
  assert.throws(() =>
    classifyRequest(
      new Headers({ host: "admin.example.test" }),
      "/login",
      "GET",
      production,
    ),
  );
  const spoofed = proxy("admin.example.test");
  spoofed.set("x-forwarded-host", "public.example.test, admin.example.test");
  assert.throws(() => classifyRequest(spoofed, "/", "GET", production));
  const injected = proxy("public.example.test");
  injected.set("x-middleware-subrequest", "proxy:proxy:proxy");
  assert.throws(() => classifyRequest(injected, "/", "GET", production));
});
test("same-site sibling origin and missing/null mutation origins are denied", () => {
  requireAdminOrigin(
    new Headers({ origin: production.ADMIN_ORIGIN }),
    production,
  );
  for (const origin of [
    production.PUBLIC_ORIGIN,
    "null",
    "https://admin.example.test.evil.test",
    "",
  ])
    assert.throws(() =>
      requireAdminOrigin(new Headers(origin ? { origin } : {}), production),
    );
});
test("framework-normalized loopback health is narrowly allowed without proxy trust", () => {
  const local = new Headers({
    host: "127.0.0.1:3000",
    "x-forwarded-host": "127.0.0.1:3000",
    "x-forwarded-proto": "http",
  });
  assert.equal(
    classifyRequest(local, "/api/health", "GET", production),
    "health",
  );
  assert.throws(() => classifyRequest(local, "/api/me", "GET", production));
  assert.throws(() => classifyRequest(local, "/admin", "POST", production));
});
