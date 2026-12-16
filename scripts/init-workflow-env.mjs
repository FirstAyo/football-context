import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const test = process.argv.includes("--test"),
  path = test ? ".env.test" : ".env";
try {
  let source = readFileSync(path, "utf8");
  for (const [key, value] of Object.entries({
    WORKER_DB_USER: test ? "publishing_worker_test" : "publishing_worker",
    WORKER_DB_PASSWORD: randomBytes(32).toString("hex"),
    WORKER_POLL_MS: "2000",
    EDITORIAL_INDEPENDENT_REVIEW: "true",
  })) {
    const pattern = new RegExp(`^${key}=([^\\r\\n]*)`, "m"),
      match = source.match(pattern);
    if (!match) source += `\n${key}=${value}`;
    else if (!match[1].trim())
      source = source.replace(pattern, `${key}=${value}`);
  }
  writeFileSync(path, source + "\n", { mode: 0o600 });
  console.log(
    "Added missing Phase 05 settings; existing secrets and data preserved.",
  );
} catch {
  console.error(
    "Initialize the existing environment first; no secrets printed.",
  );
  process.exitCode = 1;
}
