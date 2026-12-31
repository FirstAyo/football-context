import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { chromium } from "@playwright/test";

const stage = process.env.STAGE;
const executable = process.env.LIGHTHOUSE_CLI;
if (!["before", "after"].includes(stage) || !executable) throw new Error("The pinned local Lighthouse runner is required");
const repeats = Number(process.env.LIGHTHOUSE_RUNS ?? "3");
if (![1, 2, 3].includes(repeats)) throw new Error("Use one to three local samples");
const origin = "http://127.0.0.1:3001";
const routes = {
  home: ["/", "mobile"],
  pre: ["/articles/demo-harbour-athletic-v-westmere-the-space-behind-the-first-press", "desktop"],
  knowledge: ["/knowledge", "mobile"],
  competitions: ["/competitions", "mobile"],
};
const relay = createServer((client) => {
  const upstream = connect(3000, "127.0.0.1");
  client.on("error", () => upstream.destroy());
  upstream.on("error", () => client.destroy());
  client.pipe(upstream).pipe(client);
});
await new Promise((resolve) => relay.listen(3001, "127.0.0.1", resolve));
const evidence = "test-results/phase-07-8/" + stage + "/lighthouse";
mkdirSync(evidence, { recursive: true });
const measurements = [];
try {
  for (let n = 1; n <= repeats; n++) {
    for (const [label, [pathname, profile]] of Object.entries(routes)) {
      const output = evidence + "/" + label + "-" + n + ".json";
      const flags = [
        "--output=json", "--output-path=" + output,
        "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
        "--max-wait-for-fcp=20000", "--max-wait-for-load=30000",
        ...(profile === "desktop" ? ["--preset=desktop"] : []),
        "--only-categories=performance,accessibility,best-practices,seo",
      ];
      const child = spawn(process.execPath, [executable, origin + pathname, ...flags], {
        env: { ...process.env, CHROME_PATH: chromium.executablePath() },
        stdio: ["ignore", "ignore", "inherit"],
        timeout: 150000,
      });
      const status = await new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", resolve);
      });
      assert.equal(status, 0, "Lighthouse failed for " + label);
      const result = JSON.parse(readFileSync(output, "utf8"));
      assert(!result.runtimeError, "Lighthouse reported a runtime error");
      const audits = result.audits;
      measurements.push({
        label, path: pathname, profile, run: n, lighthouse: result.lighthouseVersion,
        lcp: audits["largest-contentful-paint"].numericValue,
        cls: audits["cumulative-layout-shift"].numericValue,
        tbt: audits["total-blocking-time"].numericValue,
        scores: Object.fromEntries(Object.entries(result.categories).map(([name, info]) => [name, info.score])),
      });
      console.log([stage, label, profile, n, result.lighthouseVersion].join(" "));
      writeFileSync(evidence + "/summary.json", JSON.stringify({ stage, image: process.env.IMAGE_ID, measurements }, null, 2));
    }
  }
} finally {
  relay.close();
}
