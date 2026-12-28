import { test } from "node:test";
import assert from "node:assert/strict";
import {
  collectionPath,
  educationKey,
  educationKeys,
  educationPath,
  learningQuery,
  learningUrl,
} from "../../src/lib/editorial/knowledge";

test("learning routes distinguish the four canonical category paths from subject and series paths", () => {
  assert.deepEqual(educationKeys.map(educationPath), [
    "/football-explained",
    "/category/competition-guides",
    "/category/football-tactics",
    "/category/football-history-records",
  ]);
  assert.equal(educationKey("Football Tactics"), undefined);
  assert.equal(collectionPath("topic", "rules"), "/topics/rules");
  assert.equal(collectionPath("series", "rules"), "/series/rules");
});

test("learning GET input is bounded, normalized and preserves safe state across pagination", () => {
  const query = learningQuery({
    q: "  Espac\u0327o ",
    category: "football-tactics",
    sort: "updated",
    page: "2",
  });
  assert.equal(query.q, "Espaço");
  assert.equal(
    learningUrl("/topics/rules", query),
    "/topics/rules?q=Espa%C3%A7o&category=football-tactics&sort=updated&page=2",
  );
  assert.equal(learningQuery({ q: "a".repeat(101) }).q, "");
  assert.equal(learningQuery({ q: ["one", "two"], page: "1001" }).page, 1);
  assert.equal(
    learningQuery({ category: "private", sort: "popular" }).category,
    undefined,
  );
  assert.equal(learningUrl("/series", learningQuery({ page: "1" })), "/series");
});
