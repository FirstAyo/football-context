import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";

if (process.env.DEPLOYMENT_ENV !== "test" || process.env.POSTGRES_USER !== "identity_runtime") throw new Error("Isolated test environment required");
const pool = new pg.Pool({ host: "db", database: "postgres", user: "foundation_bootstrap", password: process.env.POSTGRES_BOOTSTRAP_PASSWORD });
let verify;
try {
  const database = "identity_cli_" + randomBytes(8).toString("hex");
  await pool.query(`CREATE DATABASE ${pg.escapeIdentifier(database)} OWNER ${pg.escapeIdentifier(process.env.MIGRATION_USER)}`);
  await pool.query(`REVOKE ALL ON DATABASE ${pg.escapeIdentifier(database)} FROM PUBLIC`);
  await pool.query(`GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(database)} TO identity_runtime`);
  const env = { ...process.env, POSTGRES_DB: database };
  if (spawnSync(process.execPath, ["--import", "tsx", "scripts/migrate.ts"], { env, stdio: "inherit" }).status !== 0) throw new Error("Migration failed");
  const password = randomUUID() + randomUUID();
  const input = JSON.stringify({ email: `owner-cli-${randomUUID()}@identity.test`, name: "CLI Test Owner", password });
  const args = ["--conditions=react-server", "--import", "tsx", "scripts/identity-cli.ts", "owner"];
  const created = spawnSync(process.execPath, args, { env, input, encoding: "utf8" });
  if (created.status !== 0 || (created.stdout + created.stderr).includes(password)) throw new Error("Owner CLI creation or output failed");
  const repeated = spawnSync(process.execPath, args, { env, input, encoding: "utf8" });
  if (repeated.status !== 1 || (repeated.stdout + repeated.stderr).includes(password)) throw new Error("Owner CLI repeat or output failed");
  verify = new pg.Pool({ host: "db", database, user: process.env.MIGRATION_USER, password: process.env.MIGRATION_PASSWORD });
  const count = await verify.query("SELECT (SELECT count(*) FROM staff_user)::integer AS users, (SELECT count(*) FROM staff_setup)::integer AS setups, (SELECT count(*) FROM staff_user_role WHERE role_id='owner')::integer AS owners");
  if (count.rows[0].users !== 1 || count.rows[0].setups !== 1 || count.rows[0].owners !== 1) throw new Error("Duplicate owner or incomplete setup");
  console.log("PASS: real stdin owner CLI created one owner, refused rerun, and printed no submitted credential. Isolated DB retained.");
} catch { console.error("FAIL: isolated owner CLI check; credentials suppressed."); process.exitCode = 1; }
finally { await verify?.end(); await pool.end(); }
