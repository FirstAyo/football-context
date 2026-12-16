import assert from "node:assert/strict";
import pg from "pg";
if (process.env.DEPLOYMENT_ENV !== "test")
  throw new Error("Isolated worker check only");
const pool = new pg.Pool({
  host: "db",
  database: process.env.POSTGRES_DB,
  user: process.env.MIGRATION_USER,
  password: process.env.MIGRATION_PASSWORD,
  max: 1,
});
try {
  const { rows } = await pool.query(
    "SELECT stopping,last_seen_at>now()-interval '30 seconds' AS fresh FROM editorial_worker_heartbeat ORDER BY last_seen_at DESC LIMIT 1",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].stopping, process.argv.includes("--stopped"));
  if (!process.argv.includes("--stopped")) assert.equal(rows[0].fresh, true);
  console.log(
    process.argv.includes("--stopped")
      ? "PASS: worker recorded graceful shutdown."
      : "PASS: worker has a fresh healthy database heartbeat.",
  );
} catch {
  console.error("Worker runtime check failed; connection details suppressed.");
  process.exitCode = 1;
} finally {
  await pool.end();
}
