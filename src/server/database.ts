import "server-only";
import { Pool } from "pg";

const globalDb = globalThis as typeof globalThis & { foundationPool?: Pool };

export function getPool() {
  if (!globalDb.foundationPool) {
    const password = process.env.POSTGRES_PASSWORD;
    globalDb.foundationPool = new Pool({
      host: process.env.DB_HOST ?? "db",
      port: 5432,
      database: process.env.POSTGRES_DB,
      user: process.env.POSTGRES_USER,
      password,
      max: 3,
      connectionTimeoutMillis: 1500,
      idleTimeoutMillis: 10000,
      query_timeout: 1500,
      statement_timeout: 1500,
      application_name: "football-context-foundation",
    });
    // An idle socket failure must not crash the process or log connection details.
    globalDb.foundationPool.on("error", () =>
      console.warn("Database idle connection unavailable"),
    );
  }
  return globalDb.foundationPool;
}

export async function checkDatabase(): Promise<void> {
  if (!process.env.POSTGRES_PASSWORD)
    throw new Error("Database configuration unavailable");
  await getPool().query("SELECT 1");
}
