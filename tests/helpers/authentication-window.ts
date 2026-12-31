import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { firefox, test as base } from "@playwright/test";

// Independent browser identities share a proxy IP and the real ten-second
// authentication limit. Give this setup wait its own fixture budget so it
// does not consume the application's existing test execution budget.
export const authenticationTest = base.extend<{
  authenticationRateWindow: void;
}>({
  context: async ({ context, contextOptions, browserName }, runWithContext) => {
    if (process.env.FOOTBALL_CONTEXT_FIREFOX_CA !== "true" || browserName !== "firefox") {
      await runWithContext(context);
      return;
    }
    if (process.env.TEST_ADMIN_URL !== "https://admin.identity.test" ||
        process.env.TEST_BASE_URL !== "https://public.identity.test") {
      throw new Error("This Firefox CA is limited to the separated-origin fixture");
    }
    const profile = mkdtempSync(join(tmpdir(), "football-context-firefox-"));
    try {
      const database = "sql:" + profile;
      execFileSync("certutil", ["-N", "-d", database, "--empty-password"]);
      execFileSync("certutil", [
        "-A", "-d", database, "-n", "Football Context fixture CA", "-t", "C,,",
        "-i", "/certificates/caddy/pki/authorities/local/root.crt",
      ]);
      const trusted = await firefox.launchPersistentContext(profile, contextOptions);
      try {
        await runWithContext(trusted);
      } finally {
        await trusted.close();
      }
    } finally {
      rmSync(profile, { recursive: true, force: true });
    }
  },
  authenticationRateWindow: [
    async ({ page }, use) => {
      await page.waitForTimeout(11000);
      await use();
    },
    { auto: true, timeout: 15000 },
  ],
});
