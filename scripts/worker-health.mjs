import { readFileSync } from "node:fs";
try {
  const { at } = JSON.parse(
    readFileSync("/tmp/publishing-worker-health.json", "utf8"),
  );
  process.exit(
    Number.isFinite(at) &&
      Date.now() - at <
        Math.max(30000, Number(process.env.WORKER_POLL_MS ?? 2000) * 5)
      ? 0
      : 1,
  );
} catch {
  process.exit(1);
}
