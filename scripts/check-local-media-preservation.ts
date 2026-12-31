import { createHash } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { getPool } from "../src/server/database";
import { editorialDb } from "../src/server/editorial/db";
import { mediaAsset, mediaVariants } from "../src/server/editorial/schema";
import { getImage, getVariant } from "../src/server/editorial/storage";
import { renditionList } from "../src/lib/image-variants";

const origin = process.env.PUBLIC_ORIGIN;
if (process.env.DEPLOYMENT_ENV !== "local" ||
    !["http://localhost:3000", "http://127.0.0.1:3001"].includes(origin ?? "")) {
  throw new Error("Read-only check is limited to the two local reader runtimes");
}

async function verify() {
  const rows = await editorialDb.select({
    id: mediaAsset.id, retainedMaster: mediaAsset.retainedMaster,
    variants: mediaVariants.items,
  }).from(mediaAsset)
    .leftJoin(mediaVariants, eq(mediaVariants.assetId, mediaAsset.id))
    .where(eq(mediaAsset.state, "ready"))
    .orderBy(asc(mediaAsset.id))
    .limit(61);
  if (rows.length > 60) throw new Error("Media inventory exceeds this bounded check");
  const inventory = createHash("sha256");
  let totalBytes = 0;
  let objects = 0;
  let masters = 0;
  const digest = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");
  for (const row of rows) {
    const stored = row.retainedMaster ? (["display", "thumb", "master"] as const) : (["display", "thumb"] as const);
    const baseline = stored.map(async (kind) => ({ key: kind, bytes: await getImage(row.id, kind), expected: undefined }));
    const renditions = renditionList.parse(row.variants ?? []).map(async (variant) => ({
      key: variant.format + "-" + variant.width,
      bytes: await getVariant(row.id, variant),
      expected: variant.digest,
    }));
    const entries = await Promise.all([...baseline, ...renditions]);
    for (const { key, bytes, expected } of entries) {
      const checksum = digest(bytes);
      if (expected && checksum !== expected) throw new Error("Stored variant differs from its manifest");
      inventory.update(JSON.stringify([row.id, key, bytes.length, checksum]));
      totalBytes += bytes.length;
      objects++;
      if (key === "master") masters++;
    }
  }
  console.log(JSON.stringify({ origin, assets: rows.length, objects, masters, totalBytes, sha256: inventory.digest("hex") }));
}

try {
  await verify();
} catch {
  console.error("Local media preservation check failed. Storage paths and credentials suppressed.");
  process.exitCode = 1;
} finally {
  await getPool().end();
}
