import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analysisFixture,
  analysisPath,
  discoveryUrl,
  queryPage,
  queryText,
} from "../../src/lib/football/discovery";

test("discovery query normalization bounds inputs and preserves shareable page state", () => {
  assert.equal(queryText("  São José  "), "São José");
  assert.equal(queryText(["a", "b"]), "");
  assert.equal(queryText("hello\u0000there"), "");
  assert.equal(queryText("x".repeat(101)), "");
  for (const value of ["-1", "1.2", "01", "1001", ["2"]])
    assert.equal(queryPage(value), 1);
  assert.equal(queryPage("1000"), 1000);
  assert.equal(
    discoveryUrl("/teams", { q: "São José", competition: "", page: 1 }),
    "/teams?q=S%C3%A3o+Jos%C3%A9",
  );
  assert.equal(
    discoveryUrl("/match-analysis/pre-match", { date: "2027-01-10", page: 2 }),
    "/match-analysis/pre-match?date=2027-01-10&page=2",
  );
  assert.equal(
    analysisPath("post-match-analysis"),
    "/match-analysis/post-match",
  );
});

test("analysis badges and context come from a single matching published fixture", () => {
  const facts = {
    home: "Home",
    away: "Away",
    homeSlug: "home",
    awaySlug: "away",
    competition: "Cup",
    competitionSlug: "cup",
    seasonName: "Edition One",
    seasonKey: "edition-one",
    kickoff: "2027-06-01T19:00:00.000Z",
    status: "cancelled",
  };
  const fixtures = [
    { type: "pre-match-analysis", facts },
    {
      type: "post-match-analysis",
      facts: {
        ...facts,
        competition: "League",
        competitionSlug: "league",
        status: "completed",
        kickoff: "2027-06-02T19:00:00.000Z",
      },
    },
  ];
  const base = {
    team: "away",
    season: "edition-one",
    competition: "",
    date: "",
    type: "",
  } as const;
  assert.equal(
    analysisFixture(fixtures, {
      ...base,
      date: "2027-06-02",
      competition: "cup",
    }),
    undefined,
  );
  assert.equal(
    analysisFixture(fixtures, { ...base, competition: "cup" })?.type,
    "pre-match-analysis",
  );
  assert.equal(
    analysisFixture(fixtures, { ...base, type: "post-match-analysis" })?.facts
      .status,
    "completed",
  );
  assert.equal(analysisFixture([{ type: "match-report", facts }]), undefined);
});
