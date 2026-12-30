import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const origin = process.env.TEST_BASE_URL;
const admin = process.env.TEST_ADMIN_URL;
if (origin !== "https://public.identity.test" || admin !== "https://admin.identity.test")
  throw new Error("This check only supports the separated-origin HTTPS QA fixture");
const expected = process.env.SEARCH_QA_EXPECT === "index";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(origin + "/latest");
  const story = await page.locator("article h2 a").first().getAttribute("href");
  assert(story);
  const url = new URL(story, origin);
  assert.equal(url.origin, origin);
  assert(url.pathname.startsWith("/articles/"));
  const document = await page.goto(url.href + "?utm_source=test");
  assert.equal(document.status(), 200);
  const raw = await document.text();
  assert(raw.split("</head>", 1)[0].includes('rel="canonical" href="' + url.href + '"'));
  assert.equal(await page.locator('link[rel="canonical"]').count(), 1);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"), expected ? "index, follow" : "noindex, nofollow");
  const block = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  assert.equal(block["@graph"][0].url, url.href);
  assert.equal(block["@graph"][0].headline, await page.locator("h1").innerText());
  const request = page.request;
  const robots = await request.get(origin + "/robots.txt");
  const robotsBody = await robots.text();
  assert.equal(robots.status(), 200);
  assert.match(robots.headers()["cache-control"], /no-store/);
  assert(robotsBody.includes(expected ? "Allow: /" : "Disallow: /"), robotsBody);
  assert.equal(robotsBody.includes("Sitemap: " + origin), expected);
  assert((await (await request.get(admin + "/robots.txt")).text()).includes("Disallow: /"));
  assert.equal((await request.get(origin + "/articles/absent-seo-test")).status(), 404);
  assert.equal((await request.get(origin + "/_next/image?url=%2Ficon.svg&w=640&q=75")).status(), 404);
  const facets = await page.goto(origin + "/search?q=football&tracking=discard");
  assert.equal(facets.status(), 200);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"), expected ? "noindex, follow" : "noindex, nofollow");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), origin + "/search?q=football");
  const feeds = await Promise.all(["sitemap.xml", "rss.xml"].map(async (target) => {
    const result = await request.get(origin + "/" + target);
    assert.equal(result.status(), 200);
    return [target, await result.text()];
  }));
  const check = await page.evaluate((xml) => xml.map(([name, body]) => {
    const parsed = new DOMParser().parseFromString(body, "application/xml");
    return [name, parsed.getElementsByTagName("parsererror").length, parsed.getElementsByTagName("loc").length];
  }), feeds);
  assert(check.every((row) => row[1] === 0));
  assert(feeds[0][1].includes(url.href));
  assert(!feeds[0][1].includes("/admin/"));
  assert(feeds[1][1].includes(url.href));
  console.log(JSON.stringify({ expected, inventories: check, canonical: url.pathname, isolated: true }));
} finally {
  await browser.close();
}
