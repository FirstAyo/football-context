import { createServer, connect } from "node:net";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const demo = process.env.PORT === "3001";
const origin = demo ? "http://127.0.0.1:3001" : "http://localhost:3000";
const stage = process.env.STAGE;
if (!["before", "after"].includes(stage)) throw new Error("Select an evidence stage");
const phase = process.env.EVIDENCE_PHASE || "07.7";
if (!["07.7", "07.8"].includes(phase)) throw new Error("Select an evidence phase");
const output = "test-results/phase-" + phase.replace(".", "-") + "/" + stage;
mkdirSync(output, { recursive: true });
const relay = createServer((client) => {
  const upstream = connect(3000, "127.0.0.1");
  client.on("error", () => upstream.destroy());
  upstream.on("error", () => client.destroy());
  client.pipe(upstream).pipe(client);
});
if (demo) await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));
const browser = await chromium.launch();
const articles = {
  editorial: "demo-orchard-vale-turns-to-the-loan-market-for-a-keeper",
  pre: "demo-harbour-athletic-v-westmere-the-space-behind-the-first-press",
  post: "demo-the-switch-that-freed-meridian-at-kingsport",
  guide: "demo-offside-one-pass-at-a-time",
};
const profiles = [
  { name: "desktop", width: 1440, height: 900, dpr: 1, latency: 20, Mbps: 30, cpu: 1 },
  { name: "phone", width: 390, height: 844, dpr: 2, latency: 90, Mbps: 5, cpu: 2 },
];
const samples = [];
const checks = [];
function save() {
  writeFileSync(output + (demo ? "/demo.json" : "/main.json"), JSON.stringify({
    origin, stage, time: new Date().toISOString(), image: process.env.IMAGE_ID, browser: browser.version(), profiles, samples, checks,
  }, null, 2));
}
try {
  const probe = await browser.newPage();
  const routes = { home: "/", knowledge: "/knowledge", teams: "/teams", competitions: "/competitions" };
  if (demo) {
    Object.assign(routes, Object.fromEntries(Object.entries(articles).map(([key, slug]) => [key, "/articles/" + slug])), { analysis: "/match-analysis" });
    for (const kind of ["teams", "competitions"]) {
      await probe.goto(origin + "/" + kind);
      const href = await probe.locator('main article a[href^="/' + kind + '/"]').first().getAttribute("href");
      if (!href) throw new Error("Missing hub fixture for " + kind);
      routes[kind + "-hub"] = href;
    }
  }
  await probe.close();
  for (const profile of profiles) {
    for (const [label, path] of Object.entries(routes)) {
      const options = { viewport: { width: profile.width, height: profile.height }, deviceScaleFactor: profile.dpr, reducedMotion: "reduce", colorScheme: "light" };
      const target = (label === "pre" && profile.name === "desktop") ||
        (["knowledge", "competitions"].includes(label) && profile.name === "phone");
      const coldCount = demo ? (phase === "07.8" && target ? 5 : 3) : 1;
      for (let repeat = 0; repeat < coldCount; repeat++) {
        const context = await browser.newContext(options);
        await context.addInitScript(() => {
          const metrics = { lcp: 0, lcpElement: "", shifts: [], longTasks: [] };
          window.qaMetrics = metrics;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              metrics.lcp = e.startTime;
              metrics.lcpElement = e.element?.tagName ?? "";
            }
          }).observe({type: "largest-contentful-paint", buffered: true});
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) if (!e.hadRecentInput) metrics.shifts.push([e.startTime, e.value]);
          }).observe({type: "layout-shift", buffered: true});
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) metrics.longTasks.push([e.startTime, e.duration]);
          }).observe({type: "longtask", buffered: true});
        });
        const page = await context.newPage();
        const client = await context.newCDPSession(page);
        await client.send("Network.enable");
        await client.send("Emulation.setCPUThrottlingRate", {rate: profile.cpu});
        await client.send("Network.emulateNetworkConditions", {
          offline: false, latency: profile.latency, downloadThroughput: profile.Mbps * 125000, uploadThroughput: profile.Mbps * 125000,
        });
        try {
          for (const cache of repeat === 0 && demo ? ["cold", "warm"] : ["cold"]) {
            const response = await page.goto(origin + path, {waitUntil: "load", timeout: 45000});
            await page.waitForTimeout(1200);
            const data = await page.evaluate(() => {
              const nav = performance.getEntriesByType("navigation")[0];
              const resources = performance.getEntriesByType("resource");
              const transferred = (items) => items.reduce((sum, item) => sum + item.transferSize, 0);
              const metrics = window.qaMetrics;
              let cls = 0, cluster = 0, start = -Infinity, previous = -Infinity;
              for (const [time, value] of metrics.shifts) {
                if (time - previous >= 1000 || time - start >= 5000) {start = time; cluster = 0;}
                cls = Math.max(cls, cluster += value);
                previous = time;
              }
              const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
              return {
                ttfb: nav.responseStart, lcp: metrics.lcp, lcpElement: metrics.lcpElement, cls,
                observedBlocking: metrics.longTasks.filter(([start]) => start >= fcp).reduce((sum, [, duration]) => sum + Math.max(0, duration - 50), 0),
                transfer: nav.transferSize + transferred(resources),
                images: transferred(resources.filter((entry) => entry.initiatorType === "img")),
                scripts: transferred(resources.filter((entry) => entry.initiatorType === "script" || /\.js(\?|$)/.test(entry.name))),
                requests: resources.length,
                currentSrc: Array.from(document.querySelectorAll("main img")).filter((image) => image.complete && image.naturalWidth).slice(0, 4).map((image) => image.currentSrc),
                canonical: document.querySelector('link[rel="canonical"]')?.href,
                robots: document.querySelector('meta[name="robots"]')?.content,
                overflow: document.documentElement.scrollWidth > innerWidth,
              };
            });
            samples.push({label, path, profile: profile.name, repeat, cache, status: response?.status(), ...data});
          }
          if (repeat === 0) {
            await page.screenshot({path: output + "/" + (demo ? "demo-" : "main-") + label + "-" + profile.width + "-light.png"});
            await page.emulateMedia({colorScheme: "dark"});
            await page.screenshot({path: output + "/" + (demo ? "demo-" : "main-") + label + "-" + profile.width + "-dark.png"});
          }
        } finally { await context.close(); }
      }
      save();
    }
    console.log("Measured " + profile.name + " on " + origin);
  }
  for (const path of ["/robots.txt", "/sitemap.xml", "/rss.xml"]) {
    const request = await browser.newContext();
    try {
      const response = await request.request.get(origin + path);
      checks.push({path, status: response.status(), type: response.headers()["content-type"], bytes: (await response.body()).length});
    } finally { await request.close(); }
  }
} finally {
  save();
  await browser.close();
  if (demo) relay.close();
}
