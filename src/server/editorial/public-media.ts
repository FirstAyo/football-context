import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { editorialDb } from "./db";
import { mediaAsset } from "./schema";
import { publishedMediaEligibility } from "./published";
import { getImage } from "./storage";

export async function publicImageResponse(
  id: string,
  variant: "display" | "thumb",
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex",
  };
  const missing = () => new Response(null, { status: 404, headers });
  if (!z.uuid().safeParse(id).success) return missing();
  try {
    if (!(await publishedMediaEligibility(id))) return missing();
    const [asset] = await editorialDb
      .select({ id: mediaAsset.id })
      .from(mediaAsset)
      .where(and(eq(mediaAsset.id, id), eq(mediaAsset.state, "ready")))
      .limit(1);
    if (!asset) return missing();
    const bytes = await getImage(id, variant);
    if (
      Buffer.from(bytes.subarray(0, 4)).toString() !== "RIFF" ||
      Buffer.from(bytes.subarray(8, 12)).toString() !== "WEBP"
    )
      return missing();
    return new Response(new Uint8Array(bytes), {
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
