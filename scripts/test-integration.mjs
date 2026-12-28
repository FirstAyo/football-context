import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";

if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  process.env.POSTGRES_USER !== "identity_runtime"
)
  throw new Error("Isolated test environment required");
const pool = new pg.Pool({
  host: "db",
  database: "postgres",
  user: "foundation_bootstrap",
  password: process.env.POSTGRES_BOOTSTRAP_PASSWORD,
});
try {
  for (const suite of process.env.TEST_SUITE
    ? [process.env.TEST_SUITE]
    : ["identity", "editorial", "workflow", "football"]) {
    if (!["identity", "editorial", "workflow", "football"].includes(suite))
      throw new Error("Unknown isolated suite");
    const database = `identity_spec_${randomBytes(8).toString("hex")}`;
    await pool.query(
      `CREATE DATABASE ${pg.escapeIdentifier(database)} OWNER ${pg.escapeIdentifier(process.env.MIGRATION_USER)}`,
    );
    await pool.query(
      `REVOKE ALL ON DATABASE ${pg.escapeIdentifier(database)} FROM PUBLIC`,
    );
    await pool.query(
      `GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(database)} TO identity_runtime`,
    );
    await pool.query(
      `GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(database)} TO ${pg.escapeIdentifier(process.env.WORKER_DB_USER)}`,
    );
    const env = { ...process.env, POSTGRES_DB: database };
    const migration = spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/migrate.ts"],
      { env, stdio: "inherit" },
    );
    if (migration.status !== 0) throw new Error("Test migration failed");
    const rerun = spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/migrate.ts"],
      { env, stdio: "inherit" },
    );
    if (rerun.status !== 0) throw new Error("Test migration rerun failed");
    const result = spawnSync(
      process.execPath,
      [
        "--conditions=react-server",
        "--import",
        "tsx",
        "--test",
        "--test-concurrency=1",
        `tests/integration/${suite}.test.ts`,
      ],
      {
        env: {
          ...env,
          TEST_RUNTIME_USER: env.POSTGRES_USER,
          TEST_RUNTIME_PASSWORD: env.POSTGRES_PASSWORD,
          POSTGRES_USER: env.MIGRATION_USER,
          POSTGRES_PASSWORD: env.MIGRATION_PASSWORD,
        },
        stdio: "inherit",
      },
    );
    process.exitCode = result.status ?? 1;
    if (process.exitCode) break;
    console.log(
      "Isolated test database retained for review; no development data or persistent volume removed.",
    );
  }
} catch {
  console.error("Isolated integration run failed; credentials suppressed.");
  process.exitCode = 1;
} finally {
  await pool.end();
}
