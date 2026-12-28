import { test } from "node:test";
import assert from "node:assert/strict";
import {
  visibleNavigation,
  workspacePath,
} from "../../src/lib/admin-navigation";
test("navigation exposes only functional authorized destinations", () => {
  const writer = visibleNavigation(["studio.access"]).flatMap((g) =>
    g.items.map((i) => i.path),
  );
  assert.deepEqual(writer, ["/", "/tasks", "/account"]);
  const admin = visibleNavigation([
    "studio.access",
    "staff.roles",
    "staff.invite",
    "roles.manage",
    "audit.read",
  ]).flatMap((g) => g.items.map((i) => i.path));
  assert.equal(admin.length, 7);
  assert(!admin.includes("/articles"));
  assert.deepEqual(
    visibleNavigation(["football.view"]).flatMap((group) =>
      group.items.map((item) => item.path),
    ),
    ["/competitions", "/teams", "/seasons", "/fixtures"],
  );
});
test("workspace links preserve the configured routing prefix and reject external URLs", () => {
  assert.equal(workspacePath("/admin", "/staff"), "/admin/staff");
  assert.equal(workspacePath("", "/staff"), "/staff");
  assert.throws(() => workspacePath("", "//evil.test"));
});
