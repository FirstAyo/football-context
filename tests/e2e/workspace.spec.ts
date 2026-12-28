import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { authenticationTest as test } from "../helpers/authentication-window";
import AxeBuilder from "@axe-core/playwright";
import { emailText, fragmentToken, totp } from "../helpers/identity";
const admin = process.env.TEST_ADMIN_URL!;
test.use({ screenshot: "off", trace: "off" });
type Fixture = { email: string; password: string; token: string };
const fixtures = () =>
  JSON.parse(readFileSync(".test-fixtures/workspace.json", "utf8")) as Record<
    string,
    Fixture
  >;
async function enroll(page: Page, fixture: Fixture, name: string) {
  await page.goto(admin + "/accept-invitation#token=" + fixture.token);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(page.getByRole("status")).toContainText("Account created");
  await page.goto(
    admin +
      "/verify-email#token=" +
      fragmentToken(await emailText(fixture.email, "Verify your staff email")),
  );
  await page.getByRole("button", { name: "Verify email address" }).click();
  await expect(page.getByRole("status")).toContainText("Email verified");
  await page.goto(admin + "/login");
  await page.getByLabel("Staff email").fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign in to the studio" }).click();
  await expect(page).toHaveURL(admin + "/mfa");
  if (name === "Workspace Test Owner") {
    const browser = page.context().browser();
    if (!browser)
      throw new Error("Browser context required for server-rendered MFA check");
    const pending = await browser.newContext({
      javaScriptEnabled: false,
      storageState: await page.context().storageState(),
    });
    try {
      const unhydrated = await pending.newPage();
      await unhydrated.goto(admin + "/mfa");
      // React may stream the form in a hidden template when scripts are disabled.
      const password = unhydrated.getByLabel("Password", { exact: true });
      const streamedForm = unhydrated.locator("form").filter({ has: password });
      const setup = streamedForm.locator('button[type="submit"]');
      await expect(password).toBeDisabled();
      await expect(setup).toContainText("Set up authenticator");
      await expect(setup).toBeDisabled();
      await expect(streamedForm).toHaveAttribute("method", "post");
    } finally {
      await pending.close();
    }
  }
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  const setupResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname.endsWith("/two-factor/enable"),
  );
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  expect((await setupResponse).status()).toBe(200);
  const secret = await page.locator(".secret-key").innerText();
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your workspace, in context.",
  );
  return secret;
}
test("writer navigation and direct routes deny administrative team and audit access", async ({
  page,
  context,
}) => {
  await enroll(page, fixtures().writer, "Workspace Test Writer");
  await expect(
    page
      .locator(".a-sidebar")
      .getByRole("link", { name: "Staff", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".stat-grid")).toHaveCount(0);
  for (const screen of ["staff", "invitations", "roles", "audit"]) {
    expect(
      (
        await context.request.get(admin + "/api/workspace?screen=" + screen)
      ).status(),
    ).toBe(403);
    await page.goto(admin + "/" + screen);
    await expect(page).toHaveURL(admin + "/access-denied");
  }
  expect(
    (
      await context.request.post(admin + "/api/account", {
        headers: { origin: "https://public.identity.test" },
        data: { action: "profile", name: "Untrusted" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await context.request.post(admin + "/api/staff", {
        headers: { origin: new URL(admin).origin },
        data: {
          action: "invite",
          email: "denied@identity.test",
          roles: ["owner"],
        },
      })
    ).status(),
  ).toBe(403);
});

test("owner workspace: responsive themes, dialogs, invitations, roles, staff and account security", async ({
  page,
}) => {
  test.setTimeout(120000);
  const fixture = fixtures().owner;
  const external: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(admin).origin)
      external.push(request.url());
  });
  const secret = await enroll(page, fixture, "Workspace Test Owner");
  const navigation = page.locator(".a-sidebar").getByRole("navigation");
  await expect(
    navigation.getByRole("link", { name: "Staff", exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Articles", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Collapse sidebar", exact: true })
    .click();
  await expect(page.locator(".admin-workspace")).toHaveAttribute(
    "data-sidebar",
    "compact",
  );
  await page.reload();
  await expect(page.locator(".admin-workspace")).toHaveAttribute(
    "data-sidebar",
    "compact",
  );
  await page
    .getByRole("button", { name: "Expand sidebar", exact: true })
    .click();
  await page.keyboard.press("Control+Home");
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.locator("main").evaluate((element) => element.blur());
  for (const width of [320, 768, 1440])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.getByLabel("Appearance", { exact: true }).selectOption(theme);
      await expect(page.locator(".admin-workspace")).toHaveAttribute(
        "data-theme",
        theme,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations.map((v) => v.id),
      ).toEqual([]);
      await page.screenshot({
        path: `test-results/dashboard-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.getByLabel("Open navigation").click();
  const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole("link", { name: "Staff", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page.getByLabel("Open navigation")).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(admin + "/invitations");
  await page
    .getByRole("button", { name: "Create invitation", exact: true })
    .click();
  const invite = page.getByRole("dialog", { name: "Invite a staff member" });
  const email = `ui-invite-${randomUUID()}@identity.test`;
  await invite.getByLabel("Staff email").fill(email);
  await invite.getByLabel("Writer", { exact: true }).check();
  await invite.getByRole("button", { name: "Send invitation" }).click();
  await expect(invite).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Invitation created");
  const first = fragmentToken(
    await emailText(email, "Your editorial studio invitation"),
  );
  const row = page.getByRole("row").filter({ hasText: email });
  await row.getByLabel(`Actions for ${email}`).click();
  await page
    .getByRole("button", { name: "Resend invitation", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    fragmentToken(await emailText(email, "Your editorial studio invitation")),
  ).not.toBe(first);
  await row.getByLabel(`Actions for ${email}`).click();
  await page
    .getByRole("button", { name: "Revoke invitation", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(row).toContainText("revoked");
  await page.goto(admin + "/roles");
  await page.getByRole("button", { name: "Create custom role" }).click();
  const dialog = page.getByRole("dialog");
  const role = `UI role ${randomUUID().slice(0, 8)}`;
  await dialog.getByLabel("Role name").fill(role);
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("Focused browser test role");
  await dialog.getByLabel("Enter the editorial studio").check();
  await dialog.getByRole("button", { name: "Save custom role" }).click();
  await expect(
    page.getByRole("heading", { name: role, exact: true }),
  ).toBeVisible();
  await page.goto(
    admin + "/staff?q=" + encodeURIComponent(fixtures().writer.email),
  );
  const target = page
    .getByRole("row")
    .filter({ hasText: fixtures().writer.email });
  await target.getByLabel("Actions for Workspace Test Writer").click();
  await page.getByRole("button", { name: "Assign roles", exact: true }).click();
  await page.getByRole("dialog").getByLabel(role, { exact: true }).check();
  await page.getByRole("button", { name: "Confirm role assignment" }).click();
  await expect(target).toContainText(role);
  await target.getByLabel("Actions for Workspace Test Writer").click();
  await page
    .getByRole("button", { name: "Suspend account", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(target).toContainText("Suspended");
  await target.getByLabel("Actions for Workspace Test Writer").click();
  await page
    .getByRole("button", { name: "Reactivate account", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(target).toContainText("Active");
  await page.screenshot({
    path: "test-results/staff-directory-desktop.png",
    fullPage: true,
  });
  await page.goto(admin + "/staff?q=" + encodeURIComponent(fixture.email));
  await expect(page.getByRole("table")).toContainText(fixture.email);
  await page.getByLabel("Account status").selectOption("suspended");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No staff found" }),
  ).toBeVisible();
  await page.goto(admin + "/account");
  await page.getByLabel("Display name").fill("Updated Workspace Owner");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("Profile updated");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue(
    "Updated Workspace Owner",
  );
  await page.getByRole("tab", { name: "Security", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Active sessions" }),
  ).toBeVisible();
  await expect(
    page.getByText("Authenticator enabled", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Password to regenerate codes").fill(fixture.password);
  await page.getByRole("button", { name: "Regenerate recovery codes" }).click();
  await expect(
    page.getByRole("dialog", { name: "Save your recovery codes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "I saved my codes" }).click();
  await page
    .getByLabel("Current password", { exact: true })
    .fill(fixture.password);
  await page
    .getByLabel("New password", { exact: true })
    .fill(fixture.password + "-changed");
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(page).toHaveURL(admin + "/login");
  await page.getByLabel("Staff email").fill(fixture.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(fixture.password + "-changed");
  await page.getByRole("button", { name: "Sign in to the studio" }).click();
  await expect(page).toHaveURL(admin + "/mfa-verify");
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your workspace, in context.",
  );
  await page.goto(admin + "/audit?q=password.changed");
  await expect(page.getByRole("table")).toContainText("password.changed");
  expect(external).toEqual([]);
});

test("site owner can preview and apply publication settings", async ({
  page,
}) => {
  test.setTimeout(90000);
  await enroll(page, fixtures()["site-owner"], "Publication Test Owner");
  await page.goto(admin + "/site");
  const form = page.locator(".site-controls");
  await expect(form).toBeVisible();
  await form
    .getByLabel("Tagline", { exact: true })
    .fill("Stories from the test newsroom");
  await form.getByRole("button", { name: "Preview changes" }).click();
  await expect(form.getByText("Stories from the test newsroom")).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({
      path: "test-results/reader/site-" + width + ".png",
      fullPage: true,
    });
  }
  const result = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/site" &&
      r.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Apply to public website" }).click();
  expect((await result).status()).toBe(200);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Stories from the test newsroom",
  );
});
