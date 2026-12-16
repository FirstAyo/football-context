import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveLocalTime,
  localDateTime,
  timeZoneSchema,
  workflowCommand,
  workflowActions,
  transitionRules,
  actionPermissions,
} from "../../src/lib/editorial/workflow";
test("editorial dates resolve UTC and fractional IANA offsets", () => {
  assert.equal(
    resolveLocalTime("2026-12-13T12:15", "UTC").toISOString(),
    "2026-12-13T12:15:00.000Z",
  );
  assert.equal(
    resolveLocalTime("2026-12-13T12:15", "Asia/Kathmandu").toISOString(),
    "2026-12-13T06:30:00.000Z",
  );
  assert.equal(
    localDateTime("2026-12-13T20:15:00Z", "America/Los_Angeles"),
    "2026-12-13T12:15",
  );
});
test("DST gaps reject and repeated local times require an explicit occurrence", () => {
  assert.throws(
    () => resolveLocalTime("2026-03-08T02:30", "America/Los_Angeles"),
    /does not exist/,
  );
  assert.throws(
    () => resolveLocalTime("2026-11-01T01:30", "America/Los_Angeles"),
    /occurs twice/,
  );
  assert.equal(
    resolveLocalTime(
      "2026-11-01T01:30",
      "America/Los_Angeles",
      "earlier",
    ).toISOString(),
    "2026-11-01T08:30:00.000Z",
  );
  assert.equal(
    resolveLocalTime(
      "2026-11-01T01:30",
      "America/Los_Angeles",
      "later",
    ).toISOString(),
    "2026-11-01T09:30:00.000Z",
  );
  assert.throws(
    () => resolveLocalTime("2026-10-04T02:15", "Australia/Lord_Howe"),
    /does not exist/,
  );
  assert.equal(
    resolveLocalTime(
      "2026-04-05T01:45",
      "Australia/Lord_Howe",
      "later",
    ).getTime() -
      resolveLocalTime(
        "2026-04-05T01:45",
        "Australia/Lord_Howe",
        "earlier",
      ).getTime(),
    1800000,
  );
});
test("invalid calendar input and unsupported zones fail closed", () => {
  assert.throws(() => resolveLocalTime("2026-02-30T12:00", "UTC"));
  assert.throws(() => resolveLocalTime("2026-12-13T24:00", "UTC"));
  assert.equal(timeZoneSchema.safeParse("Invented/Zone").success, false);
  assert.equal(
    workflowCommand.safeParse({ action: "publish", role: "owner" }).success,
    false,
  );
});
test("current IANA data respects Vancouver's permanent UTC minus seven", () => {
  assert.equal(
    localDateTime("2026-12-13T20:15:00Z", "America/Vancouver"),
    "2026-12-13T13:15",
  );
  assert.equal(
    resolveLocalTime("2026-11-01T01:30", "America/Vancouver").toISOString(),
    "2026-11-01T08:30:00.000Z",
  );
});
test("every workflow action has an explicit transition boundary and permission", () => {
  for (const action of workflowActions) {
    assert(transitionRules[action].length);
    assert(actionPermissions[action]);
  }
  assert(!transitionRules.approve.includes("draft"));
  assert(!transitionRules.submit.includes("approved"));
  assert(transitionRules.publish.includes("draft"));
  assert.notEqual(actionPermissions.publish, actionPermissions.submit);
});
