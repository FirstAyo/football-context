import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { z } from "zod";
import sharp from "sharp";

if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  process.env.POSTGRES_USER !== "identity_runtime"
)
  throw new Error("Isolated browser test setup only");
process.env.POSTGRES_USER = process.env.MIGRATION_USER;
process.env.POSTGRES_PASSWORD = process.env.MIGRATION_PASSWORD;
const { db } = await import("../src/server/identity/db");
const { getPool } = await import("../src/server/database");
const { setup } = await import("../src/server/identity/schema");
const { bootstrapOwner, createInvitation } =
  await import("../src/server/identity/staff");
const { emailText, fragmentToken } = await import("../tests/helpers/identity");
try {
  if (!(await db.select().from(setup)).length)
    await bootstrapOwner({
      email: "browser-owner@identity.test",
      name: "Browser Fixture Owner",
      password: randomUUID() + randomUUID(),
    });
  const email = `browser-${randomUUID()}@identity.test`;
  const password = randomUUID() + "-local-fixture";
  await createInvitation(email, ["writer"], null);
  const token = fragmentToken(
    await emailText(email, "Your editorial studio invitation"),
  );
  mkdirSync(".test-fixtures", { recursive: true });
  writeFileSync(
    ".test-fixtures/editorial-image.png",
    await sharp({
      create: { width: 800, height: 500, channels: 3, background: "#176449" },
    })
      .png()
      .toBuffer(),
  );
  writeFileSync(
    ".test-fixtures/browser.json",
    JSON.stringify(
      z
        .object({ email: z.email(), password: z.string(), token: z.string() })
        .parse({ email, password, token }),
    ),
    { mode: 0o600 },
  );
  const workspace: Record<
    string,
    { email: string; password: string; token: string }
  > = {};
  for (const fixtureKey of [
    "owner",
    "writer",
    "editorial-owner",
    "editorial-writer",
    "workflow-owner",
    "workflow-writer",
    "workflow-editor",
    "site-owner",
    "site-review-owner",
    "site-accessibility-owner",
    "football-owner",
    "football-writer",
  ]) {
    const role = fixtureKey
      .replace("editorial-", "")
      .replace("workflow-", "")
      .replace(/^site-(?:(?:review|accessibility)-)?/, "")
      .replace("football-", "");
    const email = `workspace-${role}-${randomUUID()}@identity.test`;
    const password = randomUUID() + "-local-fixture";
    await createInvitation(email, [role], null);
    const token = fragmentToken(
      await emailText(email, "Your editorial studio invitation"),
    );
    workspace[fixtureKey] = { email, password, token };
  }
  writeFileSync(".test-fixtures/workspace.json", JSON.stringify(workspace), {
    mode: 0o600,
  });
  console.log(
    "Disposable browser invitation prepared in ignored local fixtures; no secrets printed.",
  );
} catch {
  console.error("Browser fixture setup failed; secrets suppressed.");
  process.exitCode = 1;
} finally {
  await getPool().end();
}
