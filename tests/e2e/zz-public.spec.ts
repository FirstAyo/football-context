import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("reader discovery after workflow and football fixtures", async ({
  page,
  request,
}) => {
  test.setTimeout(240000);
  await page.goto("/latest");
  const story = await page.locator("article h2 a").first().getAttribute("href");
  if (!story) throw new Error("Missing published browser fixture");
  const paths: Record<string, string> = {
    home: "/",
    article: story,
    knowledge: "/knowledge",
    sitemap: "/sitemap",
    analysis: "/match-analysis",
    search: "/search?q=Workflow",
  };
  for (const kind of ["teams", "competitions"]) {
    await page.goto("/" + kind);
    const href = await page.locator("article a").first().getAttribute("href");
    if (!href) throw new Error("Missing eligible hub");
    paths[kind] = href;
  }
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  const siteMap = await request.get("/sitemap");
  expect(siteMap.status()).toBe(200);
  const siteMapSource = await siteMap.text();
  expect(siteMapSource.split("</head>", 1)[0]).toContain('href="https://public.identity.test/sitemap"');
  expect(siteMapSource).toContain('<a href="/latest">Latest articles</a>');
  const categoryAlias = await request.get("/category/transfer-news?page=1", { maxRedirects: 0 });
  expect(categoryAlias.status()).toBe(308);
  expect(categoryAlias.headers().location).toBe("/transfers");
  for (const url of [
    "/articles/phase08-missing",
    "/latest?page=1000",
    "/latest?page=1&page=2",
    "/football-explained?page=1000",
    "/topics?page=1000",
    "/series?page=1000",
  ]) {
    const missing = await request.get(url, { maxRedirects: 0 });
    expect(missing.status(), url).toBe(404);
    expect(missing.headers().location).toBeUndefined();
  }
  const metadata = await request.get(story);
  expect(metadata.headers()["x-robots-tag"]).toContain("noindex");
  const raw = await metadata.text();
  expect(raw.split("</head>", 1)[0]).toMatch(/rel="canonical" href="https:\/\/public\.identity\.test\/articles\//);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect((await request.get("/_next/image?url=%2Fmedia%2Fitem%2Fdisplay.webp&w=640&q=75")).status()).toBe(404);
  const rss = await request.get("/rss.xml");
  expect(await rss.text()).toContain(story);
  expect((await request.get("/media/invalid/display.webp")).status()).toBe(404);
  expect((await request.post("/admin/api/site", { data: {} })).ok()).toBe(
    false,
  );
  const violations: string[] = [];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      const mobile = width <= 768;
      await page.locator(mobile ? ".open-menu" : ".palette summary").click();
      await page
        .locator(mobile ? "dialog" : ".palette")
        .getByRole("button", { name: theme, exact: true })
        .click();
      if (mobile) await page.keyboard.press("Escape");
      for (const [key, path] of Object.entries(paths)) {
        expect((await page.goto(path))?.status()).toBe(200);
        await expect(page.locator(".reader")).toHaveAttribute(
          "data-theme",
          theme,
        );
        await expect(page.locator("h1")).toHaveCount(1);
        if (key === "home" && width <= 768) {
          const menu = page.locator(".open-menu");
          await menu.focus();
          await menu.press("Enter");
          await expect(
            page.getByRole("navigation", { name: "Mobile publication" }),
          ).toBeVisible();
          await page.screenshot({
            path: "test-results/reader/menu-" + width + "-" + theme + ".png",
          });
          await page.keyboard.press("Escape");
          await expect(menu).toBeFocused();
        }
        if (key === "article")
          await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
            "href",
            story,
          );
        if (key === "search")
          await expect(page.locator("article").first()).toBeVisible();
        const name = [key, width, theme].join("-");
        await page.screenshot({
          path: "test-results/reader/" + name + ".png",
          fullPage: true,
        });
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          violations.push(name + " overflow");
        if (width === 320 || width === 1440) {
          const result = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          violations.push(...result.violations.map((v) => name + " " + v.id));
        }
      }
    }
  }
  expect(violations).toEqual([]);
});
