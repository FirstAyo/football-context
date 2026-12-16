import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const path = process.argv.includes("--test") ? ".env.test" : ".env";
try {
  let source = readFileSync(path, "utf8");
  const defaults = {
    EDITORIAL_RECOVERY_SECRET: randomBytes(32).toString("hex"),
    MEDIA_S3_ENDPOINT: "http://storage:3900",
    MEDIA_S3_REGION: "garage",
    MEDIA_S3_BUCKET: "editorial-media",
    MEDIA_S3_ACCESS_KEY: "GK" + randomBytes(16).toString("hex"),
    MEDIA_S3_SECRET_KEY: randomBytes(32).toString("hex"),
    GARAGE_RPC_SECRET: randomBytes(32).toString("hex"),
    GARAGE_ADMIN_TOKEN: randomBytes(32).toString("hex"),
    MEDIA_UPLOAD_MAX_BYTES: "12582912",
    MEDIA_MAX_PIXELS: "25000000",
    MEDIA_MAX_DIMENSION: "10000",
    MEDIA_QUOTA_BYTES: "1073741824",
    MEDIA_RETAIN_MASTER: "false",
  };
  for (const [key, value] of Object.entries(defaults)) {
    const match = source.match(new RegExp(`^${key}=([^\\r\\n]*)`, "m"));
    if (!match) source += `\n${key}=${value}`;
    else if (!match[1].trim())
      source = source.replace(
        new RegExp(`^${key}=[^\\r\\n]*`, "m"),
        `${key}=${value}`,
      );
  }
  writeFileSync(path, source + "\n", { mode: 0o600 });
  console.log(
    "Added missing editorial settings; existing configuration and credentials preserved. No secrets printed.",
  );
} catch {
  console.error(
    "Initialize the existing identity environment before editorial configuration.",
  );
  process.exitCode = 1;
}
