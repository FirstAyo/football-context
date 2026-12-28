import test from "node:test";
import assert from "node:assert/strict";
import { defaults, settingsSchema } from "../../src/lib/publication";

test("publication defaults have unique destinations and unpublished policies", () => {
  const config = settingsSchema.parse(defaults("Test publication"));
  assert.ok(config.pages.every((page) => !page.enabled));
  config.links.reverse();
  config.sections.reverse();
  config.sections[0].enabled = false;
  assert.deepEqual(settingsSchema.parse(config), config);
});
test("site settings reject unsupported destinations, duplicate sections and empty policies", () => {
  const config = defaults("Test publication");
  assert.equal(
    settingsSchema.safeParse({
      ...config,
      links: [
        { ...config.links[0], key: "javascript:alert(1)" },
        ...config.links.slice(1),
      ],
    }).success,
    false,
  );
  assert.equal(
    settingsSchema.safeParse({
      ...config,
      sections: [config.sections[1], ...config.sections.slice(1)],
    }).success,
    false,
  );
  config.pages[0].enabled = true;
  assert.equal(settingsSchema.safeParse(config).success, false);
  config.pages[0].body = "An approved test page in an isolated publication.";
  assert.equal(settingsSchema.safeParse(config).success, true);
  config.sections[0].limit = 1000;
  assert.equal(settingsSchema.safeParse(config).success, false);
});
