import { chromium, expect } from "@playwright/test";
import { createServer, connect } from "node:net";
const demo = process.env.PORT === "3001";
const interactionsOnly = process.env.REVIEW_INTERACTIONS_ONLY === "1";
const port = +process.env.PORT,
  origin = demo ? "http://127.0.0.1:3001" : "http://localhost:3000";
const relay = createServer((s) => {
  let a = connect(3000, "127.0.0.1");
  a.on("error", () => s.destroy());
  s.on("error", () => a.destroy());
  s.pipe(a).pipe(s);
});
if (demo) relay.listen(port, "127.0.0.1");
const browser = await chromium.launch();
const page = await (
  await browser.newContext({
    baseURL: origin,
    reducedMotion: "reduce",
    hasTouch: true,
  })
).newPage();
const root = "test-results/phase-07-2/";

import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const checks = [],
  issues = [];
const check = (condition, label) => {
  if (!condition) issues.push(label);
};
page.on("pageerror", (e) => issues.push(e.message.slice(0, 140)));
const go = async (path) => {
  const response = await page.goto(path);
  assert.equal(response.status(), 200, path);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => null);
      }),
    );
  });
};
const capture = (key, fullPage = false) =>
  page.screenshot({ path: root + "after/" + key + ".png", fullPage });
try {
  for (const [width, height] of interactionsOnly
    ? []
    : demo
      ? [
          [1440, 900],
          [390, 844],
          [320, 800],
          [768, 960],
          [1024, 820],
          [1280, 800],
          [1920, 1080],
        ]
      : [
          [1440, 900],
          [320, 800],
        ]) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await page
        .context()
        .addCookies([{ url: origin, name: "reader_theme", value: theme }]);
      for (const path of ["/", "/match-analysis"]) {
        const key =
          (demo ? "" : "empty-") +
          (path === "/" ? "home" : "match") +
          "-" +
          width +
          "-" +
          theme;
        await go(path);
        const metrics = await page.evaluate(() => {
          const rect = (s) => {
            const r = document.querySelector(s)?.getBoundingClientRect();
            return r && [r.x, r.y, r.width, r.bottom].map(Math.round);
          };
          const rows = {};
          for (const el of document.querySelectorAll(
            ".stories:not(.compact-group,.split-group) .photo",
          )) {
            const { y, height } = el.getBoundingClientRect();
            (rows[Math.round(y)] ??= []).push(height);
          }
          const font = (s) => {
            const el = document.querySelector(s);
            if (!el) return null;
            const f = getComputedStyle(el);
            return [
              f.fontFamily,
              f.fontWeight,
              document.fonts.check(f.fontWeight + " 16px " + f.fontFamily),
            ];
          };
          return {
            bar: rect(".bar"),
            feature: rect(".feature"),
            title: rect(".lead h2"),
            support: rect(".rail:last-child h2"),
            latest: rect(".home-block"),
            hero: rect(".match-hero"),
            overflow: document.documentElement.scrollWidth > innerWidth,
            bad: [...document.images].filter((i) => !i.naturalWidth).length,
            delta: Math.max(
              0,
              ...Object.values(rows).map(
                (r) => Math.max(...r) - Math.min(...r),
              ),
            ),
            font: font(".tile h2"),
            brand: font(".brand"),
            h1: document.querySelectorAll("h1").length,
            emptyLinks: [...document.links].filter(
              (l) =>
                !l.innerText.trim() &&
                !l.getAttribute("aria-label") &&
                !l.textContent.trim(),
            ).length,
          };
        });
        checks.push({ key, ...metrics });
        check(
          !metrics.overflow &&
            !metrics.bad &&
            metrics.delta <= 2 &&
            metrics.h1 === 1 &&
            !metrics.emptyLinks,
          key + " bounds",
        );
        if (width === 1440 && demo && path === "/")
          check(
            metrics.latest?.[1] < 900 &&
              metrics.support?.[3] < 900 &&
              metrics.bar[3] <= 76,
            key + " composition",
          );
        await capture(key);
        await capture(key + "-full", true);
        if (demo && path === "/" && width <= 768) {
          const btn = page.locator(".open-menu");
          await btn.tap();
          await page.locator("dialog summary").first().click();
          check(
            await page
              .locator("dialog details[open] > div")
              .evaluate((el) => getComputedStyle(el).position === "static"),
            key + " drawer submenu in flow",
          );
          await capture("drawer-" + width + "-" + theme);
          await page.keyboard.press("Escape");
          await page.keyboard.press("Escape");
          check(
            await btn.evaluate((el) => el === document.activeElement),
            key + " focus",
          );
        }
        if (demo && path === "/match-analysis" && width < 1024) {
          await page.locator(".filter-bar summary").click();
          await capture("filters-" + width + "-" + theme);
        }
        if (width === 1440 || width === 320) {
          const audit = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          issues.push(
            ...audit.violations.map(
              (v) => key + " " + v.id + " " + v.nodes[0].target.join(" "),
            ),
          );
        }
        if (path === "/" && width === 1440)
          await page
            .locator(".bottom")
            .screenshot({ path: root + "after/" + key + "-footer.png" });
      }
    }
    console.log(width);
  }
  if (demo) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await go("/");
    const group = page.locator(".wide-navigation summary").first();
    await group.press("Enter");
    await page.keyboard.press("Escape");
    check(
      await group.evaluate(
        (e) => e === document.activeElement && !e.parentElement.open,
      ),
      "dropdown",
    );
    await page.locator(".palette summary").click();
    await page.locator(".palette button").filter({ hasText: "light" }).click();
    await go("/match-analysis");
    check(
      (await page.locator(".reader").getAttribute("data-theme")) === "light",
      "theme persistence",
    );
    const cards = page.locator(".analysis-group article");
    await page.getByRole("link", { name: "Pre-match", exact: true }).click();
    await page.waitForURL(
      (url) => url.searchParams.get("type") === "pre-match-analysis",
    );
    await expect(cards).toHaveCount(4);
    const teamSelect = page.locator("select[name=team]");
    const [team] = await teamSelect.selectOption({ index: 1 });
    assert.ok(team);
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("team") === team, {
        waitUntil: "load",
      }),
      page.getByRole("button", { name: "Apply", exact: true }).click(),
    ]);
    await expect(teamSelect).toHaveValue(team);
    check(
      (await cards.count()) < 4,
      "team filter narrows the pre-match results",
    );
    await page.goBack({ waitUntil: "load" });
    await page.waitForURL(
      (url) =>
        url.searchParams.get("type") === "pre-match-analysis" &&
        !url.searchParams.get("team"),
    );
    await expect(cards).toHaveCount(4);
    for (const [name, path] of Object.entries({
      knowledge: "/knowledge",
      league: "/competitions/coastal-league",
      directory: "/teams",
      article: "/articles/demo-offside-one-pass-at-a-time",
      series: "/series/reading-the-pitch",
      search: "/search?q=Harbour",
      long: "/category/squad-analysis",
      missing: "/category/football-history-records",
    })) {
      await go(path);
      await capture(name);
      check((await page.locator("h1").count()) === 1, name);
    }
    // Exercise content extremes in the browser without changing saved records.
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const count of [1, 2, 3]) {
        await go("/");
        await page.evaluate((count) => {
          const feature = document.querySelector(".feature");
          feature.dataset.count = String(count);
          const rails = feature.querySelector(".rails");
          [...rails.children]
            .slice(count - 1)
            .forEach((child) => child.remove());
          if (count === 1) rails.remove();
          feature.querySelector(".lead h2 a").textContent =
            "A long headline about how teams change shape and create space across two matches in the same week";
          document.querySelector(".mast .brand > span").textContent =
            "International Football Review and Analysis";
          document.querySelector(".wide-navigation > a").textContent =
            "A longer configured label for every recent publication and editorial update";
        }, count);
        // Resizing invokes the same width measurement as browser zoom and reflow.
        await page.setViewportSize({ width: width - 1, height: 900 });
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        const fits = await page.evaluate(() => {
          const lead = document.querySelector(".lead");
          const title = lead.querySelector("h2").getBoundingClientRect();
          const itFits = title.bottom <= lead.getBoundingClientRect().bottom;
          const utility = document
            .querySelector(".utility")
            .getBoundingClientRect();
          const brand = document
            .querySelector(".mast .brand")
            .getBoundingClientRect();
          const nav = document.querySelector(".wide-navigation");
          const navFits =
            getComputedStyle(nav).visibility === "hidden" ||
            (nav.getBoundingClientRect().left >= brand.right &&
              nav.getBoundingClientRect().right <= utility.left);
          return (
            itFits &&
            navFits &&
            brand.right <= utility.left &&
            document.documentElement.scrollWidth <= innerWidth
          );
        });
        check(fits, width + "px " + count + " featured with long text");
        if (count === 2) await capture("long-feature-" + width);
      }
    }
    for (const key of ["draft", "review", "schedule", "withdrawal"])
      assert.equal(
        (
          await page.request.get("/articles/demo-private-" + key + "-rehearsal")
        ).status(),
        404,
      );
    assert.equal(
      (await page.request.get("/media/invalid/display.webp")).status(),
      404,
    );
  }
} finally {
  writeFileSync(
    root +
      (demo ? "demo" : "main") +
      (interactionsOnly ? "-interactions" : "") +
      ".json",
    JSON.stringify({ checks, issues }, null, 2),
  );
  console.log("issues", issues.slice(0, 8));
  await browser.close();
  relay.close();
}
assert.equal(issues.length, 0);
