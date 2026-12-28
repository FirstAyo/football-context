import { randomBytes } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const action = process.argv[2] ?? "status";
const path = ".env.demo";
const secret = () => randomBytes(32).toString("hex");
function init() {
  const port = Number(process.env.DEMO_PORT ?? 3001);
  if (
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535 ||
    [3000, 8025, 8026].includes(port)
  )
    throw Error("Invalid demo port");
  const origin = "http://127.0.0.1:" + port;
  const project = "reader-demo-" + secret().slice(0, 12);
  const config = parseEnv(readFileSync(".env.example", "utf8"));
  for (const key in config) if (!config[key]) config[key] = secret();
  Object.assign(config, {
    COMPOSE_PROJECT_NAME: project,
    DEMO_PROJECT: project,
    DEMO_PASSWORD: "Local-" + secret(),
    APP_PORT: String(port),
    SITE_NAME: "Football Context · Demo",
    PUBLIC_ORIGIN: origin,
    ADMIN_ORIGIN: origin,
    POSTGRES_DB: "reader_demo",
    POSTGRES_USER: "demo_runtime",
    MAILPIT_PORT: "8026",
    MEDIA_S3_BUCKET: "reader-demo",
    MEDIA_S3_ACCESS_KEY: "GK" + secret().slice(0, 32),
  });
  writeFileSync(
    path,
    Object.entries(config)
      .map(([k, v]) => k + "=" + v)
      .join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
}
if (!existsSync(path) && action === "start") init();
const env = parseEnv(readFileSync(path, "utf8"));
const project = env.DEMO_PROJECT;
if (
  !/^reader-demo-[a-f0-9]{12}$/.test(project) ||
  project !== env.COMPOSE_PROJECT_NAME ||
  env.POSTGRES_DB !== "reader_demo" ||
  env.POSTGRES_USER !== "demo_runtime" ||
  env.DEPLOYMENT_ENV !== "local" ||
  env.ADMIN_ORIGIN !== env.PUBLIC_ORIGIN ||
  env.PUBLIC_ORIGIN !== "http://127.0.0.1:" + env.APP_PORT ||
  env.MEDIA_S3_ENDPOINT !== "http://storage:3900" ||
  env.MEDIA_S3_BUCKET !== "reader-demo" ||
  env.SMTP_HOST !== "mailpit"
)
  throw Error("Demo isolation check failed");
mkdirSync(".test-fixtures/local-demo", { recursive: true });
function compose(...args) {
  const options = { ...process.env };
  for (const name in options)
    if (
      name in env ||
      /^(COMPOSE_|SMTP_|DOCKER_HOST|DOCKER_CONTEXT)/.test(name)
    )
      delete options[name];
  const result = spawnSync(
    "docker",
    [
      "--context",
      "default",
      "compose",
      "--env-file",
      path,
      "-p",
      project,
      "-f",
      "compose.yaml",
      "-f",
      "compose.demo.yaml",
      "--profile",
      "local",
      "--profile",
      "tools",
      ...args,
    ],
    { env: options, stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(1);
}
const run = (...args) => compose("run", "--rm", "--no-deps", ...args);
if (action === "reset") {
  if (process.argv[3] !== "--confirm-demo")
    throw Error("Pass --confirm-demo to rotate the demo project");
  compose("stop");
  renameSync(path, path + "." + project);
  init();
  console.log(
    "Fresh isolated project selected. Run start and seed. Previous demo retained.",
  );
} else if (
  action === "start" &&
  existsSync(".test-fixtures/local-demo/" + project + ".started")
) {
  compose("up", "-d", "--wait", "db", "storage", "mailpit", "app", "worker");
} else if (action === "start" || action === "build") {
  compose(
    "build",
    "identity-tools",
    "db-provision",
    "app",
    "worker",
    "storage",
  );
  compose("up", "-d", "--wait", "db", "storage", "mailpit");
  run("db-provision");
  run("identity-tools", "npm", "run", "db:migrate");
  compose("up", "-d", "--wait", "app", "worker");
  writeFileSync(".test-fixtures/local-demo/" + project + ".started", "ready");
  console.log(env.PUBLIC_ORIGIN);
} else if (action === "stop") compose("stop");
else if (action === "restart") {
  compose("stop");
  compose("up", "--wait", "-d", "db", "storage", "mailpit", "app", "worker");
} else if (action === "screens") {
  const result = spawnSync(
    "docker",
    [
      "--context",
      "default",
      "run",
      "--rm",
      "--shm-size=1g",
      "--network",
      "container:" + project + "-app-1",
      "-v",
      "./test-results:/app/test-results",
      "-v",
      "./scripts:/app/scripts:ro",
      "-e",
      "APP_PORT=" + env.APP_PORT,
      "football-context-identity-tests-browser",
      "node",
      "scripts/demo/screens.mjs",
    ],
    { stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(1);
} else if (action === "status") compose("ps");
else if (["seed", "refresh", "check", "invite"].includes(action)) {
  run(
    "-v",
    "./src:/app/src:ro",
    "-v",
    "./scripts:/app/scripts:ro",
    "identity-tools",
    "node",
    "--conditions=react-server",
    "--import",
    "tsx",
    "scripts/demo/seed.ts",
    action,
  );
} else throw Error("Unknown command");
