import assert from "node:assert/strict";
import { test } from "node:test";
import { healthResponse } from "../../src/server/health";

test("health checks the dependency and returns uncached success", async () => {
  let calls = 0;
  const response = await healthResponse(async () => {
    calls++;
  });
  assert.equal(calls, 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    status: "healthy",
    database: "available",
  });
});

test("database rejection returns 503 without leaking details", async () => {
  const response = await healthResponse(async () => {
    throw new Error("password=private host=secret");
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    status: "unhealthy",
    database: "unavailable",
  });
});

test("a database timeout returns the same safe failure", async () => {
  const response = await healthResponse(async () => {
    throw new Error("Query read timeout");
  });
  assert.equal(response.status, 503);
  assert.equal((await response.text()).includes("timeout"), false);
});
