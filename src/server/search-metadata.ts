import "server-only";
import type { Metadata } from "next";
import { canonicalPage, searchDirectives } from "@/lib/search-policy";
import { cache } from "react";
import { and, eq, isNull } from "drizzle-orm";
import { editorialDb } from "./editorial/db";
import { mediaAsset } from "./editorial/schema";
import { publishedMediaEligibility } from "./editorial/published";
import { loadSettings } from "./publication-settings";

export const socialAsset = cache(async (id: string, freshSelection = false) => {
  if (!(await publishedMediaEligibility(id))) return undefined;
  const [image] = await editorialDb.select({
    width: mediaAsset.width, height: mediaAsset.height, alt: mediaAsset.alt,
  }).from(mediaAsset).where(and(
    eq(mediaAsset.id, id), eq(mediaAsset.state, "ready"),
    freshSelection ? isNull(mediaAsset.archivedAt) : undefined,
  )).limit(1);
  return image && { ...image, url: canonicalPage("/media/" + id + "/display.webp"), type: "image/webp" };
});

export async function defaultSocialAsset() {
  const id = (await loadSettings()).presentation.search?.socialImage;
  return id ? socialAsset(id, true) : undefined;
}

export function pageMetadata(
  title: string,
  description: string | undefined,
  path: string,
  eligible: boolean,
): Metadata {
  const url = canonicalPage(path);
  const query = new URL(url).searchParams;
  return {
    title,
    description: description ?? null,
    robots: searchDirectives(eligible && [...query.keys()].every((key) => key === "page")),
    alternates: { canonical: url },
    openGraph: { type: "website", title, description, url, locale: "en" },
    twitter: { card: "summary", title, description },
  };
}

export function escapeXml(value: string) {
  return value
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
