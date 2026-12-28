import assert from "node:assert/strict";
import { test } from "node:test";
import {
  documentFacts,
  parseDocument,
  safeContentLink,
  type EditorialNode,
} from "../../src/lib/editorial/content";
import {
  hasPublicUpdate,
  initials,
  readingOutline,
  readingVariant,
} from "../../src/lib/editorial/reading";

test("reading variants use published category keys and explicit analysis relationships", () => {
  assert.equal(readingVariant("transfer-news"), "editorial");
  assert.equal(readingVariant("match-analysis"), "analysis");
  assert.equal(
    readingVariant("transfer-news", [{ type: "match-preview" }]),
    "editorial",
  );
  assert.equal(
    readingVariant(undefined, [{ type: "post-match-analysis" }]),
    "analysis",
  );
  assert.equal(
    readingVariant("football-tactics", [{ type: "pre-match-analysis" }]),
    "guide",
  );
  assert.equal(readingVariant("A guide to the match"), "editorial");
  assert.equal(readingVariant(undefined), "editorial");
});

test("stored anchors survive, generated anchors reserve page landmarks and duplicates", () => {
  const heading = (text: string, id?: string, level = 2): EditorialNode => ({
    type: "heading",
    attrs: { level, id },
    content: [{ type: "text", text }],
  });
  const source = {
    type: "doc",
    content: [
      heading("Context"),
      heading("New headline", "context"),
      heading("Context", "context", 3),
      heading("Позиция"),
      heading("Top"),
      heading("!!!", "main"),
      heading("Detail", undefined, 4),
      heading("\u0301"),
    ],
  };
  const facts = documentFacts(parseDocument(source));
  assert.deepEqual(
    facts.headings.map((h) => h.id),
    [
      "context-2",
      "context",
      "context-3",
      "позиция",
      "top-2",
      "section",
      "detail",
      "section-2",
    ],
  );
  assert.equal(source.content[0].attrs?.id, undefined);
  assert.equal(readingOutline(facts.headings).length, 7);
  assert.deepEqual(readingOutline(facts.headings.slice(0, 2)), []);
  assert(safeContentLink("#" + encodeURIComponent("позиция")));
  for (const bad of [
    "#top",
    "#main",
    "#%00",
    "#%ZZ",
    "javascript:alert(1)",
    "//external.test",
  ])
    assert.equal(safeContentLink(bad), false);
});

test("reading time, historical update and missing byline formatting", () => {
  const reading = (words: number) =>
    documentFacts(
      parseDocument({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: words
              ? [{ type: "text", text: "word ".repeat(words) }]
              : [],
          },
        ],
      }),
    );
  assert.equal(reading(0).wordCount, 0);
  assert.equal(reading(220).readingMinutes, 1);
  assert.equal(reading(221).readingMinutes, 2);
  assert.equal(initials("  Asha Field "), "AF");
  assert.equal(initials(""), "");
  assert.equal(
    hasPublicUpdate("2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
    false,
  );
  assert.equal(
    hasPublicUpdate("2026-01-01T00:00:00Z", "2026-01-03T00:00:00Z"),
    true,
  );
});
