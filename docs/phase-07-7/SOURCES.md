# Official technical references
Consult the currently installed Next.js version's documentation and project source before selecting exact APIs. This is a curated implementation reading list, not a claim of search eligibility or rankings. Checked relevant official guidance on 29 December 2026.

## Search engine discoverability
- Canonicalization and canonical signals: https://developers.google.com/search/docs/crawling-indexing/canonicalization
- Specify a canonical URL: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Noindex and crawler access: https://developers.google.com/search/docs/crawling-indexing/block-indexing
- Sitemaps: https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview
- Build and submit sitemap: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Large sitemaps: https://developers.google.com/search/docs/crawling-indexing/sitemaps/large-sitemaps
- Pagination and incremental loading (URL/paging guidance applicable to article archives): https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading
- Title links: https://developers.google.com/search/docs/appearance/title-link
- Image best practices: https://developers.google.com/search/docs/appearance/google-images
- Article structured data: https://developers.google.com/search/docs/appearance/structured-data/article
- Structured data quality policies: https://developers.google.com/search/docs/appearance/structured-data/sd-policies
- Search appearance feature gallery: https://developers.google.com/search/docs/appearance/structured-data/search-gallery

## Framework / performance
- Next.js self-hosting (choose installed version): https://nextjs.org/docs/app/guides/self-hosting
- Core Web Vitals and distinction between lab/field: https://web.dev/articles/vitals
- Use current version-compatible Next.js Image and Metadata API reference, linked from the above self-hosting documentation. The generic image optimizer is not automatically appropriate for revocable protected media. Existing Football Context eligibility gate takes precedence.
- Validate schema properties against Google Search Central and https://schema.org/Article, https://schema.org/NewsArticle, https://schema.org/BreadcrumbList, https://schema.org/Organization and https://schema.org/WebSite as applicable. No need to connect a remote validation or analytics service in local phase.

Important: robots rules are not authorization; canonical and sitemap signals do not force indexing; metadata and JSON-LD must represent actual visible publication data; lab results are not production field data. Use these principles as guardrails and document actual verification.
