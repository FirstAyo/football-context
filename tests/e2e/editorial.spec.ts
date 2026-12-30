import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { emailText, fragmentToken, totp } from "../helpers/identity";
const admin = process.env.TEST_ADMIN_URL!;
test.use({ screenshot: "off", trace: "off" });
async function enroll(page: Page, key: string) {
  const fixture = JSON.parse(
    readFileSync(".test-fixtures/workspace.json", "utf8"),
  )[key];
  await page.goto(admin + "/accept-invitation#token=" + fixture.token);
  await page.getByLabel("Your name").fill("Editorial Browser " + key);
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
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await page.locator(".secret-key").innerText();
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your workspace, in context.",
  );
}
test("editorial writing, recovery, conflicts, previews, media and accessible themes", async ({
  page,
  context,
}) => {
  test.setTimeout(240000);
  page.setDefaultTimeout(15000);
  await page.waitForTimeout(11000);
  await enroll(page, "editorial-owner");
  console.log("Editorial session enrolled");
  for (const path of [
    "/api/editorial/articles",
    "/admin/api/editorial/articles",
    "/admin/articles/new",
  ]) {
    const denied = await context.request.get(process.env.TEST_BASE_URL + path);
    expect([403, 404]).toContain(denied.status());
    expect(denied.headers()["set-cookie"]).toBeUndefined();
  }
  const external: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(admin).origin)
      external.push(request.url());
  });
  const suffix = randomUUID().slice(0, 8);
  await page.goto(admin + "/tags");
  await page.getByRole("button", { name: "Create tag", exact: true }).click();
  await page
    .getByLabel("Name", { exact: true })
    .fill("Original context " + suffix);
  await page.getByRole("button", { name: "Save tag", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("Original context " + suffix, { exact: true }),
  ).toBeVisible();
  await page.goto(admin + "/authors");
  await page
    .getByRole("button", { name: "Create author profile", exact: true })
    .click();
  await page.getByLabel("Display name").fill("Original Test Byline " + suffix);
  await page
    .getByLabel("Biography")
    .fill("Disposable browser fixture for editorial attribution.");
  await page.getByRole("button", { name: "Save author profile" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  console.log("Editorial taxonomy/profile created");
  await page.goto(admin + "/articles/new");
  await page
    .getByLabel("Article title", { exact: true })
    .fill("Understanding the press " + suffix);
  const body = page.getByRole("textbox", { name: "Article body", exact: true });
  await expect(body).toBeVisible();
  await body.fill("Original reporting explains how teams press together.");
  await expect(page).toHaveURL(/\/articles\/[a-f0-9-]{36}$/, {
    timeout: 15000,
  });
  await expect(page.locator(".draft-status")).toContainText("Saved privately");
  await expect(page.locator(".rich-editor .a-alert.error")).toHaveCount(0);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await page
    .getByRole("combobox", { name: "Tags", exact: true })
    .fill("Original context " + suffix);
  await expect(
    page.getByRole("option", {
      name: "Original context " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Tags", exact: true })
    .press("Enter");
  await page
    .getByRole("combobox", { name: "Authors", exact: true })
    .fill("Original Test Byline " + suffix);
  await expect(
    page.getByRole("option", {
      name: "Original Test Byline " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Authors", exact: true })
    .press("Enter");
  await page
    .getByRole("button", { name: "Import or paste Markdown", exact: true })
    .click();
  await page
    .getByLabel("Markdown input", { exact: true })
    .fill(
      "## How the press works\n\nA clear **collective** idea.\n\n- First defender\n- Supporting midfield",
    );
  await page
    .getByRole("button", { name: "Preview conversion", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Replace body with reviewed Markdown" })
    .click();
  await expect(body.locator("h2")).toHaveText("How the press works");
  await expect(body.locator("strong")).toHaveText("collective");
  await body.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Insert or manage table" }).click();
  await page
    .getByLabel("Table caption", { exact: true })
    .fill("Pressing responsibilities");
  await page.getByRole("button", { name: "Insert table with headers" }).click();
  await expect(body.locator("table caption")).toHaveText(
    "Pressing responsibilities",
  );
  await expect(body.locator("th")).toHaveCount(3);
  for (const [index, label] of ["Role", "Action", "Support"].entries()) {
    await body.locator("th").nth(index).click();
    await page.keyboard.insertText(label);
  }
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator(".draft-status")).toContainText("Saved privately");
  const savedTable = await (
    await context.request.get(admin + "/api/editorial/articles/" + id)
  ).json();
  expect(JSON.stringify(savedTable.snapshot.body)).toContain(
    "Pressing responsibilities",
  );
  await page.reload();
  await expect(body.locator("table caption")).toHaveText(
    "Pressing responsibilities",
  );
  await page
    .getByRole("button", { name: "Export Markdown", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("lossy");
  await expect(page.getByLabel("Markdown export")).toContainText(
    "How the press works",
  );
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  console.log("Editor Markdown/table/export completed");
  await page.route("**/api/editorial/save", (route) => route.abort());
  await page
    .getByLabel("Subtitle (optional)")
    .fill("Encrypted recovery content " + suffix);
  await expect(page.locator(".writing-footnote")).toContainText(
    "Unsaved edits encrypted",
  );
  await expect(page.locator(".draft-status")).toContainText("Save failed", {
    timeout: 15000,
  });
  const unloadDialog = page.waitForEvent("dialog");
  const reload = page.reload();
  const dialog = await unloadDialog;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.accept();
  await reload;
  await expect(
    page.getByRole("dialog", { name: "Recover unsaved edits?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Recover edits/ }).click();
  await expect(page.getByLabel("Subtitle (optional)")).toHaveValue(
    "Encrypted recovery content " + suffix,
  );
  await page.unroute("**/api/editorial/save");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator(".draft-status")).toContainText("Saved privately");
  const current = await (
    await context.request.get(admin + "/api/editorial/articles/" + id)
  ).json();
  await page.route("**/api/editorial/save", (route) => route.abort());
  await page.getByLabel("Subtitle (optional)").fill("Local concurrent edits");
  await expect(page.locator(".draft-status")).toContainText("Save failed", {
    timeout: 15000,
  });
  const response = await context.request.post(admin + "/api/editorial/save", {
    headers: { origin: admin },
    data: {
      id,
      version: current.version,
      mutationId: randomUUID(),
      reason: "manual",
      article: { ...current.snapshot, subtitle: "Server concurrent edit" },
    },
  });
  expect(response.ok()).toBeTruthy();
  await page.unroute("**/api/editorial/save");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "A newer draft version exists" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Discard local edits and load server" })
    .click();
  await expect(page.getByLabel("Subtitle (optional)")).toHaveValue(
    "Server concurrent edit",
  );
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Understanding the press",
  );
  await expect(page.locator(".article-prose h2")).toHaveText(
    "How the press works",
  );
  expect(
    await page.locator('meta[name="robots"]').getAttribute("content"),
  ).toContain("noindex");
  expect(
    (
      await context.request.get(
        process.env.TEST_BASE_URL + "/articles/understanding-the-press",
      )
    ).status(),
  ).toBe(404);
  await page.goto(admin + "/media");
  await expect(page.locator(".media-browser")).toHaveAttribute(
    "data-ready",
    "true",
  );
  const rejectedUpload = page.waitForResponse(
    (response) =>
      response.url().includes("/api/editorial/upload") &&
      response.request().method() === "POST",
  );
  await page.getByLabel("Upload images", { exact: true }).setInputFiles({
    name: "invalid.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  expect((await rejectedUpload).status()).toBe(415);
  await expect(page.locator(".media-browser").getByRole("alert")).toContainText(
    "JPEG, PNG, WebP or AVIF",
  );
  await page.getByLabel("Upload images", { exact: true }).setInputFiles({
    name: "original-test.png",
    mimeType: "image/png",
    buffer: readFileSync(".test-fixtures/editorial-image.png"),
  });
  await expect(
    page
      .getByRole("button", {
        name: "Edit image original-test.webp",
        exact: true,
      })
      .first(),
  ).toBeVisible({ timeout: 15000 });
  await page
    .getByRole("button", { name: "Edit image original-test.webp", exact: true })
    .first()
    .click();
  await page
    .getByLabel("Reusable alternative text")
    .fill("An original green test illustration");
  await page.getByLabel("Photographer / credit").fill("Browser test fixture");
  await page.getByRole("button", { name: "Save image metadata" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Image delivery", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Image delivery" })).toBeVisible();
  await expect(page.getByText("Private delivery only", { exact: true })).toBeVisible();
  await expect(async () => {
    await page.reload();
    await expect(page.getByText(/480 × 300 · AVIF/)).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 18000 });
  const assetId = new URL(page.url()).pathname.split("/").at(-1);
  expect(assetId).toMatch(/^[a-f0-9-]{36}$/);
  const guessed = await context.request.get(
    process.env.TEST_BASE_URL + "/media/" + assetId + "/v1-480.avif",
    { headers: { "If-None-Match": "*" } },
  );
  expect(guessed.status()).toBe(404);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/phase-07-7/after/media-derivatives.png" });
  for (const [width, height, label] of [
    [1440, 1000, "desktop"],
    [390, 844, "mobile"],
    [320, 800, "narrow"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(admin + "/articles/" + id);
    await expect(
      page.getByRole("textbox", { name: "Article body", exact: true }),
    ).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await page.getByLabel("Appearance").selectOption(theme);
      await expect(page.locator(".admin-workspace")).toHaveAttribute(
        "data-theme",
        theme,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      expect(
        await page.locator(".article-settings").evaluate((panel) => {
          const bounds = panel.getBoundingClientRect();
          return Array.from(
            panel.querySelectorAll("input,select,textarea,button"),
          ).every((element) => {
            const rect = element.getBoundingClientRect();
            return (
              !rect.width ||
              (rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1)
            );
          });
        }),
      ).toBeTruthy();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations).toEqual([]);
      if (label !== "narrow")
        await page.screenshot({
          path: `test-results/phase04-editor-${label}-${theme}.png`,
          fullPage: true,
        });
      if (label !== "narrow" && theme === "light") {
        await page.getByText("SEO & social preview", { exact: true }).click();
        await expect(page.getByText("Canonical path for this revision")).toBeVisible();
        await page.screenshot({
          path: "test-results/phase-07-7/after/article-seo-" + label + ".png",
          fullPage: true,
        });
      }
    }
  }
  expect(external).toEqual([]);
});
