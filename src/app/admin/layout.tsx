import type { Metadata } from "next";
import { identityConfig } from "@/lib/identity-config";
import "./studio.css";
import "./workspace.css";
import "./editorial.css";
import "./workflow.css";
import "./football.css";
export function generateMetadata(): Metadata {
  const site = identityConfig();
  return {
    metadataBase: new URL(site.adminOrigin),
    title: `${site.name} · Editorial studio`,
    description: "Private staff authentication and editorial workspace.",
    robots: { index: false, follow: false },
  };
}
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
