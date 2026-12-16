import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { identityConfig } from "../../lib/identity-config";

export async function checkRateLimit(
  headers: Headers,
  action: string,
  max = 12,
  seconds = 60,
) {
  const ip =
    identityConfig().mode === "host"
      ? (headers.get("x-real-ip") ?? "unknown")
      : "local";
  const key = createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(`${ip}:${action}`)
    .digest("hex");
  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO staff_rate_bucket (key, count, expires_at) VALUES (${key}, 1, now() + ${seconds} * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET count = CASE WHEN staff_rate_bucket.expires_at <= now() THEN 1 ELSE staff_rate_bucket.count + 1 END,
      expires_at = CASE WHEN staff_rate_bucket.expires_at <= now() THEN now() + ${seconds} * interval '1 second' ELSE staff_rate_bucket.expires_at END
    RETURNING count`);
  return result.rows[0].count <= max;
}
