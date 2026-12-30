import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { identityConfig } from "../src/lib/identity-config";
import { getPool } from "../src/server/database";
import { editorialDb as db } from "../src/server/editorial/db";
import { mediaAsset, mediaVariants } from "../src/server/editorial/schema";
import { publishedMediaEligibility } from "../src/server/editorial/published";
import { runImageCycle } from "../src/server/editorial/variants";

const config = identityConfig();
if (!["local", "test"].includes(config.deployment))
  throw new Error("Only local and isolated test backfill is supported");
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--apply" && !/^--limit=\d+$/.test(arg) && !/^--after=[\da-f-]+$/i.test(arg)))
  throw new Error("Use --apply, --limit=N or --after=asset-uuid");
const limit = z.coerce.number().int().min(1).max(12).parse(args.find((arg) => arg.startsWith("--limit="))?.slice(8) ?? 6);
const after = z.uuid().optional().parse(args.find((arg) => arg.startsWith("--after="))?.slice(8));
const { gt } = await import("drizzle-orm");
const apply = args.includes("--apply");
try {
  const items = await db.select({
    id: mediaAsset.id, manifest: mediaVariants.state,
  }).from(mediaAsset).leftJoin(mediaVariants, eq(mediaVariants.assetId, mediaAsset.id))
    .where(and(eq(mediaAsset.state, "ready"), isNull(mediaAsset.archivedAt), after ? gt(mediaAsset.id, after) : undefined))
    .orderBy(asc(mediaAsset.id)).limit(limit);
  const counts = { examined: items.length, eligible: 0, skipped: 0, ready: 0, queued: 0, failed: 0 };
  for (const item of items) {
    if (!await publishedMediaEligibility(item.id)) { counts.skipped++; continue; }
    counts.eligible++;
    if (item.manifest === "ready") { counts.ready++; continue; }
    if (item.manifest === "failed") { counts.failed++; continue; }
    if (!apply) { counts.queued++; continue; }
    await db.insert(mediaVariants).values({ assetId: item.id }).onConflictDoNothing();
    const result = await runImageCycle(item.id);
    if (result === "ready") counts.ready++;
    else counts.queued++;
  }
  console.log(JSON.stringify({ ...counts, apply, next: items.at(-1)?.id ?? null }));
} finally {
  await getPool().end();
}
