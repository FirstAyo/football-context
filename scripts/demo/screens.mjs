import { chromium } from "@playwright/test";
import { createServer, connect } from "node:net";
import assert from "node:assert/strict";

const port = Number(process.env.APP_PORT);
assert(port > 1024 && port !== 3000);
const origin = "http://127.0.0.1:" + port;
const relay = createServer((socket) => {
  const app = connect(3000, "127.0.0.1");
  app.on("error", () => socket.destroy());
  socket.on("error", () => app.destroy());
  socket.pipe(app).pipe(socket);
});
relay.listen(port, "127.0.0.1");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ baseURL: origin });
  const screens = {
    home: "/",
    article: "/articles/demo-offside-one-pass-at-a-time",
    competition: "/competitions/coastal-league",
    team: "/teams/harbour-athletic",
    analysis: "/match-analysis",
    knowledge: "/knowledge",
    search: "/search?q=Harbour",
  };
  const failures = new Set();
  page.on("pageerror", (error) => failures.add(error.name));
  page.on("response", (r) => {
    if (r.status() >= 400)
      failures.add(r.status() + " " + r.url().split("?")[0]);
  });
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(origin + "/")
      ? route.continue()
      : route.abort(),
  );
  for (const path of [
    "/latest",
    "/category/football-news",
    "/competitions",
    "/leagues",
    "/teams",
    "/football-explained",
    "/series",
    "/series/reading-the-pitch",
    "/authors/iris-north",
    "/admin/login",
  ]) {
    const response = await page.request.get(path);
    assert.equal(response.status(), 200, path);
  }
  for (const key of ["draft", "review", "schedule", "withdrawal"]) {
    assert.equal(
      (
        await page.request.get("/articles/demo-private-" + key + "-rehearsal")
      ).status(),
      404,
    );
  }
  for (const path of [
    "/rss.xml",
    "/sitemap.xml",
    "/search?q=private",
    "/latest",
    "/",
  ]) {
    const r = await page.request.get(path);
    assert.equal(r.status(), 200);
    assert(!/demo-private-\w+-rehearsal/.test(await r.text()));
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page
        .context()
        .addCookies([{ url: origin, name: "reader_theme", value: theme }]);
      for (const [name, path] of Object.entries(screens)) {
        const response = await page.goto(path);
        assert.equal(response?.status(), 200, path);
        await page.locator(".reader[data-theme=" + theme + "]").waitFor();
        const file = "test-results/demo/" + name + "-" + width + "-" + theme;
        const check = await page.evaluate(async () => {
          await document.fonts.ready;
          const imgs = [...document.images];
          await Promise.all(
            imgs.map((img) => {
              img.loading = "eager";
              return img.decode().catch(() => null);
            }),
          );
          return {
            bad: imgs.filter((i) => !i.naturalWidth).length,
            overflow: document.documentElement.scrollWidth > innerWidth,
            stories: document.querySelectorAll("article").length,
          };
        });
        if (check.overflow || check.bad || !check.stories)
          failures.add(file + " " + JSON.stringify(check));
        await page.screenshot({ path: file + ".png", fullPage: true });
        if (name === "home") {
          await page.screenshot({ path: file + "-viewport.png" });
          if (width <= 768) {
            await page.locator(".open-menu").click();
            await page.screenshot({
              path: "test-results/demo/menu-" + width + "-" + theme + ".png",
            });
            await page.keyboard.press("Escape");
          }
        }
      }
      console.log(width, theme);
    }
  }
  console.log([...failures].slice(0, 12));
  assert.equal(failures.size, 0);
} finally {
  await browser.close();
  relay.close();
}
