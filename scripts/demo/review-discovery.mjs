import { chromium, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { createServer, connect } from "node:net";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const demo = process.env.PORT !== "3000";
const origin = demo ? "http://127.0.0.1:3001" : "http://localhost:3000";
const relay = createServer((client) => {
  const server = connect(3000, "127.0.0.1");
  client.on("error", () => server.destroy());
  server.on("error", () => client.destroy());
  client.pipe(server).pipe(client);
});
if (demo)
  await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: origin,
  reducedMotion: "reduce",
  hasTouch: true,
});
const page = await context.newPage();
const root = "test-results/phase-07-4";
const pages = {
  leagues: "/leagues",
  competitions: "/competitions",
  teams: "/teams",
  ...(demo
    ? {
        competition: "/competitions/coastal-league",
        team: "/teams/harbour-athletic",
      }
    : {}),
  analysis: "/match-analysis",
  pre: "/match-analysis/pre-match",
  post: "/match-analysis/post-match",
};
const cases = [],
  issues = [];
const interactionsOnly = process.env.REVIEW_INTERACTIONS_ONLY === "1";
context.on("request", (req) => {
  if (req.url().startsWith("http") && new URL(req.url()).origin !== origin)
    issues.push("unexpected external request " + req.url());
});
page.on("pageerror", (error) => issues.push(error.message));
async function go(path) {
  const response = await page.goto(path);
  assert.equal(response.status(), 200, path);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = "eager";
        return image.decode().catch(() => null);
      }),
    );
  });
}
const capture = (name, fullPage = false) =>
  page.screenshot({ path: root + "/after/" + name + ".png", fullPage });
const storyLinks = () =>
  page
    .locator("main a[href*='/articles/']")
    .evaluateAll((nodes) => nodes.map((node) => new URL(node.href).pathname));
const tileLinks = () =>
  page
    .locator(".entity-card a")
    .evaluateAll((nodes) => nodes.map((node) => new URL(node.href).pathname));
try {
  const widths = demo
    ? [
        [1440, 900],
        [390, 844],
        [320, 800],
        [768, 950],
        [1024, 850],
        [1280, 800],
        [1920, 1080],
      ]
    : [
        [1440, 900],
        [320, 800],
      ];
  for (const [width, height] of interactionsOnly ? [] : widths) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await context.addCookies([
        { url: origin, name: "reader_theme", value: theme },
      ]);
      for (const [name, path] of Object.entries(pages)) {
        const key = (demo ? "" : "empty-") + name + "-" + width + "-" + theme;
        await go(path);
        await expect(page.locator(".reader")).toHaveAttribute(
          "data-theme",
          theme,
        );
        await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
          "href",
          origin + path,
        );
        await expect(page.locator("meta[name=robots]")).toHaveAttribute(
          "content",
          /noindex/,
        );
        const metrics = await page.evaluate(() => {
          function box(selector) {
            const r = document.querySelector(selector)?.getBoundingClientRect();
            return r
              ? [r.x, r.y, r.width, r.height, r.bottom].map(Math.round)
              : null;
          }
          const rows = {};
          for (const photo of document.querySelectorAll(".stories .photo")) {
            const { y, height } = photo.getBoundingClientRect();
            (rows[Math.round(y)] ??= []).push(height);
          }
          const font = getComputedStyle(document.querySelector("h1"));
          return {
            mast: box(".bar"),
            h1: box("h1"),
            hero: box(".entity-hero,.match-hero"),
            form: box(".discover-form,.filter-bar"),
            first: box(".entity-card,.tile,.analysis-feature-grid"),
            headingCount: document.querySelectorAll("h1").length,
            overflow: document.documentElement.scrollWidth > innerWidth,
            broken: [...document.images].filter((image) => !image.naturalWidth)
              .length,
            maxRowDelta: Math.max(
              0,
              ...Object.values(rows).map(
                (values) => Math.max(...values) - Math.min(...values),
              ),
            ),
            font: [
              font.fontFamily,
              font.fontWeight,
              font.fontSize,
              document.fonts.check(
                font.fontWeight + " 16px " + font.fontFamily,
              ),
            ],
            ttfb: Math.round(
              performance.getEntriesByType("navigation")[0].responseStart,
            ),
          };
        });
        cases.push({ key, ...metrics });
        if (
          metrics.overflow ||
          metrics.broken ||
          metrics.maxRowDelta > 2 ||
          metrics.headingCount !== 1 ||
          !metrics.font[3]
        )
          issues.push(key + " bounds");
        if (demo && [390, 1440].includes(width)) {
          if (!metrics.first || metrics.first[1] >= height)
            issues.push(key + " first result below fold");
          await capture(key);
          await capture(key + "-full", true);
        }
        if (!demo && theme === "light") {
          await expect(page.locator(".discover-empty")).toBeVisible();
          await capture(key);
        }
        if ([320, 1440].includes(width)) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          issues.push(
            ...violations.map(
              (v) => key + " " + v.id + " " + JSON.stringify(v.nodes[0].target),
            ),
          );
        }
      }
    }
    console.log("Checked", width);
  }
  if (demo) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await context.addCookies([
      { url: origin, name: "reader_theme", value: "light" },
    ]);
    await go("/competitions?format=domestic-cup");
    await expect(page.locator(".entity-card").first()).toBeVisible();
    assert(
      (await page.locator(".entity-card").allTextContents()).every((text) =>
        text.includes("Domestic cup"),
      ),
    );
    await go("/teams");
    const first = await tileLinks();
    await page.getByRole("link", { name: "Next", exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    const second = await tileLinks();
    assert.equal(new Set([...first, ...second]).size, 24);
    await go("/teams?competition=coastal-league&season=2025-26");
    const historic = await tileLinks();
    assert.equal(historic.length, 12);
    await go("/teams?competition=highland-division&season=2026-27");
    assert.equal(
      (await tileLinks()).filter((item) => historic.includes(item)).length,
      0,
    );
    await go("/teams?q=Harbour");
    assert.deepEqual(await tileLinks(), ["/teams/harbour-athletic"]);
    await go("/teams?q=%3Cscript%3E");
    await expect(page.locator(".discover-empty")).toBeVisible();
    assert.equal(await page.locator("main script").count(), 0);

    await go("/competitions/coastal-league?section=match-analysis");
    await expect(
      page
        .getByRole("navigation", { name: "Coastal League sections" })
        .locator("[aria-current=page]"),
    ).toHaveText("Match Analysis");
    await capture("competition-section-1440", true);
    await go("/teams/harbour-athletic?section=news");
    await capture("team-section-1440", true);
    await go("/competitions/coastal-league?section=members&season=2025-26");
    await expect(page.getByLabel("Team membership season")).toHaveValue(
      "2025-26",
    );
    await capture("historic-members-1440", true);

    await go("/match-analysis");
    const analysis = await storyLinks();
    await page.getByRole("link", { name: "Next", exact: true }).click();
    await expect(
      page.locator(".discover-pager [aria-current=page]"),
    ).toHaveText("Page 2");
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      origin + "/match-analysis?page=2",
    );
    const secondAnalysis = await storyLinks();
    assert.equal(analysis.length + secondAnalysis.length, 8);
    assert.equal(new Set([...analysis, ...secondAnalysis]).size, 8);
    await capture("analysis-page-2", true);
    await go("/match-analysis?type=pre-match-analysis&team=Harbour%20Athletic");
    assert.equal(new URL(page.url()).pathname, "/match-analysis/pre-match");
    assert.equal(
      new URL(page.url()).searchParams.get("team"),
      "Harbour Athletic",
    );
    await expect(page.locator(".analysis-group .tile")).toHaveCount(1);
    await expect(page.locator(".analysis-group .kicker").first()).toContainText(
      "Pre-match",
    );
    await page
      .locator(".filter-bar")
      .getByRole("link", { name: "Post-match", exact: true })
      .click();
    await expect(page).toHaveURL(/\/post-match\?team=harbour-athletic$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/pre-match\?team=Harbour\+Athletic$/);
    await page.setViewportSize({ width: 390, height: 844 });
    await go("/match-analysis/pre-match?competition=coastal-league");
    await page.locator(".filter-bar summary").press("Enter");
    await expect(
      page.getByRole("form", { name: "Filter analysis" }),
    ).toBeVisible();
    await capture("filters-open-390");
    await page.locator("input[name=date]").fill("2099-01-01");
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.locator(".discover-empty")).toBeVisible();
    await capture("analysis-empty-390");
    await page
      .getByRole("link", { name: "Clear filters", exact: false })
      .click();
    await expect(page).toHaveURL(origin + "/match-analysis/pre-match");
    const article = await page
      .locator(".analysis-group .tile a")
      .first()
      .getAttribute("href");
    await go(article);
    await expect(page.locator("[data-reading=analysis]")).toBeVisible();
    await expect(page.locator(".reading-match")).toBeVisible();
    await capture("existing-canonical-analysis-390");
    await go("/");
    await expect(page.locator(".feature .lead")).toBeVisible();
    await capture("homepage-390");
    const menu = page.getByRole("button", { name: "Open menu" });
    await menu.press("Enter");
    await expect(page.getByRole("dialog", { name: "Site menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    const plain = await browser.newContext({
      baseURL: origin,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const serverPage = await plain.newPage();
    await serverPage.goto("/teams");
    await serverPage
      .getByRole("searchbox", { name: "Find a team" })
      .fill("Harbour");
    await serverPage
      .getByRole("button", { name: "Search", exact: true })
      .click();
    await expect(serverPage.locator(".entity-card")).toHaveCount(1);
    await serverPage.goto("/match-analysis/post-match");
    await serverPage.locator(".filter-bar summary").click();
    await expect(
      serverPage.getByRole("button", { name: "Apply" }),
    ).toBeVisible();
    await plain.close();

    await page.emulateMedia({ colorScheme: "dark" });
    await context.clearCookies({ name: "reader_theme" });
    await page.setViewportSize({ width: 320, height: 800 });
    await go("/teams/harbour-athletic");
    await expect(page.locator(".reader")).toHaveAttribute(
      "data-theme",
      "system",
    );
    assert.equal(
      await page
        .locator(".reader")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(10, 18, 32)",
    );
    await menu.press("Enter");
    await page
      .getByRole("dialog", { name: "Site menu" })
      .getByRole("button", { name: /^light$/i })
      .click();
    await page.keyboard.press("Escape");
    await go("/teams/harbour-athletic");
    await expect(page.locator(".reader")).toHaveAttribute(
      "data-theme",
      "light",
    );
    await page.evaluate(() => {
      document.querySelector(".entity-hero h1").textContent =
        "Clube Recreativo de São José da Costa Atlântica e Bairro do Porto";
      document.querySelector(".discover-tabs a:last-child").textContent =
        "História, património e jornadas de competição";
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await capture("long-identity-section-320");
    const feeds = await Promise.all(
      ["/sitemap.xml", "/rss.xml"].map(async (path) =>
        (await page.request.get(path)).text(),
      ),
    );
    for (const state of ["draft", "review", "schedule", "withdrawal"]) {
      const slug = "demo-private-" + state + "-rehearsal";
      assert(feeds.every((feed) => !feed.includes(slug)));
      assert.equal((await page.request.get("/articles/" + slug)).status(), 404);
    }
    assert.equal(
      (await page.request.get("/competitions/not-a-public-hub")).status(),
      404,
    );
    assert.equal(
      (
        await page.request.get(
          "/teams/harbour-athletic?section=no-such-section",
        )
      ).status(),
      404,
    );
    assert.equal(
      (
        await page.request.get("/match-analysis/post-match/immutable-article")
      ).status(),
      404,
    );
    assert.equal(
      (await page.request.get("/media/invalid/thumb.webp")).status(),
      404,
    );
  }
  assert.deepEqual(issues, []);
  console.log("Passed", cases.length, "viewport/theme cases");
} catch (error) {
  issues.push(error.message);
  throw error;
} finally {
  mkdirSync(root, { recursive: true });
  writeFileSync(
    root +
      "/" +
      (demo ? "demo" : "main") +
      (interactionsOnly ? "-interactions" : "") +
      ".json",
    JSON.stringify({ cases, issues }, null, 2),
  );
  await browser.close();
  relay.close();
}
