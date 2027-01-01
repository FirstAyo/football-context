import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, request } from "@playwright/test";

const origin = process.env.PUBLIC_QA_ORIGIN;
if (!["http://localhost:3000", "http://127.0.0.1:3001"].includes(origin)) {
  throw new Error("Select either local reader origin");
}
const stage = process.env.STAGE;
if (!["before", "after"].includes(stage)) throw new Error("Select evidence stage");
const base = "http://app:3000";
const client = await request.newContext({
  extraHTTPHeaders: { Host: new URL(origin).host },
  maxRedirects: 0,
  timeout: 10000,
});
const browser = await chromium.launch();
const parser = await browser.newPage();
await parser.route("**/*", (route) => route.abort());
const cap = 150;
const results = { origin, stage, sitemap: 0, feed: 0, checked: 0, schemas: 0, reachedArticles: 0, paginated: 0, unscanned: [], issues: [] };
function cleanPath(value) {
  const url = new URL(value, origin);
  if (url.origin !== origin || url.username || url.password) return;
  if (!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/i.test(url.pathname)) return;
  if (/^\/(?:admin|api|media)(?:\/|$)/.test(url.pathname)) return;
  if (url.search && !/^\?page=[2-9]\d?$/.test(url.search)) return;
  return url.pathname + url.search;
}
async function xml(path, tag, field) {
  const response = await client.get(base + path);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["content-type"], /xml/);
  return parser.evaluate(({ text, tag, field }) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Invalid XML");
    if (doc.documentElement.localName !== (tag === "url" ? "urlset" : "rss"))
      throw new Error("Unexpected XML inventory root");
    return Array.from(doc.getElementsByTagName(tag)).map((element) => ({
      url: element.getElementsByTagName(field)[0]?.textContent?.trim(),
      lastmod: element.getElementsByTagName("lastmod")[0]?.textContent?.trim(),
      date: element.getElementsByTagName("pubDate")[0]?.textContent?.trim(),
    }));
  }, { text: await response.text(), tag, field });
}

try {
  const robots = await client.get(base + "/robots.txt");
  assert.equal(robots.status(), 200);
  assert.match(await robots.text(), /^Disallow: \/$/m);
  assert.doesNotMatch(await robots.text(), /^Sitemap:/mi);
  const inventory = await xml("/sitemap.xml", "url", "loc");
  const feed = await xml("/rss.xml", "item", "link");
  assert(inventory.length <= cap, "Sitemap inventory exceeds this local scan's bound");
  if (origin.includes("3001")) assert(inventory.length > 0, "Populated demo sitemap is empty");
  if (!inventory.length) assert.equal(feed.length, 0, "An empty inventory should not have RSS items");
  results.sitemap = inventory.length;
  results.feed = feed.length;
  const links = new Map();
  for (const entry of inventory) {
    const path = cleanPath(entry.url);
    assert(path && !path.includes("?") && entry.url === origin + path);
    assert(!links.has(path), "Duplicate sitemap path");
    links.set(path, []);
    if (path.startsWith("/articles/")) assert(Number.isFinite(Date.parse(entry.lastmod)));
  }
  for (const item of feed) {
    assert(links.has(cleanPath(item.url)));
    assert(Number.isFinite(Date.parse(item.date)));
  }
  function note(path, condition, check) {
    if (!condition) results.issues.push({ path, check });
  }
  async function inspect(path) {
    const response = await client.get(base + path);
    results.checked++;
    note(path, response.status() === 200, "HTTP 200");
    note(path, /noindex/.test(response.headers()["x-robots-tag"] ?? ""), "Noindex header");
    const html = await response.text();
    const head = html.split("</head>", 1)[0];
    const source = await parser.evaluate(({ html, head }) => {
      const p = new DOMParser();
      const doc = p.parseFromString(html, "text/html");
      const headDoc = p.parseFromString(head, "text/html");
      return {
        canonical: Array.from(headDoc.querySelectorAll("link[rel=canonical]")).map((node) => node.getAttribute("href")),
        robots: headDoc.querySelector("meta[name=robots]")?.getAttribute("content"),
        headline: doc.querySelector("main h1")?.textContent?.trim(),
        links: Array.from(doc.querySelectorAll("header a[href],main a[href],footer a[href]")).map((node) => node.getAttribute("href")),
        trail: Array.from(doc.querySelectorAll(".reading-crumbs a[href]")).map((node) => node.getAttribute("href")),
        data: Array.from(doc.querySelectorAll("script[type='application/ld+json']")).map((node) => JSON.parse(node.textContent)),
      };
    }, { html, head });
    const [canonical] = source.canonical;
    note(path, source.canonical.length === 1 && /^https?:\/\//.test(canonical) &&
      new URL(canonical).href === origin + path, "Single absolute canonical in source head");
    note(path, /noindex/.test(source.robots ?? ""), "Noindex meta");
    note(path, Boolean(source.headline), "Meaningful main heading");
    if (path.startsWith("/articles/")) {
      const graph = source.data[0]?.["@graph"] ?? [];
      const [article, crumbs, publisher] = graph;
      results.schemas++;
      note(path, ["Article", "NewsArticle"].includes(article?.["@type"]) && article?.url === origin + path && article?.headline === source.headline, "Article schema identity");
      note(path, Date.parse(article?.datePublished) <= Date.parse(article?.dateModified) && Date.parse(article?.datePublished) <= Date.now(), "Article dates");
      note(path, Boolean(publisher?.name) && article?.publisher?.["@id"] === publisher?.["@id"], "Publisher reference");
      const expectedTrail = [...source.trail.map((href) => new URL(href, origin).href), origin + path];
      note(path, JSON.stringify(crumbs?.itemListElement.map(({ item }) => item)) === JSON.stringify(expectedTrail), "Schema and visible breadcrumb paths");
    }
    return [...new Set(source.links.map(cleanPath).filter(Boolean))];
  }
  for (const batch of Array.from({ length: Math.ceil(links.size / 4) }, (_, index) => [...links.keys()].slice(index * 4, index * 4 + 4))) {
    const edges = await Promise.all(batch.map(inspect));
    batch.forEach((path, index) => links.set(path, edges[index]));
  }
  if (!links.has("/")) links.set("/", await inspect("/"));
  const pagination = [...new Set([...links.values()].flat().filter((path) => path.includes("?page=")))].slice(0, 10);
  for (const path of pagination) links.set(path, await inspect(path));
  results.paginated = pagination.length;
  const seen = new Set();
  const work = ["/"];
  for (const path of work) {
    if (seen.has(path) || !links.has(path)) continue;
    seen.add(path);
    for (const next of links.get(path)) if (!seen.has(next)) work.push(next);
  }
  results.reachedArticles = [...seen].filter((path) => path.startsWith("/articles/")).length;
  results.unscanned = [...links.keys()].filter((path) => path.startsWith("/articles/") && !seen.has(path));
  const missing = await client.get(base + "/articles/nonexistent-phase-078");
  assert.equal(missing.status(), 404);
  assert.equal((await client.get(base + "/_next/image?url=%2Ficon.svg&w=640&q=75")).status(), 404);
} finally {
  const path = "test-results/phase-07-8/" + stage;
  mkdirSync(path, { recursive: true });
  writeFileSync(path + "/rendered-" + (origin.includes("3001") ? "demo" : "main") + ".json", JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
  await client.dispose();
  await browser.close();
}
if (results.issues.length) process.exitCode = 1;
