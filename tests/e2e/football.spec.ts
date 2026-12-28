import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { verifyLongAnalysis } from "../helpers/discovery-article";
import { verifyLearningGuide } from "../helpers/learning-guide";
import { emailText, fragmentToken, totp } from "../helpers/identity";
const admin = process.env.TEST_ADMIN_URL!;
test.use({ screenshot: "off", trace: "off" });
async function enroll(page: Page, key: string) {
  await page.waitForTimeout(11000);
  const fixture = JSON.parse(
    readFileSync(".test-fixtures/workspace.json", "utf8"),
  )[key];
  try {
    await page.goto(admin + "/accept-invitation#token=" + fixture.token);
  } catch {
    throw new Error("Isolated invitation screen did not finish loading");
  }
  await page.getByLabel("Your name").fill("Synthetic " + key);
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
  await expect(page).toHaveURL(admin + "/mfa", { timeout: 15000 });
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await page.locator(".secret-key").innerText();
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your workspace, in context.",
  );
}
async function select(page: Page, label: string, name: string) {
  const field = page.getByRole("combobox", { name: label, exact: true });
  await field.fill(name);
  const option = page.getByRole("option", { name, exact: true });
  await expect(option).toBeVisible();
  await field.press("Enter");
}
test("football records, section configuration, placement preview and responsive themes", async ({
  page,
  browser,
}) => {
  test.setTimeout(420000);
  page.setDefaultTimeout(15000);
  const external: string[] = [];
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  page.on("request", (request) => {
    if (
      ![
        new URL(admin).origin,
        new URL(process.env.TEST_BASE_URL!).origin,
      ].includes(new URL(request.url()).origin) &&
      request.url().startsWith("http")
    )
      external.push(request.url());
  });
  await enroll(page, "football-owner");
  const suffix = randomUUID().slice(0, 8),
    comp = "Browser League " + suffix,
    home = "Browser Home " + suffix,
    away = "Browser Away " + suffix;
  async function createHub(resource: string, name: string) {
    await page.goto(admin + "/" + resource);
    await page
      .getByRole("button", {
        name:
          resource === "competitions" ? "Create competition" : "Create team",
        exact: true,
      })
      .click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page
      .getByLabel("Original editorial overview")
      .fill("Synthetic original overview used only by isolated browser tests.");
    await page.getByLabel("Public visibility intent").check();
    await page.getByLabel("Editorial hub is ready", { exact: false }).check();
    await page
      .getByRole("button", {
        name: resource === "competitions" ? "Save competition" : "Save team",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name, exact: true }),
    ).toBeVisible();
    return page.url();
  }
  const compUrl = await createHub("competitions", comp);
  expect(runtimeErrors).toEqual([]);
  await page
    .getByRole("button", { name: "Move news section up", exact: true })
    .click();
  await page.getByLabel("news display label").fill("Editorial News");
  const [sectionResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith("/api/football/sections") &&
        response.request().method() === "POST",
    ),
    page
      .getByRole("button", { name: "Save section configuration", exact: true })
      .click(),
  ]);
  expect(sectionResponse.status()).toBe(200);
  await page.reload();
  await expect(page.getByLabel("news display label")).toHaveValue(
    "Editorial News",
  );
  const homeUrl = await createHub("teams", home);
  await createHub("teams", away);
  await page.goto(admin + "/seasons");
  await page
    .getByRole("button", { name: "Create season", exact: true })
    .click();
  await page
    .getByLabel("Season / edition name", { exact: true })
    .fill("Browser Edition " + suffix);
  await select(page, "Competition", comp);
  await select(page, "Participating teams", home);
  await select(page, "Participating teams", away);
  await page.getByLabel("Season lifecycle").selectOption("active");
  await page.getByRole("button", { name: "Save season", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Browser Edition " + suffix,
  );
  await page.goto(admin + "/fixtures");
  await page
    .getByRole("button", { name: "Create fixture", exact: true })
    .click();
  await select(page, "Competition", comp);
  await select(
    page,
    "Season or edition",
    comp + " / Browser Edition " + suffix,
  );
  await select(page, "Home team", home);
  await select(page, "Away team", away);
  await page.getByLabel("Kickoff date and local time").fill("2027-01-20T19:30");
  await page.getByRole("button", { name: "Save fixture", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    home + " vs " + away,
  );
  const fixtureUrl = page.url();
  await page.getByLabel("Kickoff date and local time").fill("2027-01-21T19:30");
  await page.getByRole("button", { name: "Save fixture", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Football record saved." }),
  ).toBeVisible();
  expect(page.url()).toBe(fixtureUrl);
  await page
    .getByRole("button", { name: "Add verified alias", exact: true })
    .click();
  await page.getByLabel("External source namespace").fill("synthetic:test");
  await page
    .getByLabel("External fixture identifier")
    .fill("browser-" + suffix);
  await page
    .getByLabel("Editorial verification details")
    .fill("Explicit isolated browser same-match verification.");
  await page.getByLabel("I verified the teams", { exact: false }).check();
  await page
    .getByRole("button", { name: "Confirm verified alias", exact: true })
    .click();
  await expect(
    page.getByRole("table", { name: "Fixture aliases", exact: true }),
  ).toContainText("browser-" + suffix);
  await page
    .getByRole("button", { name: "Verification history", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: "Fixture alias verification history",
      exact: true,
    }),
  ).toContainText("Explicit isolated browser same-match verification.");
  await page.keyboard.press("Escape");
  await page.goto(admin + "/articles/new");
  await page
    .getByLabel("Article title", { exact: true })
    .fill("Browser Football Placement " + suffix);
  await page
    .getByRole("textbox", { name: "Article body", exact: true })
    .fill("Independent synthetic browser reporting.");
  await expect(page).toHaveURL(/\/articles\/[a-f0-9-]{36}$/);
  await page
    .getByText("Football associations & placement", { exact: true })
    .click();
  await select(page, "Associated competitions", comp);
  await expect(
    page.getByText(
      "Choose and confirm at least one section to save this association.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Confirm suggested sections:/ })
    .click();
  await page.getByLabel("About Competition", { exact: true }).check();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator(".draft-status")).toContainText("Saved privately");
  await page
    .getByRole("button", { name: "Preview destinations", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Article placement preview",
    exact: true,
  });
  await expect(dialog).toContainText(comp);
  await expect(dialog).toContainText("Current published placements");
  await expect(dialog).toContainText("Proposed canonical article URL");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.evaluate(() => scrollTo(0, 0));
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
    ).violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
  ).toEqual([]);
  await page.screenshot({
    path: "test-results/football-placement-320.png",
    fullPage: true,
  });
  await page.goto(compUrl);
  await select(
    page,
    "Primary article candidate",
    "Browser Football Placement " + suffix,
  );
  const [primaryResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith("/api/football/primary") &&
        response.request().method() === "POST",
    ),
    page
      .getByRole("button", { name: "Save primary selection", exact: true })
      .click(),
  ]);
  expect(primaryResponse.status()).toBe(200);
  await expect(page.getByText(/Pending exact working version/)).toBeVisible();
  await select(
    page,
    "Featured articles",
    "Browser Football Placement " + suffix,
  );
  const [featuredResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith("/api/football/featured") &&
        response.request().method() === "POST",
    ),
    page
      .getByRole("button", { name: "Save featured articles", exact: true })
      .click(),
  ]);
  expect(featuredResponse.status()).toBe(200);
  await page.reload();
  await expect(page.locator(".football-featured-list")).toContainText(
    "Browser Football Placement " + suffix,
  );
  for (const width of [320, 1440])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.getByLabel("Appearance", { exact: true }).selectOption(theme);
      await page.evaluate(() => scrollTo(0, 0));
      if (
        !(await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ))
      ) {
        console.log(
          "Football reflow diagnostic",
          await page.locator("main *").evaluateAll((elements) =>
            elements
              .filter(
                (element) =>
                  element.getBoundingClientRect().right > innerWidth + 1,
              )
              .slice(0, 20)
              .map((element) => ({
                tag: element.tagName,
                classes: element.className,
                width: Math.round(element.getBoundingClientRect().width),
                right: Math.round(element.getBoundingClientRect().right),
              })),
          ),
        );
        await page.screenshot({
          path: "test-results/football-overflow.png",
          fullPage: true,
        });
      }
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
        ).violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((node) => ({
            target: node.target,
            summary: node.failureSummary,
          })),
        })),
      ).toEqual([]);
      await page.screenshot({
        path: `test-results/football-${width}-${theme}.png`,
        fullPage: true,
      });
    }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(admin + "/competitions?q=" + encodeURIComponent(comp));
  await expect(page.getByRole("table")).toContainText(comp);
  await page.goto(fixtureUrl);
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm archive", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Restore", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm restore", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Archive", exact: true }),
  ).toBeVisible();
  await verifyLongAnalysis(page, {
    suffix,
    competitionId: new URL(compUrl).pathname.split("/").at(-1)!,
    teamId: new URL(homeUrl).pathname.split("/").at(-1)!,
    fixtureId: new URL(fixtureUrl).pathname.split("/").at(-1)!,
  });
  await verifyLearningGuide(
    page,
    suffix,
    new URL(compUrl).pathname.split("/").at(-1)!,
  );
  const writerContext = await browser.newContext(),
    writer = await writerContext.newPage();
  await enroll(writer, "football-writer");
  await writer.goto(admin + "/competitions");
  await expect(
    writer.getByRole("button", { name: "Create competition", exact: true }),
  ).toHaveCount(0);
  const denied = await writer.request.post(admin + "/api/football/hub-save", {
    data: {},
    headers: { origin: admin },
  });
  expect(denied.status()).toBeGreaterThanOrEqual(400);
  await writerContext.close();
  expect(external).toEqual([]);
  expect(runtimeErrors).toEqual([]);
});
