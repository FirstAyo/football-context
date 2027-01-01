import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { emailText, fragmentToken, totp } from "../helpers/identity";
const admin = process.env.TEST_ADMIN_URL!;
test.use({ screenshot: "off", trace: "off" });
async function enroll(page: Page, key: string) {
  // Preserve the real shared-proxy authentication rate window between identities.
  await page.waitForTimeout(11000);
  const fixture = JSON.parse(
    readFileSync(".test-fixtures/workspace.json", "utf8"),
  )[key];
  await page.goto(admin + "/accept-invitation#token=" + fixture.token);
  await page.getByLabel("Your name").fill("Editorial Browser " + key);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(page.getByRole("status")).toContainText("Account created");
  await page.goto(
    admin +
      "/verify-email#token=" +
      fragmentToken(await emailText(fixture.email, "Verify your staff email")),
  );
  await page.getByRole("button", { name: "Verify email address" }).click();
  await expect(page.getByRole("status")).toContainText("Email verified");
  await page.goto(admin + "/login");
  await page.getByLabel("Staff email").fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign in to the studio" }).click();
  await expect(page).toHaveURL(admin + "/mfa", { timeout: 15000 });
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await page.locator(".secret-key").innerText();
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your workspace, in context.",
  );
}
test("publishing, independent review, assignments, calendar and notifications are accessible", async ({
  page,
  browser,
}) => {
  test.setTimeout(420000);
  page.setDefaultTimeout(15000);
  await enroll(page, "workflow-owner");
  const suffix = randomUUID().slice(0, 8);
  await page.goto(admin + "/authors");
  await page
    .getByRole("button", { name: "Create author profile", exact: true })
    .click();
  await page.getByLabel("Display name").fill("Workflow Byline " + suffix);
  await page.getByRole("button", { name: "Save author profile" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  async function createArticle(target: Page, title: string) {
    await target.goto(admin + "/articles/new");
    await target.getByLabel("Article title", { exact: true }).fill(title);
    await target
      .getByRole("textbox", { name: "Article body", exact: true })
      .fill("Original reporting about thoughtful football journalism.");
    await expect(target).toHaveURL(/\/articles\/[a-f0-9-]{36}$/);
    await expect(target.locator(".draft-status")).toContainText(
      "Saved privately",
    );
    const byline = target.getByRole("combobox", {
      name: "Authors",
      exact: true,
    });
    await byline.fill("Workflow Byline " + suffix);
    await expect(
      target.getByRole("option", {
        name: "Workflow Byline " + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await byline.press("Enter");
    await target
      .getByRole("button", { name: "Save draft", exact: true })
      .click();
    await expect(target.locator(".draft-status")).toContainText(
      "Saved privately",
    );
    await target
      .getByRole("button", { name: "Save / refresh workflow", exact: true })
      .click();
    return new URL(target.url()).pathname.split("/").at(-1)!;
  }
  const directId = await createArticle(page, "Workflow owner story " + suffix);
  await page.getByRole("button", { name: "Publish now", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Publish now", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Confirm publish now", exact: true })
    .click();
  await expect(
    page.getByText("Availability: published", { exact: true }),
  ).toBeVisible();
  await test.step("Historical article URLs follow the current eligible edition over HTTPS", async () => {
    const publicOrigin = new URL(process.env.TEST_BASE_URL!).origin;
    expect(publicOrigin).toBe("https://public.identity.test");
    const options = { maxRedirects: 0 };
    const path = (slug: string) => publicOrigin + "/articles/" + slug;
    const api = page.request;
    const articleUrl = admin + "/api/editorial/articles/" + directId;
    async function draft() {
      const response = await api.get(articleUrl);
      expect(response.status()).toBe(200);
      return response.json();
    }
    async function change(slug: string, index = true) {
      const current = await draft();
      const response = await api.post(admin + "/api/editorial/save", {
        headers: { Origin: admin },
        data: {
          id: directId,
          version: current.version,
          mutationId: randomUUID(),
          article: { ...current.snapshot, slug, intendedIndexing: index },
        },
      });
      expect(response.status()).toBe(200);
    }
    async function workflow(action: "publish" | "unpublish") {
      const response = await api.get(admin + "/api/workflow/articles/" + directId);
      expect(response.status()).toBe(200);
      const current = await response.json();
      const changed = await api.post(admin + "/api/workflow/actions", {
        headers: { Origin: admin },
        data: {
          articleId: directId,
          articleVersion: current.articleVersion,
          workflowVersion: current.version,
          action,
        },
      });
      expect(changed.status()).toBe(200);
    }
    async function redirect(from: string, to: string) {
      for (const method of ["GET", "HEAD"]) {
        const source = await api.fetch(path(from) + "?utm_source=fixture", { ...options, method });
        expect(source.status()).toBe(308);
        expect(source.headers().location).toBe(path(to));
        expect(source.headers()["cache-control"]).toContain("no-store");
        if (method === "HEAD") expect(await source.text()).toBe("");
      }
      expect((await api.get(path(to), options)).status()).toBe(200);
      console.log("GET and HEAD 308", path(from), "→", path(to));
    }
    async function unavailable(slug: string) {
      const response = await api.get(path(slug), options);
      expect(response.status()).toBe(404);
      expect(response.headers().location).toBeUndefined();
      expect((await response.text()).split("</head>")[0]).not.toContain("Workflow owner story " + suffix);
    }
    async function feedItem(slug: string) {
      const response = await api.get(publicOrigin + "/rss.xml", options);
      expect(response.status()).toBe(200);
      const feed = await response.text();
      return feed.match(/<item>[\s\S]*?<\/item>/g)?.find((item) =>
        item.includes("<link>" + path(slug) + "</link>"));
    }
    const a = (await draft()).snapshot.slug;
    const b = a + "-b";
    const c = a + "-c";
    const original = await feedItem(a);
    expect(original).toContain('<guid isPermaLink="false">' + directId + '</guid>');
    await change(b);
    await unavailable(b);
    expect((await api.get(path(a), options)).status()).toBe(200);
    await workflow("publish");
    await redirect(a, b);
    expect(await feedItem(a)).toBeUndefined();
    expect(await feedItem(b)).toBe(original?.replace(path(a), path(b)));
    await change(c, false);
    await workflow("publish");
    await redirect(a, c);
    await redirect(b, c);
    expect(await feedItem(c)).toBeUndefined();
    expect(await (await api.get(publicOrigin + "/sitemap.xml")).text()).not.toContain(path(c));
    await workflow("unpublish");
    for (const slug of [a, b, c]) await unavailable(slug);
    await change(a);
    await workflow("publish");
    await redirect(b, a);
    await redirect(c, a);
    expect(await feedItem(a)).toBe(original);
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Schedule publication", exact: true })
    .click();
  let dialog = page.getByRole("dialog", {
    name: "Schedule publication",
    exact: true,
  });
  const future = new Date(Date.now() + 3600000).toISOString().slice(0, 16);
  await dialog.getByLabel("Publication date and time").fill(future);
  await dialog.getByLabel("IANA time zone").fill("UTC");
  await dialog
    .getByRole("button", { name: "Confirm schedule publication", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page.goto(admin + "/calendar?date=" + future.slice(0, 10));
  await expect(
    page.getByRole("table", { name: /Publication schedules/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Workflow owner story " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page
    .getByRole("combobox", { name: "Editorial status", exact: true })
    .selectOption("scheduled");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByRole("link", {
      name: "Workflow owner story " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Calendar view", exact: true })
    .selectOption("agenda");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator(".calendar-agenda")).toContainText("Publication");
  for (const [label, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
    ["narrow", 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("heading", { name: "Editorial calendar", exact: true }),
    ).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await page.getByLabel("Appearance").selectOption(theme);
      await expect(page.locator(".admin-workspace")).toHaveAttribute(
        "data-theme",
        theme,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (label !== "narrow")
        await page.screenshot({
          path: `test-results/phase05-calendar-${label}-${theme}.png`,
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(admin + "/articles/" + directId);
  await page
    .getByRole("button", { name: "Reschedule publication", exact: true })
    .click();
  dialog = page.getByRole("dialog", {
    name: "Reschedule publication",
    exact: true,
  });
  await dialog
    .getByLabel("Publication date and time")
    .fill(new Date(Date.now() + 7200000).toISOString().slice(0, 16));
  await dialog.getByLabel("IANA time zone").fill("UTC");
  await dialog
    .getByRole("button", {
      name: "Confirm reschedule publication",
      exact: true,
    })
    .click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole("button", { name: "Cancel schedule", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm cancel schedule", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const writerContext = await browser.newContext();
  const writer = await writerContext.newPage();
  await enroll(writer, "workflow-writer");
  const reviewId = await createArticle(
    writer,
    "Workflow review story " + suffix,
  );
  await writer
    .getByRole("button", { name: "Submit for review", exact: true })
    .click();
  await writer
    .getByRole("button", { name: "Confirm submit for review", exact: true })
    .click();
  await expect(
    writer.getByText("Working: submitted", { exact: true }),
  ).toBeVisible();
  await expect(
    writer.getByRole("button", { name: "Publish now", exact: true }),
  ).toHaveCount(0);
  const editorContext = await browser.newContext();
  const editor = await editorContext.newPage();
  await enroll(editor, "workflow-editor");
  await editor.goto(admin + "/review");
  await expect(
    editor.getByRole("link", {
      name: "Workflow review story " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  await editor.goto(admin + "/review/" + reviewId);
  await expect(
    editor.getByRole("heading", {
      name: "Review submitted content",
      exact: true,
    }),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "Request changes", exact: true })
    .click();
  await editor
    .getByLabel("Requested changes (private)")
    .fill("Clarify the reporting source.");
  await editor
    .getByRole("button", { name: "Confirm request changes", exact: true })
    .click();
  await expect(
    editor.getByText("Working: changes-requested", { exact: true }),
  ).toBeVisible();
  await writer.goto(admin + "/notifications");
  await expect(writer.locator(".notification-list")).toContainText(
    "request-changes",
  );
  await writer
    .getByRole("button", { name: "Mark all as read", exact: true })
    .click();
  await expect(
    writer.getByText("0 unread notifications", { exact: true }),
  ).toBeVisible();
  await writer.goto(admin + "/articles/" + reviewId);
  await writer
    .getByRole("button", { name: "Submit for review", exact: true })
    .click();
  await writer
    .getByRole("button", { name: "Confirm submit for review", exact: true })
    .click();
  await editor.goto(admin + "/review/" + reviewId);
  await editor
    .getByRole("button", { name: "Approve revision", exact: true })
    .click();
  await editor
    .getByRole("button", { name: "Confirm approve revision", exact: true })
    .click();
  await expect(
    editor.getByText("Working: approved", { exact: true }),
  ).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Publish now", exact: true }),
  ).toHaveCount(0);
  await page.goto(admin + "/articles/" + reviewId);
  await page
    .getByRole("button", { name: "Manage editorial assignment", exact: true })
    .click();
  dialog = page.getByRole("dialog", {
    name: "Editorial assignment",
    exact: true,
  });
  await dialog
    .getByLabel("Assignment instructions")
    .fill("Check attribution before the deadline.");
  await dialog.getByLabel("Editorial deadline (optional)").fill(future);
  let releaseRefresh = () => {};
  const refreshGate = new Promise<void>((resolve) => { releaseRefresh = resolve; });
  await page.route("**/api/workflow/articles/" + reviewId, async (route) => {
    await refreshGate;
    await route.continue();
  }, { times: 1 });
  const publishNow = page.getByRole("button", { name: "Publish now", exact: true });
  try {
    await dialog
      .getByRole("button", { name: "Save editorial assignment", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect(publishNow).toBeDisabled();
  } finally {
    releaseRefresh();
  }
  await publishNow.click();
  await page
    .getByRole("button", { name: "Confirm publish now", exact: true })
    .click();
  await expect(
    page.getByText("Availability: published", { exact: true }),
  ).toBeVisible();
  for (const path of [
    "/review",
    "/tasks?status=team",
    "/publishing-jobs",
    "/notifications",
  ]) {
    await page.goto(admin + path);
    await expect(page.locator(".admin-workspace")).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  }
  await writerContext.close();
  await editorContext.close();
});
