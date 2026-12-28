import Image from "next/image";
import type { ArticleDetail } from "./types";
export function ArticlePreview({
  article,
  prefix,
  mobile = false,
}: {
  article: ArticleDetail;
  prefix: string;
  mobile?: boolean;
}) {
  const snapshot = article.snapshot;
  const featured = article.images.find(
    (image) => image.id === snapshot.featuredImageId,
  );
  return (
    <article
      className="private-article-preview"
      data-view={mobile ? "mobile" : "desktop"}
    >
      <header className="preview-article-header">
        <p className="a-eyebrow">Private editorial preview · Draft</p>
        <h1>{snapshot.title}</h1>
        {snapshot.subtitle && (
          <p className="preview-subtitle">{snapshot.subtitle}</p>
        )}
        {snapshot.excerpt && (
          <p className="preview-excerpt">{snapshot.excerpt}</p>
        )}
        <div className="preview-attribution">
          {snapshot.authors.map((byline) => {
            const profile = article.authors.find(
              (person) => person.id === byline.id,
            );
            return profile ? (
              <span key={byline.id}>
                {profile.name} <small>{byline.contribution}</small>
              </span>
            ) : null;
          })}
          <span>About {article.rendered.readingMinutes} min read</span>
          <span>{article.rendered.wordCount} words</span>
        </div>
        {!snapshot.authors.length && (
          <p className="editorial-inline-note">
            Author attribution has not been added.
          </p>
        )}
      </header>
      {featured && (
        <figure className="preview-featured">
          <Image
            unoptimized
            src={prefix + `/api/editorial/media/${featured.id}/file`}
            width={featured.width}
            height={featured.height}
            alt={snapshot.featuredAlt || featured.alt}
            preload
            fetchPriority="high"
          />
          {(featured.caption || featured.credit) && (
            <figcaption>
              {[featured.caption, featured.credit].filter(Boolean).join(" · ")}
            </figcaption>
          )}
        </figure>
      )}
      {article.rendered.headings.length > 0 && (
        <nav className="preview-toc" aria-label="Article table of contents">
          <h2>In this article</h2>
          <ol>
            {article.rendered.headings.map((heading) => (
              <li key={heading.id}>
                <a href={"#" + heading.id}>{heading.text}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div
        className="article-prose"
        dangerouslySetInnerHTML={{ __html: article.rendered.html }}
      />
      {snapshot.sources.length > 0 && (
        <footer className="preview-sources">
          <h2>Sources & references</h2>
          <ol>
            {snapshot.sources.map((source, index) => (
              <li key={index}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.label}
                </a>
                {source.accessedOn && (
                  <span> · Accessed {source.accessedOn}</span>
                )}
              </li>
            ))}
          </ol>
        </footer>
      )}
      <aside className="preview-private-footer">
        <strong>Private draft. Not published.</strong>
        <p>
          This authenticated preview does not create a public article URL or
          override administrative noindex and private cache controls.
        </p>
        <p>
          Intended canonical: <code>{article.canonicalUrl}</code>
        </p>
      </aside>
    </article>
  );
}
