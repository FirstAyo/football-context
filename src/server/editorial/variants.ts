import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { avifWidths, webpWidths, renditionList, type Rendition } from "@/lib/image-variants";
import { editorialDb as db } from "./db";
import { mediaAsset, mediaVariants } from "./schema";
import { getImage, putVariant } from "./storage";
sharp.cache({ memory: 32, files: 0, items: 20 });
sharp.concurrency(1);

export async function encodeVariants(source: Uint8Array) {
  if (source.byteLength > 12_582_912) throw new Error("Source exceeds image budget");
  const input = sharp(source, { limitInputPixels: 6_553_600, failOn: "warning", pages: 1 });
  const info = await input.metadata();
  if (info.format !== "webp" || !info.width || !info.height || (info.pages ?? 1) !== 1)
    throw new Error("Invalid display source");
  const results: { rendition: Rendition; data: Buffer }[] = [];
  for (const format of ["webp", "avif"] as const) {
    for (const width of format === "webp" ? webpWidths : avifWidths) {
      if (width > info.width) continue;
      const output = input.clone().timeout({ seconds: 8 }).resize({ width, withoutEnlargement: true });
      const { data, info: image } = await (format === "webp"
        ? output.webp({ quality: 77 })
        : output.avif({ quality: 50, effort: 3 })).toBuffer({ resolveWithObject: true });
      if (data.length > 4_000_000 || image.width !== width) throw new Error("Variant exceeds image budget");
      results.push({ data, rendition: {
        width: image.width, height: image.height, format, bytes: data.length,
        digest: createHash("sha256").update(data).digest("hex"),
      } });
    }
  }
  return results;
}

export async function runImageCycle(id?: string) {
  return db.transaction(async (tx) => {
    const [job] = await tx.select().from(mediaVariants)
      .where(and(eq(mediaVariants.state, "queued"),
        sql`(${mediaVariants.attempts}=0 OR ${mediaVariants.updatedAt}<=NOW()-make_interval(secs => 5 * ${mediaVariants.attempts}))`,
        id ? eq(mediaVariants.assetId, id) : undefined))
      .orderBy(asc(mediaVariants.updatedAt), asc(mediaVariants.assetId))
      .limit(1).for("update", { skipLocked: true });
    if (!job) return "idle";
    const claim = await tx.execute<{ locked: boolean }>(sql`SELECT pg_try_advisory_xact_lock(hashtextextended(${job.assetId},77001)) AS locked`);
    if (!claim.rows[0]?.locked) return "idle";
    const [asset] = await tx.select({ id: mediaAsset.id }).from(mediaAsset)
      .where(and(eq(mediaAsset.id, job.assetId), eq(mediaAsset.state, "ready"), isNull(mediaAsset.archivedAt)));
    if (!asset) {
      await tx.update(mediaVariants).set({ state: "failed", updatedAt: new Date() }).where(eq(mediaVariants.assetId, job.assetId));
      return "skipped";
    }
    try {
      const results = await encodeVariants(await getImage(asset.id, "display"));
      for (const { rendition, data } of results) await putVariant(asset.id, rendition, data);
      const items = renditionList.parse(results.map(({ rendition }) => rendition));
      await tx.update(mediaVariants).set({ state: "ready", items, updatedAt: new Date() }).where(eq(mediaVariants.assetId, asset.id));
      return "ready";
    } catch {
      const attempts = job.attempts + 1;
      await tx.update(mediaVariants).set({
        attempts, state: attempts >= 3 ? "failed" : "queued", updatedAt: new Date(),
      }).where(eq(mediaVariants.assetId, asset.id));
      return "retry";
    }
  });
}
