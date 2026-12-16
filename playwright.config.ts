import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results/artifacts",
  fullyParallel: false,
  // These HTTPS suites share a proxy IP and intentionally keep real auth limits.
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.TEST_BASE_URL ?? "http://foundation.test:3000",
    browserName: "chromium",
    screenshot: "only-on-failure",
  },
});
