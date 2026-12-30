import { z } from "zod";

export const webpWidths = [320, 480, 768, 1024, 1280, 1600] as const;
export const avifWidths = [480, 768, 1280] as const;
const widths = { webp: webpWidths, avif: avifWidths };
export const renditionSchema = z.object({
  format: z.enum(["webp", "avif"]),
  width: z.number().int().positive().max(1600),
  height: z.number().int().positive().max(2560),
  bytes: z.number().int().positive().max(4_000_000),
  digest: z.string().regex(/^[\da-f]{64}$/),
}).strict().refine((entry) => widths[entry.format].some((width) => width === entry.width));
export type Rendition = z.infer<typeof renditionSchema>;
export const renditionList = z.array(renditionSchema).max(9);
export function renditionName(entry: Pick<Rendition, "width" | "format">) {
  return "v1-" + entry.width + "." + entry.format;
}
export function renditionPath(id: string, entry: Pick<Rendition, "width" | "format">) {
  return "/media/" + id + "/" + renditionName(entry);
}
export function responsiveSources(id: string, variants: Rendition[] = []) {
  const srcset = (format: Rendition["format"]) => variants
    .filter((variant) => variant.format === format)
    .sort((a, b) => a.width - b.width)
    .map((variant) => renditionPath(id, variant) + " " + variant.width + "w")
    .join(", ") || undefined;
  return { webp: srcset("webp"), avif: srcset("avif") };
}
