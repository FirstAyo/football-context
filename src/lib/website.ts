import { z } from "zod";
import { destinations, institutions, settingsSchema } from "./publication";

export const websiteModules = [
  "branding",
  "navigation",
  "homepage",
  "knowledge",
  "directories",
  "footer",
  "pages",
  "search",
  "changes",
] as const;
export const websiteLabels = {
  branding: "Branding",
  navigation: "Navigation",
  homepage: "Homepage",
  knowledge: "Knowledge Centre",
  directories: "Directories & presentation",
  footer: "Footer",
  pages: "Institutional pages",
  search: "Search indexing",
  changes: "Changes",
} satisfies Record<(typeof websiteModules)[number], string>;
export type WebsiteModule = (typeof websiteModules)[number];
export const fixedTargets = [
  "/",
  ...destinations.map((key) => "/" + key),
  "/topics",
  "/match-analysis/pre-match",
  "/match-analysis/post-match",
  "/category/competition-guides",
  "/category/football-tactics",
  "/category/football-history-records",
  "/category/squad-analysis",
  "/rss.xml",
  "/sitemap",
  ...institutions.map((key) => "/" + key),
];
const label = z.string().trim().min(1).max(80);
const identifier = z.uuid();
const stableRoute = z
  .string()
  .refine(
    (value) => fixedTargets.includes(value),
    "Choose a supported destination",
  );
export const websiteTarget = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("route"), value: stableRoute }).strict(),
  ...(["article", "topic", "series", "competition", "team"] as const).map(
    (kind) => z.object({ kind: z.literal(kind), value: identifier }).strict(),
  ),
]);
const node = z
  .object({
    id: identifier,
    label,
    enabled: z.boolean(),
    target: websiteTarget.nullable(),
  })
  .strict();
const menu = z
  .array(node.extend({ children: z.array(node).max(12) }))
  .max(24)
  .superRefine((items, ctx) => {
    const ids = items.flatMap((item) => [
      item.id,
      ...item.children.map((child) => child.id),
    ]);
    if (ids.length > 60 || ids.length !== new Set(ids).size)
      ctx.addIssue({
        code: "custom",
        message: "Use at most 60 menu items with unique identifiers",
      });
    if (items.some((item) => item.children.some((child) => !child.target)))
      ctx.addIssue({
        code: "custom",
        message: "Choose a destination for each submenu link",
      });
  });
const unique = (ids: string[]) => new Set(ids).size === ids.length;
const orderedIds = (limit: number) =>
  z.array(identifier).max(limit).refine(unique, "Remove duplicate selections");
const selection = (limit: number) =>
  z
    .object({
      enabled: z.boolean(),
      mode: z.enum(["automatic", "manual"]),
      limit: z.number().int().min(1).max(limit),
      ids: orderedIds(limit),
    })
    .strict();
const categories = [
  "football-explained",
  "competition-guides",
  "football-tactics",
  "football-history-records",
] as const;
export const homeModules = [
  "featured",
  "latest",
  "football-explained",
  "match-analysis",
  "transfer-news",
  "injury-updates",
  "squad-analysis",
  "teams",
  "competitions",
  "learning",
] as const;
const home = z
  .array(
    z
      .object({
        key: z.enum(homeModules),
        label,
        enabled: z.boolean(),
        description: z.string().trim().max(200),
        limit: z.number().int().min(1).max(9),
        layout: z.enum(["inherit", "grid", "list", "split"]),
        mode: z.enum(["inherit", "automatic", "manual", "fallback"]),
        ids: orderedIds(9),
      })
      .strict(),
  )
  .max(homeModules.length)
  .refine(
    (rows) => unique(rows.map((row) => row.key)),
    "Use each homepage section once",
  )
  .refine(
    (rows) =>
      rows.every(
        (row) =>
          (row.key !== "featured" && row.layout !== "split") || row.limit <= 3,
      ),
    "Lead layouts can contain up to three items",
  );

export const socials = {
  youtube: ["youtube.com", "www.youtube.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  bluesky: ["bsky.app"],
};
export const socialLink = z
  .object({
    platform: z.enum(["youtube", "instagram", "bluesky"]),
    url: z.string().max(400),
  })
  .strict()
  .refine((value) => {
    try {
      const url = new URL(value.url);
      return (
        /^https:\/\/[a-z0-9.]+\//.test(value.url) &&
        url.protocol === "https:" &&
        socials[value.platform].includes(url.hostname) &&
        !url.port &&
        !url.username &&
        !url.password &&
        url.pathname !== "/" &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  }, "Use a direct HTTPS profile URL on the selected platform");

const publicationSearch = z.object({
  titleSuffix: z.string().trim().max(80),
  socialImage: identifier.nullable(),
}).strict();
export const websitePresentation = z
  .object({
    schemaVersion: z.literal(1),
    logo: identifier.nullable(),
    favicon: identifier.nullable(),
    search: publicationSearch.optional(),
    menu: menu.nullable(),
    home: home.nullable(),
    knowledge: z
      .object({
        title: label,
        intro: z.string().trim().min(1).max(300),
        categories: z
          .array(
            z
              .object({ key: z.enum(categories), enabled: z.boolean() })
              .strict(),
          )
          .length(4)
          .refine((rows) => unique(rows.map((row) => row.key))),
        featured: selection(6).extend({
          mode: z.enum(["inherit", "automatic", "manual"]),
        }),
        topics: selection(8),
        series: selection(6),
        order: z
          .array(z.enum(["featured", "topics", "series"]))
          .length(3)
          .refine(unique),
      })
      .strict()
      .nullable(),
    highlights: z
      .object({ teams: orderedIds(6), competitions: orderedIds(6) })
      .strict(),
    listings: z.enum(["inherit", "grid", "list"]),
    related: z.enum(["inherit", "list"]),
    footer: z
      .array(
        z
          .object({
            id: identifier,
            label,
            enabled: z.boolean(),
            links: z.array(node.extend({ target: websiteTarget })).max(12),
          })
          .strict(),
      )
      .max(4)
      .refine(
        (groups) =>
          unique(
            groups.flatMap((group) => [
              group.id,
              ...group.links.map((link) => link.id),
            ]),
          ),
        "Use unique footer item identifiers",
      )
      .nullable(),
    social: z
      .array(socialLink)
      .max(3)
      .refine((rows) => unique(rows.map((row) => row.platform))),
  })
  .strict();

export const websiteSchema = settingsSchema
  .omit({ pages: true })
  .extend({ presentation: websitePresentation })
  .strict();
export type Website = z.infer<typeof websiteSchema>;
export type Presentation = Website["presentation"];
export type Target = z.infer<typeof websiteTarget>;
export type HomeModule = NonNullable<Presentation["home"]>[number];
export type SiteLink = z.infer<typeof node>;
export const initialPresentation = (): Presentation => ({
  schemaVersion: 1,
  logo: null,
  favicon: null,
  menu: null,
  home: null,
  knowledge: null,
  highlights: { teams: [], competitions: [] },
  listings: "inherit",
  related: "inherit",
  footer: null,
  social: [],
});
export function storedPresentation(value: unknown, search: unknown): Presentation {
  const presentation = value ? websitePresentation.parse(value) : initialPresentation();
  return search ? { ...presentation, search: publicationSearch.parse(search) } : presentation;
}
export const initialKnowledge = (): NonNullable<Presentation["knowledge"]> => ({
  title: "Knowledge Centre",
  intro: "Understand football through guides, tactics and context.",
  categories: categories.map((key) => ({ key, enabled: true })),
  featured: { enabled: true, mode: "inherit", limit: 3, ids: [] },
  topics: { enabled: true, mode: "automatic", limit: 6, ids: [] },
  series: { enabled: true, mode: "automatic", limit: 3, ids: [] },
  order: ["featured", "topics", "series"],
});
export const institutionSchema = z
  .object({
    key: z.enum(institutions),
    label,
    description: z.string().trim().max(300),
    body: z.string().trim().max(12000),
    enabled: z.boolean(),
  })
  .strict();
export type InstitutionDraft = z.infer<typeof institutionSchema>;

export const websiteCommand = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      revision: z.number().int().nonnegative(),
      draft: websiteSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("publish"),
      revision: z.number().int().positive(),
      live: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("restore"),
      revision: z.number().int().nonnegative(),
      version: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("discard"),
      revision: z.number().int().positive(),
    })
    .strict(),
  z
    .object({
      action: z.literal("save-page"),
      revision: z.number().int().nonnegative(),
      page: institutionSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("publish-page"),
      revision: z.number().int().positive(),
      key: z.enum(institutions),
    })
    .strict(),
]);
export type WebsiteCommand = z.infer<typeof websiteCommand>;
