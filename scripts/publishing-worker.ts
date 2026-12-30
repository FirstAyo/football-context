import { randomUUID } from "node:crypto";
import { writeFileSync, unlinkSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import { runPublicationCycle, heartbeat } from "../src/server/editorial/worker";
import { runImageCycle } from "../src/server/editorial/variants";
import { getPool } from "../src/server/database";
import { z } from "zod";
const interval = z.coerce
  .number()
  .int()
  .min(500)
  .max(30000)
  .parse(process.env.WORKER_POLL_MS ?? 2000);
if (process.env.POSTGRES_USER !== process.env.WORKER_DB_USER)
  throw new Error("Dedicated worker database identity required");
const workerId = randomUUID(),
  startedAt = new Date();
let stopping = false;
const abort = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => {
    stopping = true;
    abort.abort();
  });
try {
  while (!stopping) {
    try {
      const result = await runPublicationCycle();
      await heartbeat(workerId, startedAt);
      writeFileSync(
        "/tmp/publishing-worker-health.json",
        JSON.stringify({ at: Date.now(), workerId }),
        { mode: 0o600 },
      );
      if (result.code !== "idle")
        console.log(
          JSON.stringify({ event: "publication-cycle", workerId, ...result }),
        );
      else if (!stopping && !process.argv.includes("--once"))
        await runImageCycle();
    } catch {
      console.error(
        JSON.stringify({
          event: "worker-cycle-failed",
          workerId,
          code: "dependency-unavailable",
        }),
      );
    }
    if (process.argv.includes("--once")) break;
    try {
      await pause(interval, undefined, { signal: abort.signal });
    } catch {
      /* Shutdown interrupts only the next poll. */
    }
  }
} finally {
  try {
    await heartbeat(workerId, startedAt, true);
  } catch {
    /* No raw dependency errors in logs. */
  }
  try {
    unlinkSync("/tmp/publishing-worker-health.json");
  } catch {
    /* Optional health marker. */
  }
  await getPool().end();
}
