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
  await page.goto(admin + "/site/diagnostics");
  await expect(page).toHaveURL(admin + "/access-denied");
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

test("site owner reviews, previews and publishes the exact saved website revision", async ({
  page,
}) => {
  test.setTimeout(180000);
  await enroll(page, fixtures()["site-owner"], "Publication Test Owner");
  const path = admin + "/site";
  const api = admin + "/api/site";
  const publicSite = process.env.TEST_BASE_URL!;
  const heading = "Stories from the test newsroom " + randomUUID().slice(0, 8);
  const learningHeading = "Learning from the test newsroom";
  const footerDescription = "Isolated footer configuration";
  const screenshots = "test-results/phase-07-6/after/";
  const counter = new Set<number>();
  async function next(action: () => Promise<void>, status = 200) {
    const response = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/site" &&
        r.request().method() === "POST",
    );
    await action();
    const saved = await response;
    expect(saved.status()).toBe(status);
    const body = await saved.json();
    if (body.revision) counter.add(body.revision);
    return body;
  }
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Branding" })).toBeVisible();
  expect(
    (
      await page.request.post(api, {
        headers: { origin: admin },
        data: { version: 0, config: {} },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await page.request.post(api, {
        headers: { origin: publicSite },
        data: { action: "discard", revision: 1 },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await page.request.get(publicSite + "/admin/site/preview")).status(),
  ).toBeGreaterThanOrEqual(400);
  await page.getByLabel("Tagline", { exact: true }).fill(heading);
  const result = await next(() =>
    page.getByRole("button", { name: "Save draft", exact: true }).click(),
  );
  await expect(
    page.getByText("Draft revision " + result.revision, { exact: false }),
  ).toBeVisible();
  expect(
    (
      await (await page.request.get(publicSite + "/?preview=true")).text()
    ).includes(heading),
  ).toBe(false);
  const stale = await page.request.post(api, {
    headers: { origin: admin },
    data: { action: "discard", revision: result.revision + 1 },
  });
  expect(stale.status()).toBe(409);
  await page.getByRole("button", { name: "Preview saved settings" }).click();
  await page
    .getByRole("combobox", { name: "Version", exact: true })
    .selectOption("draft");
  const iframe = page.frameLocator("iframe[title='Protected reader preview']");
  await expect(iframe.locator("h1")).toHaveText(heading);
  await expect(iframe.locator(".reader .mast")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: screenshots + "preview-desktop-light.png" });
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await page
    .getByRole("complementary", { name: "Reader preview" })
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("dark");
  await expect(iframe.locator(".reader")).toHaveAttribute("data-theme", "dark");
  await expect(iframe.locator(".reader .mast")).toBeVisible();
  expect(
    (await page.locator("iframe").boundingBox())?.width,
  ).toBeLessThanOrEqual(390);
  await page.locator("iframe").screenshot({
    path: screenshots + "preview-mobile-dark.png",
  });
  await page.getByRole("button", { name: "Hide preview" }).click();
  await page.goto(path + "?module=changes");
  await expect(
    page.getByRole("heading", { name: "Changes", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".site-diff dd").filter({ hasText: heading }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  const publish = await next(() =>
    page.getByRole("button", { name: "Publish changes", exact: true }).click(),
  );
  await expect(
    page.getByText("Live version " + publish.version, { exact: false }),
  ).toBeVisible();
  expect(await (await page.request.get(publicSite)).text()).toContain(heading);
  expect(
    (
      await page.request.post(api, {
        headers: { origin: admin },
        data: { action: "publish", revision: result.revision, live: 0 },
      })
    ).status(),
  ).toBe(409);
  expect(counter.size).toBe(2);

  await page.goto(path + "?module=pages");
  await page
    .getByLabel("Title", { exact: true })
    .fill("About the isolated test publication");
  await page
    .getByLabel("Approved plain text")
    .fill(
      "Original placeholder written only for this isolated website publication test.",
    );
  await page.getByLabel("Publish this page when applied").check();
  await next(() =>
    page.getByRole("button", { name: "Save page draft" }).click(),
  );
  await expect(
    page.getByRole("button", { name: "Publish page", exact: true }),
  ).toBeEnabled();
  expect((await page.request.get(publicSite + "/about")).status()).toBe(404);
  page.once("dialog", (dialog) => dialog.accept());
  await next(() =>
    page.getByRole("button", { name: "Publish page", exact: true }).click(),
  );
  expect((await page.request.get(publicSite + "/about")).status()).toBe(200);

  for (const [panel, button] of [
    ["navigation", "Customize header"],
    ["homepage", "Customize sections"],
    ["knowledge", "Customize Knowledge Centre"],
    ["footer", "Customize groups"],
  ]) {
    await page.goto(path + "?module=" + panel);
    const customize = page.getByRole("button", { name: button, exact: true });
    await customize.click();
    if (panel === "knowledge")
      await page.getByLabel("Title", { exact: true }).fill(learningHeading);
    if (panel === "footer")
      await page
        .getByLabel("Footer description", { exact: true })
        .fill(footerDescription);
    const saved = await next(() =>
      page.getByRole("button", { name: "Save draft", exact: true }).click(),
    );
    await expect(
      page.getByText("Draft revision " + saved.revision, { exact: false }),
    ).toBeVisible();
  }
  await page.goto(path + "?module=directories");
  await page
    .getByRole("combobox", { name: "Archive stories", exact: true })
    .selectOption("list");
  const layouts = await next(() =>
    page.getByRole("button", { name: "Save draft", exact: true }).click(),
  );
  await expect(
    page.getByText("Draft revision " + layouts.revision, { exact: false }),
  ).toBeVisible();
  await page.goto(path + "?module=search");
  await expect(page.getByRole("heading", { name: "Deployment indexing disabled" })).toBeVisible();
  await page.getByLabel("Site title suffix").fill("Review edition");
  const seo = await next(() =>
    page.getByRole("button", { name: "Save draft", exact: true }).click(),
  );
  await expect(page.getByText("Draft revision " + seo.revision, { exact: false })).toBeVisible();
  await page.screenshot({ path: "test-results/phase-07-7/after/indexing-settings.png" });
  expect((await (await page.request.get(publicSite + "/latest")).text()).includes("Review edition")).toBe(false);
  for (const panel of [
    "branding",
    "navigation",
    "homepage",
    "knowledge",
    "directories",
    "footer",
    "pages",
    "changes",
  ]) {
    await page.goto(path + "?module=" + panel);
    for (const width of [1440, 390, 320, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 1440 || width === 390)
        await page.screenshot({
          path: screenshots + panel + "-" + width + ".png",
        });
    }
  }
  const knowledge = async () =>
    (await page.request.get(publicSite + "/knowledge")).text();
  expect(await knowledge()).not.toContain(learningHeading);
  await page.goto(path + "?module=changes");
  page.once("dialog", (dialog) => dialog.accept());
  await next(() =>
    page.getByRole("button", { name: "Publish changes", exact: true }).click(),
  );
  expect(await knowledge()).toContain(learningHeading);
  expect(await (await page.request.get(publicSite)).text()).toContain(
    footerDescription,
  );
  const latest = await page.request.get(publicSite + "/latest");
  expect((await latest.text()).includes("stories compact-group")).toBe(true);
  expect(await latest.text()).toContain("Review edition");
  await page.goto(path + "/diagnostics");
  await expect(page.getByRole("heading", { name: "SEO and discoverability" })).toBeVisible();
  await page.screenshot({ path: "test-results/phase-07-7/after/seo-overview.png" });
});

test("Website validation links focus the field and saved feedback survives the revision refresh", async ({ page, browserName }) => {
  test.setTimeout(120000);
  const baseline = process.env.PHASE_078_CAPTURE === "before";
  await enroll(page, fixtures()[baseline ? "site-review-owner" : "site-accessibility-owner"], "Accessibility Fixture Owner");
  const destination = admin + "/site?module=branding";
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(destination);
  await page.getByRole("combobox", { name: "Appearance" }).first().selectOption("dark");
  const name = page.getByLabel("Site name", { exact: true });
  await name.fill("");
  await page.getByRole("button", { name: "Save draft", exact: true }).press("Enter");
  await expect(page.locator(".site-error")).toBeVisible();
  const evidence = "test-results/phase-07-8/" + (baseline ? "before" : "after") + "/" +
    (browserName === "chromium" ? "" : browserName + "-studio/");
  if (baseline) {
    await expect(page.locator(".site-error")).toContainText("name:");
    await expect(name).not.toHaveAttribute("aria-invalid", "true");
    await page.screenshot({ path: evidence + "website-error-320-dark.png" });
    return;
  }
  await expect(page.locator(".site-error")).toBeFocused();
  await page.screenshot({ path: evidence + "website-error-320-dark.png" });
  await page.getByRole("link", { name: "Site name", exact: true }).press("Enter");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Enter a site name of up to 80 characters.");
  const checked = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(checked.violations).toEqual([]);
  const updatedName = "Isolated accessibility site " + randomUUID().slice(0, 8);
  await name.fill(updatedName);
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  const save = page.getByRole("button", { name: "Save draft", exact: true });
  await expect(save).toBeEnabled();
  const saved = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/site" && response.request().method() === "POST");
  await save.press("Enter");
  expect((await saved).status()).toBe(200);
  await expect(page.getByText(/Draft revision \d+/)).toBeVisible();
  const feedback = page.getByRole("status").filter({ hasText: "Website draft saved." });
  await expect(feedback).toBeVisible();
  await expect(feedback).toBeFocused();
  await expect(page.getByLabel("Site name", { exact: true })).toHaveValue(updatedName);
  await page.screenshot({ path: evidence + "website-saved-320-dark.png" });
  await page.goto(admin + "/site?module=changes");
  const publish = page.getByRole("button", { name: "Publish changes", exact: true });
  await expect(publish).toBeEnabled();
  await publish.focus();
  await expect(publish).toBeFocused();
  await page.screenshot({ path: evidence + "website-review-320-dark.png" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.keyboard.press("Enter");
  await expect(publish).toBeFocused();
  const after = page.locator(".site-diff dd").filter({ hasText: updatedName });
  await expect(after).toHaveText(new RegExp("^After\\s*" + updatedName + "$"));
  const live = await page.request.get(process.env.TEST_BASE_URL!);
  expect(await live.text()).not.toContain(updatedName);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("combobox", { name: "Appearance" }).first().selectOption("light");
  await publish.focus();
  await page.screenshot({ path: evidence + "website-review-1440-light.png" });
});

test("website forms reflow in dark mode and preview requires an active private session", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const path = admin + "/site";
  const publicSite = process.env.TEST_BASE_URL!;
  const preview =
    "/site/preview?view=live&surface=home&theme=dark&revision=0";
  await enroll(page, fixtures()["site-review-owner"], "Publication Visual Review");
  const unhydrated = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  try {
    const serverPage = await unhydrated.newPage();
    await serverPage.goto(path);
    await expect(serverPage.locator(".site-fields")).toHaveAttribute(
      "disabled",
      "",
    );
    await expect(
      serverPage.locator(".site-title button").filter({
        hasText: "Preview saved settings",
      }),
    ).toBeDisabled();
  } finally {
    await unhydrated.close();
  }
  await page.goto(path);
  for (const theme of ["light", "dark"]) {
    await page.getByLabel("Appearance", { exact: true }).selectOption(theme);
    await expect(page.locator(".admin-workspace")).toHaveAttribute(
      "data-theme",
      theme,
    );
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        (
          await new AxeBuilder({ page })
            .include(".site-workspace")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map((node) => node.target),
        })),
      ).toEqual([]);
    }
  }
  for (const panel of [
    "branding",
    "navigation",
    "homepage",
    "knowledge",
    "directories",
    "footer",
    "pages",
    "changes",
  ]) {
    await page.goto(path + "?module=" + panel);
    await expect(page.locator(".admin-workspace")).toHaveAttribute(
      "data-theme",
      "dark",
    );
    for (const width of [1440, 390, 320, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 1440 || width === 390)
        await page.screenshot({
          path: `test-results/phase-07-6/after/${panel}-${width}-dark.png`,
        });
    }
  }
  await page.goto(path);
  const name = page.getByLabel("Site name", { exact: true });
  const originalName = await name.inputValue();
  await name.fill("");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator(".site-error[role=alert]")).toBeFocused();
  expect(
    (
      await new AxeBuilder({ page })
        .include(".site-error")
        .withRules(["color-contrast"])
        .analyze()
    ).violations.map((violation) => violation.id),
  ).toEqual([]);
  await page.screenshot({
    path: "test-results/phase-07-6/after/branding-validation.png",
  });
  await name.fill(originalName);

  const response = await page.request.get(admin + preview);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
  expect(await response.text()).toContain("Private website preview");
  await page.goto(admin + preview);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".reader .mast")).toBeVisible();
  await page.screenshot({
    path: "test-results/phase-07-6/after/preview-full-desktop-dark.png",
  });
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.context().clearCookies();
  const unauthenticated = await page.request.get(admin + preview);
  const denied = await unauthenticated.text();
  expect(denied.includes("site-preview-banner")).toBe(false);
  await page.goto(admin + preview);
  await expect(page).toHaveURL(admin + "/login");
  expect((await page.request.get(publicSite + preview)).status()).toBe(404);

  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 900 },
  });
  try {
    const reader = await context.newPage();
    await reader.goto(publicSite);
    const menu = reader.locator("header noscript details");
    await menu.locator("summary").click();
    await expect(
      menu.getByRole("link", { name: "Latest", exact: true }),
    ).toHaveAttribute("href", "/latest");
  } finally {
    await context.close();
  }
});
