import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { spawn } from "node:child_process";

if (!process.stdin.isTTY) {
  console.error(
    "Interactive terminal required. Use scripts/owner.ps1 on Windows.",
  );
  process.exit(1);
}
let muted = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding);
    done();
  },
});
const reader = createInterface({
  input: process.stdin,
  output,
  terminal: true,
});
try {
  const email = await reader.question("Owner email (local test address): ");
  const name = await reader.question("Owner display name: ");
  process.stdout.write("Owner password (14–128 characters, hidden): ");
  muted = true;
  let password = await reader.question("");
  muted = false;
  process.stdout.write("\n");
  reader.close();
  const child = spawn(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "scripts/identity-cli.ts",
      "owner",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  child.stdin.end(JSON.stringify({ email, name, password }));
  password = "";
  process.exitCode = await new Promise((resolve) =>
    child.on("close", (code) => resolve(code ?? 1)),
  );
} catch {
  console.error("Owner setup interrupted; no credentials printed.");
  process.exitCode = 1;
} finally {
  reader.close();
}
