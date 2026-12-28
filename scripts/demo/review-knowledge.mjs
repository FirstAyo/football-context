import assert from "node:assert/strict";
import { createServer, connect } from "node:net";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const demo = process.env.PORT !== "3000";
const origin = demo ? "http://127.0.0.1:3001" : "http://localhost:3000";
const evidence = "test-results/phase-07-5";
const relay = createServer((client) => {
  const upstream = connect(3000, "127.0.0.1");
  client.on("error", () => upstream.destroy());
  upstream.on("error", () => client.destroy());
  client.pipe(upstream).pipe(client);
});
if (demo)
  await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));

const routes = {
  knowledge: "/knowledge",
  explained: "/football-explained",
  guides: "/category/competition-guides",
  tactics: "/category/football-tactics",
  history: "/category/football-history-records",
  topics: "/topics",
  series: "/series",
  ...(demo
    ? { topic: "/topics/football-rules", sequence: "/series/reading-the-pitch" }
    : {}),
};
const widths = demo
  ? [
      [320, 800],
      [390, 844],
      [768, 950],
      [1024, 850],
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ]
  : [
      [320, 800],
      [1440, 900],
    ];
const stage = process.env.REVIEW_STAGE === "iteration" ? "iteration" : "after";
const folder = evidence + "/" + stage;
mkdirSync(folder, { recursive: true });

const cases = [];
const issues = [];
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: origin,
  reducedMotion: "reduce",
});
const page = await context.newPage();
context.on("request", (request) => {
  if (
    request.url().startsWith("http") &&
    new URL(request.url()).origin !== origin
  ) {
    issues.push("Unexpected external request: " + request.url());
  }
});
page.on("pageerror", (error) => issues.push(error.message));
const capture = async (key, fullPage = false) =>
  page.screenshot({
    path:
      folder +
      "/" +
      (demo ? "demo-" : "main-") +
      key +
      (fullPage ? "-full" : "") +
      ".png",
    fullPage,
  });
async function open(path) {
  const res = await page.goto(path);
  assert.equal(res.status(), 200, path);
  assert.match(res.headers()["x-robots-tag"] ?? "", /noindex/);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter((image) => image.getClientRects().length)
        .map(async (image) => {
          image.loading = "eager";
          try {
            await image.decode();
          } catch {
            /* Layout check reports missing images. */
          }
        }),
    );
  });
}
async function measure() {
  return page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const block = document.querySelector(".learning-hero");
    const results = document.querySelector(
      ".learning-card, .learning-collection, .learning-order li",
    );
    const h1Style = getComputedStyle(h1);
    const heightsByRow = new Map();
    document.querySelectorAll(".learning-card .photo").forEach((photo) => {
      const { top, height } = photo.getBoundingClientRect();
      heightsByRow.set(top, [...(heightsByRow.get(top) ?? []), height]);
    });
    return {
      count: document.querySelectorAll("h1").length,
      overflow: document.documentElement.scrollWidth > innerWidth,
      mast: document.querySelector(".masthead")?.getBoundingClientRect().height,
      hero: block?.getBoundingClientRect().height ?? 0,
      firstTop: results?.getBoundingClientRect().top ?? null,
      headline: h1.textContent,
      font: [
        h1Style.fontFamily,
        h1Style.fontWeight,
        h1Style.fontSize,
        document.fonts.check("700 32px Space Grotesk"),
      ],
      broken: [...document.images].filter(
        (image) => image.getClientRects().length && !image.naturalWidth,
      ).length,
      maxRowDelta: Math.max(
        0,
        ...[...heightsByRow.values()].map(
          (row) => Math.max(...row) - Math.min(...row),
        ),
      ),
      ttfb: Math.round(
        performance.getEntriesByType("navigation")[0].responseStart,
      ),
    };
  });
}

try {
  for (const [width, height] of process.env.REVIEW_INTERACTIONS_ONLY === "1"
    ? []
    : stage === "iteration"
      ? widths.filter(([w]) => w === 390 || w === 1440)
      : widths) {
    await page.setViewportSize({ width, height });
    for (const theme of stage === "iteration" ? ["light"] : ["light", "dark"]) {
      await context.addCookies([
        { name: "reader_theme", value: theme, url: origin },
      ]);
      for (const [key, path] of Object.entries(routes)) {
        await open(path);
        await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
          "href",
          origin + path,
        );
        await expect(page.locator(".reader")).toHaveAttribute(
          "data-theme",
          theme,
        );
        const metrics = await measure();
        cases.push({ key, width, height, theme, ...metrics });
        if (
          metrics.count !== 1 ||
          metrics.overflow ||
          metrics.broken ||
          metrics.maxRowDelta > 2 ||
          !metrics.font[3]
        )
          issues.push([key, width, theme, JSON.stringify(metrics)].join(" "));
        if (width === 390 || width === 1440) {
          await capture([key, width, theme].join("-"));
          if (width === 1440 || key === "sequence")
            await capture([key, width, theme].join("-"), true);
          if (stage !== "iteration") {
            const result = await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
              .analyze();
            issues.push(
              ...result.violations.map(({ id }) =>
                [key, width, theme, id].join(" "),
              ),
            );
          }
        }
      }
    }
    console.log("Verified", width);
  }
  if (demo && stage !== "iteration") {
    const api = context.request;
    for (const [from, to] of [
      ["/category/football-explained?page=2", "/football-explained?page=2"],
      [
        "/football-explained/football-rules?page=2",
        "/topics/football-rules?page=2",
      ],
    ]) {
      const response = await api.get(from, { maxRedirects: 0 });
      assert.equal(response.status(), 308);
      assert.equal(response.headers().location, to);
    }
    for (const path of [
      "/topics/missing-topic",
      "/series/missing-series",
      "/football-explained/missing-topic",
    ]) {
      assert.equal((await api.get(path)).status(), 404);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await context.addCookies([
      { name: "reader_theme", value: "light", url: origin },
    ]);
    await open(routes.sequence);
    const first = await page
      .getByRole("link", { name: "Start reading" })
      .getAttribute("href");
    assert.match(first, /^\/articles\//);
    const rows = page.locator(".learning-order li");
    assert.equal(await rows.count(), 6);
    await expect(rows.first().getByRole("link")).toHaveAttribute("href", first);
    await page.getByRole("link", { name: "Next", exact: true }).click();
    await expect(page).toHaveURL(origin + routes.sequence + "?page=2");
    await expect(page.locator(".learning-order")).toHaveAttribute("start", "7");
    await expect(
      page.getByRole("link", { name: "Start reading" }),
    ).toHaveAttribute("href", first);
    assert.equal(await rows.count(), 2);
    await capture("sequence-page-2-390", true);
    await page.goBack();
    await expect(rows).toHaveCount(6);
    const second = await rows.nth(1).getByRole("link").getAttribute("href");
    await page.getByRole("link", { name: "Start reading" }).click();
    await expect(page).toHaveURL(origin + first);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      origin + first,
    );
    await expect(
      page.locator(".reading-series").filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page
        .locator(".reading-series")
        .filter({ visible: true })
        .getByRole("link", { name: "Reading the pitch" }),
    ).toHaveAttribute("href", routes.sequence);
    await expect(
      page
        .locator(".reading-frame [href='" + second + "']")
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await capture("reader-series-390", true);
    await open(routes.topic);
    const articleLinks = await page
      .locator(".learning-card h3 a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    assert(articleLinks.length > 0);
    assert(articleLinks.every((href) => href.startsWith("/articles/")));
    assert.equal(articleLinks.length, new Set(articleLinks).size);
    assert((await api.get("/sitemap.xml")).ok());
    assert(
      (await (await api.get("/sitemap.xml")).text()).includes(
        origin + routes.topic,
      ),
    );

    await open(routes.topics);
    const findTopic = page.getByRole("searchbox", { name: "Find a topic" });
    await findTopic.focus();
    await page.keyboard.type("Rules");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/topics\?q=Rules/);
    await expect(
      page.getByRole("link", { name: /Football Rules/ }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Reset", exact: true }).click();
    await expect(page).toHaveURL(origin + routes.topics);
    await page.goBack();
    await expect(findTopic).toHaveValue("Rules");
    await page.goto(routes.topics + "?q=unmatched-reference-test");
    await expect(
      page.getByText("No collections match this selection."),
    ).toBeVisible();
    await capture("topics-no-results-390");

    const noJs = await browser.newContext({
      baseURL: origin,
      javaScriptEnabled: false,
    });
    try {
      const server = await noJs.newPage();
      await server.goto(routes.explained);
      const selector = server.getByRole("combobox", { name: "Topics" });
      await selector.selectOption("football-rules");
      await server.getByRole("button", { name: "Apply", exact: true }).click();
      await expect(server).toHaveURL(/topic=football-rules/);
      await expect(server.locator(".learning-card").first()).toBeVisible();
      await expect(server.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        origin + routes.explained + "?topic=football-rules",
      );
      await server.goto(routes.sequence);
      await expect(
        server.getByRole("link", { name: "Start reading" }),
      ).toHaveAttribute("href", first);
    } finally {
      await noJs.close();
    }

    await open(routes.sequence);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.locator("h1").evaluate((heading) => {
      heading.textContent =
        "Fundamentos, história e organização das competições internacionais de futebol";
    });
    await page
      .locator(".learning-order h3")
      .first()
      .evaluate((heading) => {
        heading.textContent =
          "Uma leitura sobre inteligência, estratégia e oportunidade no contra-ataque";
      });
    assert.equal((await measure()).overflow, false);
    await capture("long-sequence-320");
    await page.locator(".open-menu").focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("navigation", { name: "Mobile publication" }),
    ).toBeVisible();
    await capture("menu-320");
    await page.keyboard.press("Escape");
    await expect(page.locator(".open-menu")).toBeFocused();
    await context.clearCookies({ name: "reader_theme" });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(routes.knowledge);
    await expect(page.locator(".reader")).toHaveAttribute(
      "data-theme",
      "system",
    );
    assert.equal(
      await page
        .locator(".reader")
        .evaluate((node) =>
          getComputedStyle(node).getPropertyValue("--paper").trim(),
        ),
      "#0a1220",
    );
  } else if (!demo) {
    assert.equal(
      (await context.request.get("/series/reading-the-pitch")).status(),
      404,
    );
    assert.equal(
      (await context.request.get("/topics/football-rules")).status(),
      404,
    );
  }
} catch (error) {
  issues.push(error.message);
} finally {
  writeFileSync(
    evidence + "/" + (demo ? "demo" : "main") + "-" + stage + ".json",
    JSON.stringify({ cases, issues }, null, 2),
  );
  await browser.close();
  if (demo) relay.close();
}
assert.deepEqual(issues, []);
console.log(cases.length, "viewport/theme cases passed");
