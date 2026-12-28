import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";
import { loadSettings } from "@/server/publication-settings";
export async function generateMetadata(): Promise<Metadata> {
  const { config } = await loadSettings();
  return {
    metadataBase: new URL(getSiteConfig(process.env).origin),
    title: { default: config.name, template: "%s | " + config.name },
    description: config.description,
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
