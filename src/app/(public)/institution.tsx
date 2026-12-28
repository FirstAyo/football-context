import { notFound } from "next/navigation";
import { loadSettings } from "@/server/publication-settings";
import { Reader } from "./stories";
async function page(key: string) {
  const { config } = await loadSettings();
  const item = config.pages.find((p) => p.enabled && p.key === key);
  if (!item) notFound();
  return item;
}
export async function institutionalMetadata(key: string) {
  const item = await page(key);
  return {
    title: item.label,
    description: item.description,
    alternates: { canonical: "/" + key },
  };
}
export async function Institution({ name }: { name: string }) {
  const item = await page(name);
  return (
    <Reader>
      <article className="story">
        <h1>{item.label}</h1>
        {item.body.split(/\n\s*\n/).map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </article>
    </Reader>
  );
}
