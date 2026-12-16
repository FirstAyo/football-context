import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";

export function generateMetadata(): Metadata {
  const site = getSiteConfig(process.env);
  return {
    metadataBase: new URL(site.origin),
    title: `${site.name} — Foundation`,
    description:
      "An independent home for following, understanding and learning football. Local foundation preview; no articles published yet.",
    robots: { index: false, follow: false },
  };
}

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
