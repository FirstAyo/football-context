import { writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
const config = "/run/garage/config.toml";
const key = process.env.GARAGE_DEFAULT_ACCESS_KEY;
const bucket = process.env.GARAGE_DEFAULT_BUCKET;
if (
  !/^GK[a-f0-9]{32}$/.test(key ?? "") ||
  !/^[a-z0-9-]{3,63}$/.test(bucket ?? "") ||
  !/[a-f0-9]{64}/.test(process.env.GARAGE_RPC_SECRET ?? "") ||
  !(process.env.GARAGE_ADMIN_TOKEN?.length >= 64)
)
  throw new Error("Private storage configuration is incomplete");
writeFileSync("/run/garage/ready", "starting", { mode: 0o600 });
writeFileSync(
  config,
  `metadata_dir = "/var/lib/garage/meta"\ndata_dir = "/var/lib/garage/data"\ndb_engine = "sqlite"\nreplication_factor = 1\nrpc_bind_addr = "127.0.0.1:3901"\nrpc_public_addr = "127.0.0.1:3901"\n[s3_api]\ns3_region = "garage"\napi_bind_addr = "0.0.0.0:3900"\n[admin]\napi_bind_addr = "127.0.0.1:3903"\n`,
  { mode: 0o600 },
);
const child = spawn(
  "/usr/local/bin/garage",
  ["-c", config, "server", "--single-node", "--default-bucket"],
  { stdio: "ignore", env: { ...process.env, RUST_LOG: "warn" } },
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
let ready = false;
for (let i = 0; i < 60; i++) {
  const owner = spawnSync(
    "/usr/local/bin/garage",
    ["-c", config, "bucket", "deny", "--owner", "--key", key, bucket],
    { stdio: "ignore" },
  );
  const create = spawnSync(
    "/usr/local/bin/garage",
    ["-c", config, "key", "deny", "--create-bucket", key],
    { stdio: "ignore" },
  );
  if (owner.status === 0 && create.status === 0) {
    ready = true;
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!ready) {
  console.error("Storage provisioning failed; secrets suppressed.");
  child.kill("SIGTERM");
  process.exitCode = 1;
} else {
  writeFileSync("/run/garage/ready", "ready", { mode: 0o600 });
  console.log(
    "Private object storage ready; application key restricted to bucket reads/writes.",
  );
}
