import { z } from "zod";

export const institutions = [
  "about",
  "contact",
  "privacy-policy",
  "terms-of-use",
  "editorial-policy",
  "corrections-policy",
] as const;
export const destinations = [
  "latest",
  "leagues",
  "competitions",
  "teams",
  "transfers",
  "match-analysis",
  "knowledge",
  "injuries",
  "series",
  "search",
  "football-explained",
] as const;
export const sections = [
  "featured",
  "latest",
  "football-explained",
  "match-analysis",
  "transfer-news",
  "injury-updates",
  "squad-analysis",
  "teams",
  "competitions",
] as const;
export const titleCase = (slug: string) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
const label = z.string().trim().min(1).max(80);
const unique = (rows: { key: string }[]) =>
  new Set(rows.map((row) => row.key)).size === rows.length;
export const settingsSchema = z
  .object({
    name: label,
    tagline: z.string().trim().max(180),
    accent: z.enum(["blue", "indigo", "green"]),
    description: z.string().trim().max(300),
    footer: z.string().trim().max(500),
    links: z
      .array(
        z
          .object({
            key: z.enum(destinations),
            label,
            enabled: z.boolean(),
            footer: z.boolean(),
          })
          .strict(),
      )
      .length(destinations.length)
      .refine(unique),
    sections: z
      .array(
        z
          .object({
            key: z.enum(sections),
            label,
            enabled: z.boolean(),
            description: z.string().trim().max(200),
            limit: z.number().int().min(1).max(9),
            layout: z.enum(["grid", "list", "split"]),
            manual: z.boolean(),
            slugs: z
              .string()
              .max(900)
              .regex(/^[a-z0-9, -]*$/),
          })
          .strict(),
      )
      .length(sections.length)
      .refine(unique),
    pages: z
      .array(
        z
          .object({
            key: z.enum(institutions),
            label,
            description: z.string().trim().max(300),
            body: z.string().trim().max(12000),
            enabled: z.boolean(),
          })
          .strict()
          .refine((page) => !page.enabled || page.body.length >= 20),
      )
      .length(institutions.length)
      .refine(unique),
  })
  .strict();
export type Settings = z.infer<typeof settingsSchema>;
export function defaults(name: string): Settings {
  return {
    name,
    accent: "blue",
    tagline: "",
    footer: "",
    description: "Independent football news, analysis and guides.",
    links: destinations.map((key, i) => ({
      key,
      label: key === "knowledge" ? "Knowledge Centre" : titleCase(key),
      enabled: i < 7 || key === "search",
      footer: false,
    })),
    sections: sections.map((key) => ({
      key,
      label: key === "featured" ? "Top stories" : titleCase(key),
      enabled: true,
      description: "",
      limit: key === "featured" ? 3 : 6,
      layout: key === "featured" ? "split" : "grid",
      manual: false,
      slugs: "",
    })),
    pages: institutions.map((key) => ({
      key,
      label: titleCase(key),
      description: "",
      body: "",
      enabled: false,
    })),
  };
}
