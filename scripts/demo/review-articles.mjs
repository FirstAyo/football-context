import { createServer, connect } from "node:net";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const origin = "http://127.0.0.1:3001";
const relay = createServer((client) => {
  const app = connect(3000, "127.0.0.1");
  client.on("error", () => app.destroy());
  app.on("error", () => client.destroy());
  client.pipe(app).pipe(client);
});
await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: origin,
  reducedMotion: "reduce",
});
const page = await context.newPage();
const root = "test-results/phase-07-3";
const views = {
  standard: "demo-orchard-vale-turns-to-the-loan-market-for-a-keeper",
  pre: "demo-harbour-athletic-v-westmere-the-space-behind-the-first-press",
  post: "demo-the-switch-that-freed-meridian-at-kingsport",
  guide: "demo-offside-one-pass-at-a-time",
};
const widths = [
  [1440, 900],
  [390, 844],
  [320, 800],
  [768, 900],
  [1024, 850],
  [1280, 800],
  [1920, 1080],
];
const results = [],
  problems = [];
const variants = {
  standard: "editorial",
  pre: "analysis",
  post: "analysis",
  guide: "guide",
};
page.on("pageerror", (error) =>
  problems.push("Browser error: " + error.message),
);
const url = (slug) => "/articles/" + slug;
const capture = (name, fullPage = false) =>
  page.screenshot({
    path: root + "/after/" + name + ".png",
    fullPage,
  });
async function go(path, eager = true) {
  const response = await page.goto(path);
  assert.equal(response.status(), 200, path);
  await page.evaluate(async (loadImages) => {
    await document.fonts.ready;
    if (loadImages)
      await Promise.all(
        [...document.images].map((img) => {
          img.loading = "eager";
          return img.decode().catch(() => null);
        }),
      );
  }, eager);
}

try {
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await context.addCookies([
        { url: origin, name: "reader_theme", value: theme },
      ]);
      for (const [view, slug] of Object.entries(views)) {
        const sample = [1440, 390].includes(width);
        const key = [view, width, theme].join("-");
        await go(url(slug));
        await expect(page.locator("[data-reading]")).toHaveAttribute(
          "data-reading",
          variants[view],
        );
        const metrics = await page.evaluate(() => {
          const box = (selector) => {
            const rect = document
              .querySelector(selector)
              ?.getBoundingClientRect();
            return rect
              ? [rect.x, rect.top, rect.width, rect.height, rect.bottom].map(
                  Math.round,
                )
              : null;
          };
          const font = (selector) => {
            const style = getComputedStyle(document.querySelector(selector));
            return [
              style.fontFamily,
              style.fontSize,
              style.fontWeight,
              document.fonts.check(
                style.fontWeight + " 16px " + style.fontFamily,
              ),
            ];
          };
          const links = [
            ...document.querySelectorAll(
              ".reading-rail-card a, .reading-related h3 a,.reading-sidebar .reading-series ol a",
            ),
          ];
          return {
            h1: box(".reading-masthead h1"),
            cover: box(".reading-cover picture"),
            prose: box(".reading-prose"),
            rail: box(".reading-sidebar"),
            fixture: box(".reading-match"),
            byline: box(".reading-meta-row"),
            overflow: document.documentElement.scrollWidth > innerWidth,
            broken: [...document.images].filter((image) => !image.naturalWidth)
              .length,
            headingCount: document.querySelectorAll("h1").length,
            repeated:
              links.length !== new Set(links.map((link) => link.href)).size,
            titleFont: font("h1"),
            bodyFont: font(".reading-prose"),
            dates: [...document.querySelectorAll(".reading-dates time")].map(
              (time) => time.dateTime,
            ),
            badHeadingLinks: [
              ...document.querySelectorAll("[data-reading-toc] a"),
            ].filter(
              (link) =>
                !document.getElementById(
                  decodeURIComponent(link.hash.slice(1)),
                ),
            ).length,
          };
        });
        results.push({ key, ...metrics });
        if (
          metrics.overflow ||
          metrics.broken ||
          metrics.badHeadingLinks ||
          metrics.repeated ||
          metrics.headingCount !== 1 ||
          !metrics.titleFont[3] ||
          !metrics.bodyFont[3] ||
          (width <= 1024 &&
            metrics.rail &&
            metrics.rail.x > metrics.prose.x + 1) ||
          (width === 1440 && metrics.cover && metrics.cover[1] > 670)
        )
          problems.push(key + " layout");
        if (view === "pre" || view === "post") {
          await expect(page.locator(".reading-match h2")).toHaveText(
            view === "pre" ? "Pre-match analysis" : "Post-match analysis",
          );
          await expect(
            page.locator(".reading-fixture-meta time"),
          ).toContainText("UTC");
        }
        if (view === "standard") {
          await expect(page.locator("[data-reading-toc]")).toHaveCount(0);
          await expect(
            page.locator(".reading-rail-card").first(),
          ).toBeVisible();
        }
        if (view === "guide") {
          await expect(
            page.locator(".reading-series [aria-current=page]:visible"),
          ).toHaveCount(1);
          await expect(page.locator(".reading-prose table")).toBeVisible();
        }
        if (sample) {
          await capture(key);
          await capture(key + "-full", true);
        }
        if ([320, 1440].includes(width)) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          problems.push(
            ...violations.map(
              (v) => key + " " + v.id + " " + v.nodes[0].target.join(" "),
            ),
          );
        }
      }
    }
    console.log("Captured and checked", width);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([
    { url: origin, name: "reader_theme", value: "light" },
  ]);
  await go(url(views.guide));
  const toc = page.locator(".reading-mobile-toc");
  await toc.locator("summary").press("Enter");
  const anchor = toc.locator("nav a").nth(1);
  const fragment = await anchor.getAttribute("href");
  assert(fragment?.startsWith("#"));
  await capture("guide-open-toc-390");
  await anchor.click();
  assert.equal(new URL(page.url()).hash, fragment);
  const heading = page.locator(".reading-prose [id=" +
    JSON.stringify(decodeURIComponent(fragment.slice(1))) + "]");
  await expect(toc).not.toHaveAttribute("open", "");
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await page.reload();
  await expect(heading).toBeInViewport();
  await page.goBack();
  assert.equal(new URL(page.url()).hash, "");

  const tableRegion = page
    .locator(".reading-prose [data-table-scroll]")
    .first();
  await tableRegion.locator("table").evaluate((el) => {
    el.style.minWidth = "960px";
  });
  await expect(tableRegion).toHaveAttribute("data-overflow", "true");
  await tableRegion.focus();
  await tableRegion.press("ArrowRight");
  await expect
    .poll(() => tableRegion.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await tableRegion.screenshot({
    path: root + "/after/guide-wide-table-390.png",
  });
  await page
    .locator(".reading-lessons")
    .screenshot({ path: root + "/after/guide-series-390.png" });

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await go(url(views.guide) + "?ref=reader-test");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Link copied." }),
  ).toBeVisible();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    origin + url(views.guide),
  );
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  assert.equal(canonical, origin + url(views.guide));
  const ld = JSON.parse(
    await page.locator('script[type="application/ld+json"]').textContent(),
  );
  assert.equal(ld["@graph"][0].url, canonical);
  assert.equal(ld["@graph"][0].headline, await page.locator("h1").innerText());
  assert.equal(ld["@graph"][1]["@type"], "BreadcrumbList");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);

  const author = await page
    .locator(".reading-author-names a")
    .first()
    .getAttribute("href");
  await go(author);
  await capture("author-390", true);
  const withoutImage = await go("/category/football-history-records").then(() =>
    page.locator('main a[href^="/articles/"]').first().getAttribute("href"),
  );
  await go(withoutImage);
  await expect(page.locator(".reading-cover")).toHaveCount(0);
  await capture("no-image-390", true);

  // Recoverable browser API failures without changing application data.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    });
    Object.defineProperty(navigator, "share", {
      value: async () => {
        throw new DOMException("Cancelled", "AbortError");
      },
    });
  });
  await go(url(views.guide));
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.locator(".reading-share-status")).toBeEmpty();
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(
    page.getByRole("textbox", { name: "Article address" }),
  ).toHaveValue(origin + url(views.guide));

  const ssr = await browser.newContext({
    baseURL: origin,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const serverPage = await ssr.newPage();
  await serverPage.goto(url(views.guide));
  await expect(serverPage.locator("#article-prose h2").first()).toBeVisible();
  await serverPage.locator(".reading-mobile-toc summary").click();
  await serverPage.locator(".reading-mobile-toc a").first().click();
  assert(new URL(serverPage.url()).hash);
  await ssr.close();
  assert.equal(await page.locator("#article-progress").isVisible(), false);

  const rss = await page.request.get("/rss.xml");
  const sitemap = await page.request.get("/sitemap.xml");
  assert.equal(rss.status(), 200);
  assert.equal(sitemap.status(), 200);
  const feeds = (await rss.text()) + (await sitemap.text());
  for (const state of ["draft", "review", "schedule", "withdrawal"]) {
    const slug = "demo-private-" + state + "-rehearsal";
    assert.equal((await page.request.get(url(slug))).status(), 404);
    assert(!feeds.includes(slug));
    assert(!(await page.content()).includes(slug));
  }
  const thumb = await page
    .locator('.reading-cover picture source[type="image/webp"], .reading-cover picture source:not([type])')
    .first()
    .getAttribute("srcset");
  const thumbPath = thumb.split(" ", 1)[0];
  const image = await page.request.get(thumbPath);
  assert.equal(image.status(), 200);
  assert.equal(image.headers()["content-type"], "image/webp");
  assert.equal(image.headers()["cache-control"], "private, no-store");
  for (const path of [
    "/media/invalid/thumb.webp",
    "/media/00000000-0000-4000-8000-000000000001/thumb.webp",
  ])
    assert.equal((await page.request.get(path)).status(), 404);

  assert.deepEqual(problems, []);
  console.log(
    "Passed 56 article viewport/theme cases and reading interactions",
  );
} catch (error) {
  problems.push(error.message);
  throw error;
} finally {
  mkdirSync(root, { recursive: true });
  writeFileSync(
    root + "/browser.json",
    JSON.stringify({ results, problems }, null, 2),
  );
  await browser.close();
  relay.close();
}
