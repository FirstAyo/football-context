import { notFound } from "next/navigation";
import { loadSettings } from "@/server/publication-settings";
import { Reader } from "./stories";
import type { InstitutionDraft } from "@/lib/website";
import { pageMetadata } from "@/server/search-metadata";
async function page(key: string) {
  const { config } = await loadSettings();
  const item = config.pages.find((p) => p.enabled && p.key === key);
  if (!item) notFound();
  return item;
}
export async function institutionalMetadata(key: string) {
  const item = await page(key);
  return pageMetadata(item.label, item.description || undefined, "/" + key, Boolean(item.body.trim()));
}
export async function Institution({ name }: { name: string }) {
  const item = await page(name);
  return (
    <Reader>
      <InstitutionBody item={item} />
    </Reader>
  );
}
export function InstitutionBody({ item }: { item: InstitutionDraft }) {
  return (
    <article className="story">
      <h1>{item.label}</h1>
      {item.body
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
    </article>
  );
}
