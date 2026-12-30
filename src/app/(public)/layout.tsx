import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";
import { loadSettings } from "@/server/publication-settings";
import { websiteReferences } from "@/server/website-targets";
export async function generateMetadata(): Promise<Metadata> {
  const { config, presentation } = await loadSettings();
  const [favicon] = await websiteReferences("asset", {
    ids: presentation.favicon ? [presentation.favicon] : [],
  });
  return {
    metadataBase: new URL(getSiteConfig(process.env).origin),
    title: { default: config.name, template: "%s | " + (presentation.search?.titleSuffix || config.name) },
    description: config.description,
    ...(favicon?.scope === "square"
      ? { icons: { icon: { url: favicon.href, type: "image/webp" } } }
      : {}),
    robots: { index: false, follow: false },
    alternates: { types: { "application/rss+xml": "/rss.xml" } },
  };
}
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
