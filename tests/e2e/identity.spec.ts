import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { emailText, fragmentToken, totp } from "../helpers/identity";
import { authenticationTest } from "../helpers/authentication-window";

const admin = process.env.TEST_ADMIN_URL ?? "http://localhost:3000/admin";
const publicOrigin = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const auth = admin + "/api/auth";
test.use({ screenshot: "off", trace: "off" });

for (const width of [320, 768, 1440])
  for (const theme of ["light", "dark"]) {
    test(`staff login ${width}px ${theme} reflow, keyboard and accessibility`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const remote: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).origin !== new URL(admin).origin)
          remote.push(request.url());
      });
      await page.goto(admin + "/login");
      if (theme === "dark")
        await page.getByRole("button", { name: "Use dark appearance" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Your perspective starts here.",
      );
      await expect(page.getByLabel("Staff email")).toBeVisible();
      await page
        .getByLabel("Password", { exact: true })
        .fill("visibility-test-only");
      await page.getByRole("button", { name: "Show password" }).click();
      await expect(
        page.getByLabel("Password", { exact: true }),
      ).toHaveAttribute("type", "text");
      await page.getByRole("button", { name: "Hide password" }).click();
      await page.getByLabel("Password", { exact: true }).clear();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(result.violations.map((violation) => violation.id)).toEqual([]);
      expect(remote).toEqual([]);
      await page.screenshot({
        path: `test-results/staff-login-${width}-${theme}.png`,
        fullPage: true,
      });
    });
  }

test("authentication and privileged APIs reject wrong hosts, origins and anonymous requests", async ({
  request,
}) => {
  expect((await request.get(admin + "/api/me")).status()).toBe(401);
  expect(
    (await request.get(admin + "/api/workspace?screen=home")).status(),
  ).toBe(401);
  expect(
    (
      await request.post(admin + "/api/account", {
        headers: { origin: new URL(admin).origin },
        data: { action: "profile", name: "Anonymous" },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post(auth + "/sign-up/email", {
        headers: { origin: new URL(admin).origin },
        data: {
          email: "unauthorized@identity.test",
          password: "untrusted-password",
          name: "Untrusted",
        },
      })
    ).status(),
  ).toBe(403);
  for (const origin of [
    publicOrigin,
    "null",
    "https://admin.identity.test.evil.test",
  ])
    expect(
      (
        await request.post(auth + "/sign-in/email", {
          headers: { origin },
          data: {},
        })
      ).status(),
    ).toBe(403);
  expect(
    (await request.post(auth + "/sign-in/email", { data: {} })).status(),
  ).toBe(403);
  if (process.env.TEST_ADMIN_URL) {
    for (const path of [
      "/admin",
      "/admin/login",
      "/admin/api/me",
      "/admin/api/workspace",
      "/admin/api/account",
      "/api/auth/sign-in/email",
      "/%61dmin/login",
      "/_next/data/build/admin.json",
    ])
      expect((await request.get(publicOrigin + path)).status()).toBe(403);
    expect((await request.get(admin + "/admin/login")).status()).toBe(404);
  }
});

test.describe("staff lifecycle without secret-bearing failure captures", () => {
  authenticationTest("invitation, verification, login, MFA, host-only cookie, logout and recovery", async ({
    page,
    context,
  }) => {
    const fixture = JSON.parse(
      readFileSync(".test-fixtures/browser.json", "utf8"),
    ) as { email: string; password: string; token: string };
    await page.goto(admin + "/accept-invitation#token=" + fixture.token);
    await page.screenshot({
      path: "test-results/staff-invitation.png",
      fullPage: true,
    });
    await page.getByLabel("Your name").fill("Browser Test Writer");
    await page.getByLabel("Password", { exact: true }).fill(fixture.password);
    await page.getByRole("button", { name: "Accept invitation" }).click();
    await expect(page.getByRole("status")).toContainText("Account created");
    const verification = fragmentToken(
      await emailText(fixture.email, "Verify your staff email"),
    );
    await page.goto(admin + "/verify-email#token=" + verification);
    await page.getByRole("button", { name: "Verify email address" }).click();
    await expect(page.getByRole("status")).toContainText("Email verified");
    await page.goto(admin + "/login");
    await page.getByLabel("Staff email").fill(fixture.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("incorrect-password");
    await page.getByRole("button", { name: "Sign in to the studio" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill(fixture.password);
    await page.getByRole("button", { name: "Sign in to the studio" }).click();
    await expect(page).toHaveURL(admin + "/mfa");
    // Capture the enrollment form before any setup key/recovery codes exist.
    await page.screenshot({
      path: "test-results/staff-mfa-enrollment.png",
      fullPage: true,
    });
    expect((await context.request.get(admin + "/api/me")).status()).toBe(403);
    await page.getByLabel("Password", { exact: true }).fill(fixture.password);
    await page.getByRole("button", { name: "Set up authenticator" }).click();
    const secret = await page.locator(".secret-key").innerText();
    const backup = await page.locator(".mfa-setup li code").first().innerText();
    await page.getByLabel("Authenticator code").fill(totp(secret));
    await page.getByRole("button", { name: "Verify code" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Your workspace, in context.",
    );
    await expect(page.locator(".role-line")).toHaveText("Writer");
    await page.screenshot({
      path: "test-results/staff-entry.png",
      fullPage: true,
    });
    if (admin.startsWith("https:")) {
      const cookies = await context.cookies(admin);
      const session = cookies.find(
        (cookie) => cookie.name === "__Host-staff.session_token",
      );
      expect(
        Boolean(
          session &&
          session.secure &&
          session.httpOnly &&
          session.path === "/" &&
          session.domain === new URL(admin).hostname,
        ),
      ).toBe(true);
      expect(
        (await context.cookies(publicOrigin)).some((cookie) =>
          cookie.name.includes("staff"),
        ),
      ).toBe(false);
      expect(
        (
          await context.request.post(auth + "/sign-out", {
            headers: { origin: publicOrigin },
            data: {},
          })
        ).status(),
      ).toBe(403);
      const denied = await context.request.get(publicOrigin + "/admin/api/me");
      expect(denied.status()).toBe(403);
      expect(denied.headers()["set-cookie"]).toBeUndefined();
    }
    await page.getByLabel("Your profile menu").click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(admin + "/login");
    expect((await context.request.get(admin + "/api/me")).status()).toBe(401);
    await page.getByLabel("Staff email").fill(fixture.email);
    await page.getByLabel("Password", { exact: true }).fill(fixture.password);
    await page.getByRole("button", { name: "Sign in to the studio" }).click();
    await expect(page).toHaveURL(admin + "/mfa-verify");
    await page.getByRole("button", { name: "Use a recovery code" }).click();
    await page.getByLabel("Recovery code").fill(backup);
    await page.getByRole("button", { name: "Verify code" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Your workspace",
    );
    await page.getByLabel("Your profile menu").click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.getByLabel("Staff email").fill(fixture.email);
    await page
      .getByRole("button", { name: "Send recovery instructions" })
      .click();
    await expect(page.getByRole("status")).toContainText(
      "If an eligible account exists",
    );
    const reset = fragmentToken(
      await emailText(fixture.email, "Reset your staff password"),
    );
    await page.goto(admin + "/reset-password#token=" + reset);
    await page
      .getByLabel("New password", { exact: true })
      .fill(fixture.password + "-reset");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByRole("status")).toContainText("Password updated");
  });
});
