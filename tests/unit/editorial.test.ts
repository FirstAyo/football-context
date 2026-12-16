import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import {
  parseDocument,
  documentFacts,
  safeLink,
  normalizedName,
  articleInput,
  emptyDocument,
} from "../../src/lib/editorial/content";
import {
  encryptRecovery,
  decryptRecovery,
} from "../../src/lib/editorial/recovery";
test("editorial documents reject executable and unsupported structures", () => {
  for (const value of [
    { type: "doc", content: [{ type: "heading", attrs: { level: 1 } }] },
    { type: "doc", content: [{ type: "iframe" }] },
    {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "bad",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
      ],
    },
  ])
    assert.throws(() => parseDocument(value));
  for (const url of [
    "javascript:alert(1)",
    "//evil.test",
    "/\\evil.test",
    "data:text/html,x",
    "https://user:secret@example.test",
  ])
    assert.equal(safeLink(url), false);
  assert(safeLink("https://example.test/source"));
  assert(safeLink("/articles/context"));
});
test("derived facts preserve marked words and unique heading anchors", () => {
  const body = parseDocument({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Context" }],
      },
      {
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: "Context" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "foot" },
          { type: "text", text: "ball", marks: [{ type: "bold" }] },
        ],
      },
    ],
  });
  const facts = documentFacts(body);
  assert.equal(facts.wordCount, 3);
  assert.deepEqual(
    facts.headings.map((h) => h.id),
    ["context", "context-2"],
  );
  assert.equal(
    normalizedName("  Women's  Football "),
    normalizedName("Womens football"),
  );
});
test("canonical justification and duplicate author selections are validated", () => {
  const input = {
    title: "Original story",
    slug: "original-story",
    categoryId: randomUUID(),
    body: emptyDocument,
  };
  assert(articleInput.safeParse(input).success);
  assert(
    !articleInput.safeParse({
      ...input,
      canonicalOverride: "/articles/source",
      canonicalReason: "short",
    }).success,
  );
  const id = randomUUID();
  assert(
    !articleInput.safeParse({
      ...input,
      authors: [
        { id, contribution: "Author" },
        { id, contribution: "Editor" },
      ],
    }).success,
  );
});
test("encrypted recovery authenticates its payload, expiry and session scope", async () => {
  const material = {
    scope: "session-one",
    key: Buffer.alloc(32, 7).toString("base64"),
    expiresAt: new Date(Date.now() + 60000).toISOString(),
  };
  const envelope = await encryptRecovery(material, {
    title: "Sensitive draft",
  });
  assert(!JSON.stringify(envelope).includes("Sensitive draft"));
  assert.deepEqual(await decryptRecovery(material, envelope), {
    title: "Sensitive draft",
  });
  await assert.rejects(
    decryptRecovery({ ...material, scope: "session-two" }, envelope),
  );
  await assert.rejects(
    decryptRecovery(material, {
      ...envelope,
      expiresAt: new Date(Date.now() + 120000).toISOString(),
    }),
  );
  await assert.rejects(
    decryptRecovery(material, {
      ...envelope,
      ciphertext: envelope.ciphertext.slice(4),
    }),
  );
  await assert.rejects(
    decryptRecovery(
      { ...material, expiresAt: new Date(0).toISOString() },
      envelope,
    ),
  );
});
