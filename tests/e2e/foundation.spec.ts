import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [320, 768, 1440]) {
  test(`foundation reflows and passes automated accessibility checks at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const external: string[] = [];
    page.on("request", (request) => {
      if (
        new URL(request.url()).origin !==
        new URL(process.env.TEST_BASE_URL ?? "http://foundation.test:3000")
          .origin
      )
        external.push(request.url());
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "to the",
    );
    await expect(
      page.getByText("No articles have been published yet.", { exact: false }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.getByRole("link", { name: "Explore our purpose" }).click();
    await expect(page).toHaveURL(/#our-purpose$/);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
    expect(external).toEqual([]);
    // Start fresh for review captures: mid-scroll full-page screenshots can
    // include fixed elements that are intentionally outside the live viewport.
    await page.goto("/");
    await page.screenshot({
      path: `test-results/foundation-${width}.png`,
      fullPage: true,
    });
  });
}

test("unknown routes are unavailable with a working return link", async ({
  page,
}) => {
  const response = await page.goto("/not-implemented");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Return home" }).click();
  await expect(page).toHaveURL("/");
});
