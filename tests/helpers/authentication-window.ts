import { test as base } from "@playwright/test";

// Independent browser identities share a proxy IP and the real ten-second
// authentication limit. Give this setup wait its own fixture budget so it
// does not consume the application's existing test execution budget.
export const authenticationTest = base.extend<{
  authenticationRateWindow: void;
}>({
  authenticationRateWindow: [
    async ({ page }, use) => {
      await page.waitForTimeout(11000);
      await use();
    },
    { auto: true, timeout: 15000 },
  ],
});
