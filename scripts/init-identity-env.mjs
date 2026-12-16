import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const secret = () => randomBytes(32).toString("hex");
const test = process.argv.includes("--test");
const path = test ? ".env.test" : ".env";
try {
  let text = test ? "" : readFileSync(path, "utf8");
  const defaults = {
    ...(test
      ? {
          COMPOSE_PROJECT_NAME: "football-context-identity-tests",
          POSTGRES_DB: "identity_test",
          POSTGRES_USER: "identity_runtime",
          POSTGRES_PASSWORD: secret(),
          POSTGRES_BOOTSTRAP_PASSWORD: secret(),
          SITE_NAME: "Football Context Test",
        }
      : {}),
    ADMIN_ORIGIN: test
      ? "https://admin.identity.test"
      : "http://localhost:3000",
    PUBLIC_ORIGIN: test
      ? "https://public.identity.test"
      : "http://localhost:3000",
    DEPLOYMENT_ENV: test ? "test" : "local",
    ADMIN_ROUTING_MODE: test ? "host" : "path",
    COMPOSE_PROFILES: "local",
    BETTER_AUTH_SECRET: secret(),
    TRUSTED_PROXY_TOKEN: secret(),
    MIGRATION_USER: "identity_migrator",
    MIGRATION_PASSWORD: secret(),
    SMTP_HOST: "mailpit",
    SMTP_PORT: "1025",
    SMTP_FROM: "Editorial Studio <studio@local.test>",
    MAILPIT_PORT: "8025",
  };
  if (!test)
    defaults.ADMIN_ORIGIN =
      text.match(/^PUBLIC_ORIGIN=(.+)$/m)?.[1].trim() || defaults.ADMIN_ORIGIN;
  for (const [key, value] of Object.entries(defaults)) {
    const pattern = new RegExp(`^${key}=([^\\r\\n]*)`, "m");
    const existing = text.match(pattern);
    if (!existing) text += `\n${key}=${value}`;
    else if (!existing[1].trim())
      text = text.replace(pattern, `${key}=${value}`);
  }
  writeFileSync(path, text + "\n", { flag: test ? "wx" : "w", mode: 0o600 });
  console.log(
    test
      ? "Created isolated test configuration; no secrets printed."
      : "Added missing Phase 02 settings; existing values preserved. Review configured origins if using a custom port.",
  );
} catch (error) {
  console.error(
    error.code === "EEXIST"
      ? "Existing test configuration preserved."
      : "Could not initialize identity configuration.",
  );
  if (error.code !== "EEXIST") process.exitCode = 1;
}
