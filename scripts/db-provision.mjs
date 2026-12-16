import pg from "pg";

export async function provision() {
  if (!["local", "test"].includes(process.env.DEPLOYMENT_ENV ?? "local"))
    throw new Error("Local provisioning only");
  const database = process.env.POSTGRES_DB;
  const migrator = process.env.MIGRATION_USER ?? "identity_migrator";
  const runtime = process.env.POSTGRES_USER;
  if (
    ![database, migrator, runtime].every(
      (v) => v && /^[a-z][a-z0-9_]{2,62}$/.test(v),
    )
  )
    throw new Error("Invalid local database identifiers");
  if (
    !process.env.MIGRATION_PASSWORD ||
    process.env.MIGRATION_PASSWORD.length < 32
  )
    throw new Error("Missing migration secret");
  const pool = new pg.Pool({
    host: process.env.DB_HOST ?? "db",
    database,
    user: "foundation_bootstrap",
    password: process.env.POSTGRES_BOOTSTRAP_PASSWORD,
    connectionTimeoutMillis: 3000,
  });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(740201)");
    const exists = await client.query(
      "SELECT 1 FROM pg_roles WHERE rolname=$1",
      [migrator],
    );
    const command = exists.rowCount
      ? "ALTER ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION"
      : "CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION";
    const statement = await client.query(
      "SELECT format($1,$2::text,$3::text) AS statement",
      [command, migrator, process.env.MIGRATION_PASSWORD],
    );
    await client.query(statement.rows[0].statement);
    await client.query(
      `GRANT CONNECT, CREATE ON DATABASE ${pg.escapeIdentifier(database)} TO ${pg.escapeIdentifier(migrator)}`,
    );
    await client.query(
      `GRANT USAGE, CREATE ON SCHEMA public TO ${pg.escapeIdentifier(migrator)}`,
    );
    await client.query(
      `GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(database)} TO ${pg.escapeIdentifier(runtime)}`,
    );
    if (process.env.WORKER_DB_USER) {
      const worker = process.env.WORKER_DB_USER;
      if (
        !/^[a-z][a-z0-9_]{2,62}$/.test(worker) ||
        [runtime, migrator, "foundation_bootstrap"].includes(worker) ||
        !process.env.WORKER_DB_PASSWORD ||
        process.env.WORKER_DB_PASSWORD.length < 32
      )
        throw new Error("Invalid worker identity");
      const present = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [worker],
      );
      const statement = await client.query(
        "SELECT format($1,$2::text,$3::text) AS statement",
        [
          present.rowCount
            ? "ALTER ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION"
            : "CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION",
          worker,
          process.env.WORKER_DB_PASSWORD,
        ],
      );
      await client.query(statement.rows[0].statement);
      await client.query(
        `GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(database)} TO ${pg.escapeIdentifier(worker)}`,
      );
    }
    await client.query("COMMIT");
    console.log(
      "Local migration role provisioned; existing data and volume preserved.",
    );
  } catch {
    await client.query("ROLLBACK");
    throw new Error("Local role provisioning failed");
  } finally {
    client.release();
    await pool.end();
  }
}
if (import.meta.url === `file://${process.argv[1]}`)
  provision().catch(() => {
    console.error("Local role provisioning failed; no credentials printed.");
    process.exitCode = 1;
  });
