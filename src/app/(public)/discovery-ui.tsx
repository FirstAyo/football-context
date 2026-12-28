import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";
import { initials } from "@/lib/editorial/reading";
import "./discovery.css";

export type EntityTile = {
  kind: "team" | "competition";
  slug: string;
  name: string;
  markId: string | null;
  markCredit: string | null;
  markLicense: string | null;
};
export function entityHref(entity: Pick<EntityTile, "kind" | "slug">) {
  return (
    "/" +
    (entity.kind === "team" ? "teams" : "competitions") +
    "/" +
    entity.slug
  );
}
export function discoveryMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  const url = getSiteConfig(process.env).origin + path;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url },
  };
}
export function Crumbs({
  parent,
  ancestors = [],
  title,
}: {
  parent?: { href: string; label: string };
  ancestors?: { href: string; label: string }[];
  title: string;
}) {
  return (
    <nav className="discover-crumbs" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link href="/">Home</Link>
        </li>
        {[...(parent ? [parent] : []), ...ancestors].map((item) => (
          <li key={item.href}>
            <Link href={item.href}>{item.label}</Link>
          </li>
        ))}
        <li aria-current="page">{title}</li>
      </ol>
    </nav>
  );
}
export function BrowseNav({
  label,
  links,
}: {
  label: string;
  links: { href: string; label: string; current?: boolean }[];
}) {
  return (
    <nav className="discover-tabs" aria-label={label}>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.current ? "page" : undefined}
          prefetch={false}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
export function Pager({
  page,
  more,
  href,
  label = "Results pages",
}: {
  page: number;
  more: boolean;
  href: (page: number) => string;
  label?: string;
}) {
  if (page === 1 && !more) return null;
  return (
    <nav className="discover-pager" aria-label={label}>
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev">
          <ChevronLeft size={16} /> Previous
        </Link>
      )}
      <span aria-current="page">Page {page}</span>
      {more && page < 1000 && (
        <Link href={href(page + 1)} rel="next">
          Next <ChevronRight size={16} />
        </Link>
      )}
    </nav>
  );
}
export function EntityMark({ entity }: { entity: EntityTile }) {
  return (
    <span className="entity-mark" aria-hidden="true">
      {entity.markId ? (
        <Image
          src={"/media/" + entity.markId + "/thumb.webp"}
          alt=""
          width={48}
          height={48}
          unoptimized
        />
      ) : (
        initials(entity.name)
      )}
    </span>
  );
}
export function EntityCard({
  entity,
  context,
}: {
  entity: EntityTile;
  context?: string;
}) {
  const credit =
    entity.markId &&
    entity.markCredit &&
    !/unsplash/i.test(entity.markLicense ?? "")
      ? entity.markCredit
      : null;
  return (
    <article className="entity-card">
      <Link href={entityHref(entity)} aria-label={entity.name} prefetch={false}>
        <EntityMark entity={entity} />
        <div>
          <h3>{entity.name}</h3>
          {context && <p>{context}</p>}
          {credit && <p className="entity-credit">{credit}</p>}
        </div>
        <ChevronRight size={19} aria-hidden="true" />
      </Link>
    </article>
  );
}
export function DiscoveryHeading({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="discover-section-title">
      <h2>{title}</h2>
      {href && (
        <Link href={href} aria-label={linkLabel || "View all " + title}>
          View all <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
export function EmptyDiscovery({
  message,
  href,
  action,
}: {
  message: string;
  href: string;
  action: string;
}) {
  return (
    <div className="discover-empty">
      <p>{message}</p>
      <Link href={href}>
        {action} <ArrowRight size={16} />
      </Link>
    </div>
  );
}
