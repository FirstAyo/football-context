import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { editorialDb } from "./db";
import { mediaAsset, mediaVariants } from "./schema";
import { publishedMediaEligibility } from "./published";
import { getImage, getVariant } from "./storage";
import { renditionList, renditionName } from "@/lib/image-variants";
import { searchDeployment } from "@/lib/search-policy";
import { createHash } from "node:crypto";

const privateImageHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const deniedImage = (status: number) => new Response(null, {
  status, headers: { ...privateImageHeaders, "X-Robots-Tag": "noindex" },
});
const imageHeaders = () => ({
  ...privateImageHeaders,
  ...(!searchDeployment().enabled && { "X-Robots-Tag": "noindex" }),
});

async function readyForPublic(id: string) {
  if (!z.uuid().safeParse(id).success || !await publishedMediaEligibility(id))
    return false;
  const [asset] = await editorialDb.select({ id: mediaAsset.id }).from(mediaAsset)
    .where(and(eq(mediaAsset.id, id), eq(mediaAsset.state, "ready"))).limit(1);
  return Boolean(asset);
}

export async function publicImageResponse(
  id: string,
  variant: "display" | "thumb",
) {
  try {
    if (!await readyForPublic(id)) return deniedImage(404);
    const bytes = await getImage(id, variant);
    if (
      Buffer.from(bytes.subarray(0, 4)).toString() !== "RIFF" ||
      Buffer.from(bytes.subarray(8, 12)).toString() !== "WEBP"
    )
      return deniedImage(404);
    return new Response(new Uint8Array(bytes), {
      headers: { ...imageHeaders(), "Content-Type": "image/webp", "Content-Length": String(bytes.length) },
    });
  } catch {
    return deniedImage(503);
  }
}

export async function publicVariantResponse(request: Request, id: string, name: string) {
  if (!/^v1-\d{3,4}\.(?:webp|avif)$/.test(name)) return deniedImage(404);
  try {
    if (!await readyForPublic(id)) return deniedImage(404);
    const [manifest] = await editorialDb.select({ items: mediaVariants.items }).from(mediaVariants)
      .where(and(eq(mediaVariants.assetId, id), eq(mediaVariants.state, "ready"))).limit(1);
    const parsed = renditionList.safeParse(manifest?.items);
    const variant = parsed.success && parsed.data.find((item) => renditionName(item) === name);
    if (!variant) return deniedImage(404);
    const bytes = await getVariant(id, variant);
    if (createHash("sha256").update(bytes).digest("hex") !== variant.digest) return deniedImage(503);
    const etag = '"' + variant.digest + '"';
    const headers = { ...imageHeaders(), ETag: etag, "Content-Type": "image/" + variant.format };
    const validators = (request.headers.get("If-None-Match") ?? "").split(",").map((part) => part.trim());
    if (validators.some((validator) => validator === "*" || validator === etag || validator === "W/" + etag))
      return new Response(null, { status: 304, headers });
    return new Response(request.method === "HEAD" ? null : new Uint8Array(bytes), {
      headers: { ...headers, "Content-Length": String(bytes.length) },
    });
  } catch {
    return deniedImage(503);
  }
}
