import { createHash } from "node:crypto";
import { mkdir, readFile, access } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

// Editor declarations come from the same locked Linux toolchain as the app.
// Application commands continue to run in Docker, never in this host copy.
await access("/.dockerenv");
const workspace = "/workspace";
const digest = (value) => createHash("sha256").update(value).digest("hex");
if (
  digest(await readFile("/app/package-lock.json")) !==
  digest(await readFile(path.join(workspace, "package-lock.json")))
)
  throw new Error("Rebuild the development tools image for the current lockfile");
if (process.argv[2] === "--typegen") {
  execFileSync(process.execPath, ["/app/node_modules/next/dist/bin/next", "typegen"], {
    cwd: workspace,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
} else if (process.argv.length === 2) {
  const destination = path.join(workspace, "node_modules");
  await mkdir(destination, { recursive: true });
  // One archive avoids thousands of slow Windows bind-mount round trips.
  // Dereference npm bin links so extraction needs no Windows symlink privilege.
  execFileSync("tar", [
    "--dereference", "-czf", path.join(destination, ".editor-toolchain.tar.gz"),
    "-C", "/app/node_modules", ".",
  ], { stdio: "inherit" });
  console.log("Extract node_modules/.editor-toolchain.tar.gz into node_modules on the host, then rerun with --typegen.");
} else {
  throw new Error("Usage: node scripts/setup-editor.mjs [--typegen]");
}
