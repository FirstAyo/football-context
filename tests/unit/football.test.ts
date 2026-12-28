import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import {
  footballInput,
  hubInput,
  directoryFilters,
  validAlias,
  fixtureTransitions,
} from "../../src/lib/football/contracts";

test("football relationships are optional, bounded and canonicalized", () => {
  assert.deepEqual(footballInput.parse({}), {
    competitions: [],
    teams: [],
    fixtures: [],
  });
  const id = randomUUID();
  const association = {
    id,
    sections: ["news", "about"],
    mode: "manual",
    primaryAbout: true,
  };
  const result = footballInput.parse({ competitions: [association] });
  assert.deepEqual(result.competitions[0].sections, ["about", "news"]);
  for (const invalid of [
    { competitions: [association, association] },
    { competitions: [{ ...association, sections: [] }] },
    { competitions: [{ ...association, sections: ["news"] }] },
    { fixtures: [{ id, type: "match-report", primaryAnalysis: true }] },
  ])
    assert.equal(footballInput.safeParse(invalid).success, false);
});
test("ready hub metadata and directory pagination validate", () => {
  assert.equal(
    hubInput.safeParse({
      kind: "team",
      name: "Synthetic",
      slug: "synthetic",
      classification: "club",
      ready: true,
    }).success,
    false,
  );
  assert.equal(directoryFilters.parse({}).status, "nonarchived");
  for (const page of [0, 1001, 1.5])
    assert.equal(directoryFilters.safeParse({ page }).success, false);
  assert.equal(fixtureTransitions.completed.includes("live"), false);
  assert.equal(fixtureTransitions.postponed.includes("upcoming"), true);
});
test("fixture aliases strictly separate environments and validate identifiers", () => {
  const id = randomUUID();
  assert(validAlias("greenball360:test", id, "test"));
  assert(!validAlias("greenball360:test", "name-only", "test"));
  assert(!validAlias("greenball360:production", id, "local"));
  assert(!validAlias("synthetic:development", "../path", "local"));
  assert(validAlias("synthetic:development", "fixture-1", "local"));
  assert(!validAlias("synthetic:test", "fixture-1", "production"));
});
