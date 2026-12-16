import assert from "node:assert/strict";
import { test } from "node:test";
import { getSiteConfig } from "../../src/lib/site-config";

test("defaults and runtime branding are configurable", () => {
  assert.equal(getSiteConfig({}).name, "Football Context");
  assert.deepEqual(
    getSiteConfig({
      SITE_NAME: "New name",
      PUBLIC_ORIGIN: "http://localhost:3100",
    }),
    {
      name: "New name",
      origin: "http://localhost:3100",
    },
  );
});

test("rejects invalid origins and empty or oversized names", () => {
  for (const origin of [
    "javascript:alert(1)",
    "https://user:pass@example.test",
    "https://example.test/path",
    "https://example.test/?x=1",
    "https://example.test/#fragment",
    "broken",
  ]) {
    assert.throws(() => getSiteConfig({ PUBLIC_ORIGIN: origin }));
  }
  assert.throws(() => getSiteConfig({ SITE_NAME: " " }));
  assert.throws(() => getSiteConfig({ SITE_NAME: "x".repeat(81) }));
});
