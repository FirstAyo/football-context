import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

try {
  const example = readFileSync(".env.example", "utf8");
  const configured = example
    .replace(
      "POSTGRES_PASSWORD=",
      `POSTGRES_PASSWORD=${randomBytes(32).toString("hex")}`,
    )
    .replace(
      "POSTGRES_BOOTSTRAP_PASSWORD=",
      `POSTGRES_BOOTSTRAP_PASSWORD=${randomBytes(32).toString("hex")}`,
    );
  writeFileSync(".env", configured, { flag: "wx", mode: 0o600 });
  console.log(
    "Created .env with a random local-only password. No values printed.",
  );
} catch (error) {
  if (error.code === "EEXIST")
    console.log(
      "Existing .env preserved. Validate it before starting Compose.",
    );
  else {
    console.error("Could not initialize local configuration.");
    process.exitCode = 1;
  }
}
