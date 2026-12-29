import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { defaults } from "../../src/lib/publication";
import {
  initialPresentation,
  socialLink,
  websiteCommand,
  websiteSchema,
  websiteTarget,
} from "../../src/lib/website";

test("website writes require exact draft versions and exclude institutional text", () => {
  const { pages, ...base } = defaults("Website contract");
  const draft = { ...base, presentation: initialPresentation() };
  assert(
    websiteCommand.safeParse({ action: "save", revision: 0, draft }).success,
  );
  assert(
    !websiteCommand.safeParse({ version: 0, config: { ...draft, pages } })
      .success,
  );
  assert(
    !websiteCommand.safeParse({
      action: "save",
      revision: 0,
      draft: { ...draft, pages },
    }).success,
  );
  assert(!websiteCommand.safeParse({ action: "publish", revision: 1 }).success);
  assert(
    !websiteCommand.safeParse({
      action: "publish-page",
      revision: 1,
      key: "admin",
    }).success,
  );
});
test("website menu and footer links only resolve supported public routes or UUID targets", () => {
  for (const value of [
    "/admin",
    "/api/site",
    "//external.test",
    "/articles/../admin",
    "javascript:alert(1)",
  ])
    assert(!websiteTarget.safeParse({ kind: "route", value }).success);
  assert(
    websiteTarget.safeParse({
      kind: "route",
      value: "/match-analysis/pre-match",
    }).success,
  );
  assert(
    !websiteTarget.safeParse({ kind: "team", value: "related-team" }).success,
  );
  assert(
    websiteTarget.safeParse({ kind: "article", value: randomUUID() }).success,
  );
  assert(
    socialLink.safeParse({
      platform: "youtube",
      url: "https://www.youtube.com/@fictionalpublication",
    }).success,
  );
  assert(
    !socialLink.safeParse({
      platform: "youtube",
      url: "https://youtube.com.other.test/profile",
    }).success,
  );
  assert(
    !socialLink.safeParse({
      platform: "youtube",
      url: "https://www.youtube.com/profile?redirect=other",
    }).success,
  );
});
test("website presentation rejects duplicate stable IDs, excessive depth and unknown fields", () => {
  const { name, accent, tagline, description, footer, links, sections } =
    defaults("Fixture");
  const original = {
    name,
    accent,
    tagline,
    description,
    footer,
    links,
    sections,
    presentation: initialPresentation(),
  };
  const node = {
    id: randomUUID(),
    label: "Latest",
    enabled: true,
    target: { kind: "route", value: "/latest" },
  };
  assert(websiteSchema.safeParse(original).success);
  assert(
    !websiteSchema.safeParse({
      ...original,
      presentation: { ...original.presentation, customCss: "body{}" },
    }).success,
  );
  assert(
    !websiteSchema.safeParse({
      ...original,
      presentation: {
        ...original.presentation,
        menu: [{ ...node, children: [node] }],
      },
    }).success,
  );
  assert(
    !websiteSchema.safeParse({
      ...original,
      presentation: {
        ...original.presentation,
        menu: [
          {
            ...node,
            children: [{ ...node, id: randomUUID(), children: [node] }],
          },
        ],
      },
    }).success,
  );
});
