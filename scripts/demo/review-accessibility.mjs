import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { chromium, firefox, webkit, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const stage = process.env.STAGE;
if (stage !== "before" && stage !== "after") throw new Error("Choose evidence stage");
const engine = process.env.ENGINE || "chromium";
const engines = { chromium, firefox, webkit };
if (!Object.hasOwn(engines, engine)) throw new Error("Unsupported browser engine");
const origin = "http://127.0.0.1:3001";
const relay = createServer((client) => {
  const upstream = connect(3000, "127.0.0.1");
  client.on("error", () => upstream.destroy());
  upstream.on("error", () => client.destroy());
  client.pipe(upstream).pipe(client);
});
await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));
const browser = await engines[engine].launch();
const output = `test-results/phase-07-8/${stage}/${engine}`;
mkdirSync(output, { recursive: true });
const record = { engine, version: browser.version(), os: process.platform, stage, cases: [], rules: new Set(), violations: [], manualReview: [] };
const routes = {
  home: "/", latest: "/latest?page=2", competitions: "/competitions", teams: "/teams",
  hub: "/competitions/coastal-league", analysis: "/match-analysis", knowledge: "/knowledge",
  series: "/series/reading-the-pitch?page=2", search: "/search?q=unfindable-phase-078",
  guide: "/articles/demo-offside-one-pass-at-a-time",
  pre: "/articles/demo-harbour-athletic-v-westmere-the-space-behind-the-first-press",
  post: "/articles/demo-the-switch-that-freed-meridian-at-kingsport",
  editorial: "/articles/demo-orchard-vale-turns-to-the-loan-market-for-a-keeper",
};
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function inspect(name, run) {
  try { await run(); record.cases.push({ name, passed: true }); }
  catch (error) { record.cases.push({ name, passed: false, error: error.message }); }
}
async function axe(page, name) {
  const result = await new AxeBuilder({ page }).withTags(tags).analyze();
  for (const list of [result.passes, result.incomplete, result.inapplicable, result.violations])
    for (const rule of list) record.rules.add(rule.id);
  record.violations.push(...result.violations.map(({ id, nodes }) => ({ name, id, targets: nodes.map(({ target }) => target) })));
  record.manualReview.push(...result.incomplete.map(({ id, nodes }) => ({ name, id, targets: nodes.map(({ target }) => target) })));
}
try {
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  if (engine === "chromium") await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
  const page = await context.newPage();
  await inspect("skip link and desktop disclosure", async () => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.screenshot({ path: `${output}/keyboard-skip.png` });
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    const disclosure = page.getByText("Knowledge Centre", { exact: true }).and(page.locator("summary")).first();
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(disclosure.locator("+ div a").first()).toBeFocused();
    await page.screenshot({ path: `${output}/keyboard-disclosure.png` });
    await page.keyboard.press("Escape");
    await expect(disclosure).toBeFocused();
    await expect(disclosure.locator("..")).not.toHaveAttribute("open", "");
  });
  for (const [width, height, theme] of [[320, 800, "dark"], [844, 390, "light"], [1440, 900, "light"]]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme });
    for (const [name, path] of Object.entries(routes)) {
      await inspect(`${name} ${width} ${theme}`, async () => {
        assert.equal((await page.goto(path)).status(), 200);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        if (width !== 844 && ["home", "guide", "analysis", "search"].includes(name)) await axe(page, `${name} ${width} ${theme}`);
        if (name === "guide" && width === 320) {
          await page.screenshot({ path: `${output}/guide-320.png` });
          const toc = page.locator(".reading-mobile-toc,[data-reading-toc]").filter({ visible: true }).first();
          const disclosure = toc.locator("summary");
          if (await disclosure.count()) await disclosure.first().click();
          const item = page.locator("[data-reading-toc] a").filter({ visible: true }).first();
          if (!await item.isVisible()) {
            await page.getByText("On this page", { exact: true }).and(page.locator("summary")).first().click();
          }
          const target = await item.getAttribute("href");
          await item.focus();
          await page.keyboard.press("Enter");
          assert.equal(new URL(page.url()).hash, target);
          const heading = page.locator("[id=" + JSON.stringify(decodeURIComponent(target.slice(1))) + "]");
          await expect(heading).toBeFocused();
          await expect(heading).toBeInViewport();
          await expect(page.locator(".reading-mobile-toc")).not.toHaveAttribute("open", "");
          await page.reload();
          await expect(heading).toBeInViewport();
        }
      });
    }
    if (width === 1440) continue;
    await inspect(`mobile menu at ${width}x${height}`, async () => {
      await page.goto("/");
      const open = page.getByRole("button", { name: "Open menu" });
      await open.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Site menu" });
      await expect(dialog.getByRole("button", { name: "Close menu" })).toBeFocused();
      await page.screenshot({ path: `${output}/menu-${width}.png` });
      await axe(page, `open menu ${width}`);
      await page.keyboard.press("Escape");
      await expect(open).toBeFocused();
    });
  }
  await inspect("320px with user text spacing", async () => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(routes.guide);
    await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }" });
    await page.screenshot({ path: `${output}/guide-text-spacing.png` });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  });
  for (const width of [320, 1440]) {
    await inspect(`no-script navigation at ${width}`, async () => {
      const offline = await browser.newContext({ baseURL: origin, javaScriptEnabled: false, viewport: { width, height: 800 } });
      try {
        const reader = await offline.newPage();
        await reader.goto(routes.guide);
        await expect(reader.getByRole("heading", { level: 1 })).toBeVisible();
        if (width < 1000) await reader.getByText("Menu", { exact: true }).and(reader.locator("summary")).click();
        await expect(reader.locator("header a[href='/latest']").filter({ visible: true })).toHaveCount(1);
        await reader.locator("header a[href='/latest']").filter({ visible: true }).click();
        await expect(reader).toHaveURL(origin + "/latest");
      } finally { await offline.close(); }
    });
  }
  await inspect("touch menu reaches ordinary navigation", async () => {
    const touch = await browser.newContext({ baseURL: origin, hasTouch: true, viewport: { width: 390, height: 844 } });
    try {
      const phone = await touch.newPage();
      await phone.goto("/");
      await phone.getByRole("button", { name: "Open menu" }).tap();
      await phone.getByRole("dialog").getByRole("link", { name: "Competitions", exact: true }).tap();
      await expect(phone).toHaveURL(origin + "/competitions");
      await expect(phone.getByRole("dialog")).toBeHidden();
    } finally { await touch.close(); }
  });
  await inspect("read-only Studio sign-in names and autofill", async () => {
    await page.setViewportSize({ width: 320, height: 800 });
    const response = await page.goto("/admin/login");
    assert.match(response.headers()["x-robots-tag"] ?? "", /noindex/);
    assert.match(response.headers()["cache-control"] ?? "", /no-store/);
    const email = page.getByLabel("Staff email");
    const password = page.getByLabel("Password", { exact: true });
    await expect(email).toHaveAttribute("autocomplete", "username");
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await expect(page.getByRole("button", { name: "Sign in to the studio" })).toBeVisible();
    await axe(page, "Studio sign-in 320");
    await page.screenshot({ path: `${output}/studio-login-320.png` });
  });
  if (engine === "chromium") await inspect("forced-colors skip link", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    assert.equal(await skip.evaluate((link) => getComputedStyle(link).outlineStyle), "solid");
  });
  if (engine === "chromium") await context.tracing.stop({ path: `${output}/reader-interactions.zip` });
  await context.close();
} finally {
  const evidence = { ...record, rules: [...record.rules].sort() };
  writeFileSync(`${output}/accessibility.json`, JSON.stringify(evidence, null, 2));
  const failed = record.cases.filter(({ passed }) => !passed);
  console.log(JSON.stringify({ engine, version: record.version, cases: record.cases.length, failed, violations: record.violations }));
  await browser.close();
  relay.close();
  if (failed.length || record.violations.length) process.exitCode = 1;
}
