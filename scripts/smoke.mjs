import assert from "node:assert/strict";

const origin = process.env.TEST_BASE_URL ?? "http://app:3000";
const response = await fetch(`${origin}/`, {
  signal: AbortSignal.timeout(15000),
});
assert.equal(response.status, 200);
assert.match(response.headers.get("x-robots-tag"), /noindex/);
const html = await response.text();
assert.match(html, /No articles have been published yet/);
assert.match(html, /name="robots" content="noindex, nofollow"/);
assert.match(html, /Skip to content/);
const health = await fetch(`${origin}/api/health`, {
  signal: AbortSignal.timeout(5000),
});
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), {
  status: "healthy",
  database: "available",
});
const robots = await fetch(`${origin}/robots.txt`);
assert.match(await robots.text(), /Disallow: \//);
assert.equal((await fetch(origin + "/latest")).status, 200);
assert.equal((await fetch(origin + "/rss.xml")).status, 200);
for (const path of ["/articles/never-published-test", "/not-implemented"]) {
  assert.equal((await fetch(`${origin}${path}`)).status, 404);
}
const admin = await fetch(`${origin}/admin`, { redirect: "manual" });
assert(
  [302, 303, 307, 308, 403].includes(admin.status),
  "Administrative entry must require authentication or reject the public host",
);
console.log(
  "PASS: HTTP page, noindex, empty state, skip link, real DB health, robots and absent routes.",
);
