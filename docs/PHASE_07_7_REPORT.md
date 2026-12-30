# Phase 07.7 — Technical SEO and responsive images

## Scope and baseline

The baseline was commit `e9812b8` on image `sha256:48de76d80866cd9bcd457be9579a551295097b18a7a072ae7379e35edbfce013`. Main and demo were healthy and used different PostgreSQL and media volumes. The demo held 59 articles, 55 live editions, 55 media records and 32 football hub records. Both sites had one staff account, eight roles and 52 permissions. Main had no article, media or football records. The demo live configuration remained at version 1. The baseline captures preserve the reader and all five supplied study references were opened.

Before this checkpoint, a global noindex header and robots disallow-all covered the reader. Route-level metadata had several independent builders, and some archives lacked their own canonical. Images used two fixed private-store WebP derivatives with a separately protected original history. Article SEO fields already belonged to exact revisions and site settings used the Phase 07.6 draft and edition workflows. [Baseline evidence](../test-results/phase-07-7/before)

## Search policy

| Surface | Effective behavior |
| --- | --- |
| Main and demo | Runtime noindex and robots disallow-all. The local sitemap provides an eligible test inventory. Robots does not advertise it locally. |
| Production policy | Requires deployment type `production`, host-mode routing, a matching explicit `PUBLIC_INDEXING_ORIGIN`, and a nonlocal HTTPS host on the default port. Existing proxy trust rules still validate transport. Deployment must confirm actual domain ownership and TLS separately. |
| Article | Unique canonical `/articles/[slug]` from configured origin and the current live immutable edition. The existing revision index eligibility flag is respected. Known previous published slugs use the existing redirect service. |
| Browse and learning | Supported query fields produce normalized canonicals. Clean populated pages may be eligible, including distinct paginated results. Search and filtered variants use noindex in launch mode and stay accessible to readers. |
| Directories and hubs | Populated directories and substantive current hub overview pages qualify. Filters and section combinations retain useful canonical URLs while remaining excluded. |
| Institutions | The six reserved paths retain their existing independent publication workflow. Enabled pages with approved nonempty content can qualify. |
| Missing and private routes | Public articles outside eligibility return unavailable. The administrative host, authentication, previews and privileged endpoints retain noindex and private cache behavior. |
| Media | A ready, approved public reference is required on every origin request. Eligible derivatives may be crawled in launch mode. Originals and private variants remain protected. |

Canonical URLs use the configured public origin and never use request authority. The Metadata API writes head metadata for both browser and crawler requests. Search, articles, archive pages, directory and learning page builders share the canonical and robot policy. Sitemap and RSS serializers escape published text. Sitemaps include substantive or populated clean collection paths and eligible article URLs with meaningful edition timestamps. Larger article inventories use deterministic 1,000-entry partitions with a single index. Collection result limits and representative output are recorded below. RSS retains stable live article identities and first-publication dates.

Article metadata resolves the immutable title override, excerpt, social settings and eligible asset dimensions. Byline profile URLs are derived from the published byline identity that the author archive can resolve. Article schema includes a publisher reference, the visible breadcrumb hierarchy, and the published headline and dates. The builder uses `NewsArticle` for timely news category identities and `Article` for analysis and guides. The homepage includes `WebSite` and `Organization` nodes. The serializer escapes closing script delimiters and Unicode line separators. No dashboard claims indexing or ranking. [Google article schema guidance](https://developers.google.com/search/docs/appearance/structured-data/article) [Google canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

## Studio workflow

- [Main Website search settings](http://localhost:3000/admin/site?module=search) and [demo Website search settings](http://127.0.0.1:3001/admin/site?module=search) show the read-only deployment lock. Owners can edit the publication description, use an optional title suffix and select an already-public media asset for a social fallback. Draft save, preview, exact review, publish and restore share the existing Website workflow. A default image selection creates no new media grant.
- [Local SEO diagnostics](http://localhost:3000/admin/site/diagnostics) is owner-only. The read-only scan uses at most 200 active article editions and a bounded collection inventory. Results paginate 25 at a time. The modeled Latest route distinguishes reachability from an absence of sampled editorial links. Reports of potential orphans and older aliases need verification on the actual routes. The scan makes no outbound requests.
- The article editor retains the existing SEO fields, draft save and auto-save controls. It displays an illustrative snippet, the canonical that will apply to the revision and private social media when available. Existing historical override values stay in the data model. New arbitrary canonical overrides are rejected.
- The Media Library links to Image delivery. It shows source dimensions, retained normalized storage, eligibility, ready variant dimensions and bytes, current approved article references, and permission-gated generation or retry. A library archive preserves media that a current published edition still legitimately uses and prevents new asset selections.

## Protected image delivery

The previous normalized display WebP is the bounded source for variant encoding. Historical uploads without a retained original are not reconstructed. Output strips metadata and preserves aspect ratio and transparency. Widths are WebP 320/480/768/1024/1280/1600 and AVIF 480/768/1280, with no enlargement. Sharp uses WebP quality 77 and AVIF quality 50 with effort 3. Existing display and thumbnail URLs remain the fallback. Image pages, inline figures, cards, learning covers and football covers share the finite rendition metadata where applicable. Site icons and small marks continue to use their existing protected thumbnails.

The optional worker queue uses one asset at a time, bounded decoding and encoding, an asset-specific lease lock, three attempts and a persisted manifest with dimensions, MIME selector, byte count and SHA-256. An interrupted or failed job leaves the baseline derivatives available. Public variant requests resolve the allowlisted manifest after checking the live asset gate and validate the stored digest before returning 200 or 304. HEAD uses the same gate. Range requests receive the complete protected representation. The generic Next optimizer is disabled. Media responses remain private and no-store. Already downloaded browser copies cannot be withdrawn remotely.

Migrations `0013_busy_trauma.sql` and `0014_little_lady_bullseye.sql` add the manifest table and an optional site settings column. Published Website search defaults are stored separately from the compatible legacy presentation JSON. Existing live presentation and edition rows do not change during migration. To roll back, keep the additive schema and storage, use the previous reader image, and block old admin writes and stop the older worker while rolling back operations.

Backfill is a separate local CLI. It scans ready assets in UUID order and checks the existing public eligibility service. Omit `--apply` to inspect a batch. Use the returned `next` as `--after=<uuid>` for the next batch. Batches accept up to 12 candidates and can be repeated without re-encoding completed manifests.

```powershell
docker compose --profile tools run --rm --no-deps identity-tools node --conditions=react-server --import tsx scripts/backfill-variants.ts --limit=12
```

## Performance and review

The same Chromium run script measures desktop and phone profiles on the original populated demo with three fresh browser-context requests and one warm request per core route. It records LCP, CLS, observed long-task blocking time, TTFB, transferred bytes, script and image bytes, currentSrc and responsive overflow. Blocking time is a local lab proxy and does not measure INP. Browsers share the running app and warmed database processes. The workload does not estimate production field performance. [Performance test method](https://web.dev/articles/vitals)

The cache boundary remains request-scoped. Public active data and revocable media are dynamic. Hashed static assets keep the existing immutable framework behavior. The change adds a batched manifest read for eligible article media and indexed manifest joins for projected learning and football covers. No persistent shared page or media cache was introduced.

## Production launch checklist

Before any separately approved launch, verify the domain, dedicated admin origin, trusted TLS reverse proxy, storage limits and backups. Rehearse rollback with current data and disable old writes during rollback. Review published editorial, rights and institutional pages. Inspect HTTP status, canonical head, robots, sitemap, feeds and public derivative responses on the actual domain. Verify crawler properties and submit a sitemap only after explicit launch approval. Review production field metrics once sufficient real traffic exists. Owner visual approval, physical devices, screen readers and native zoom remain manual gates.


## Implementation map

| Area | Main paths |
| --- | --- |
| Canonical and indexability | `src/lib/search-policy.ts`, `src/server/search-metadata.ts`, `src/proxy.ts`, `src/app/robots.txt/route.ts`, public route metadata |
| Machine-readable data | `src/server/search-schema.ts`, `src/server/search-inventory.ts`, `src/app/sitemap.xml`, `src/app/rss.xml` |
| Studio and published settings | Article editor, `src/app/admin/site`, `src/app/admin/media/[id]`, `src/server/search-diagnostics.ts`, existing editorial and Website services |
| Responsive images | `src/lib/image-variants.ts`, `src/server/editorial/variants.ts`, shared reader image and media components, asset route, worker, `scripts/backfill-variants.ts` |
| Validation and evidence | Unit, integration and browser suites, `scripts/check-website-upgrade.mjs`, `scripts/demo/check-search-http.mjs`, performance measurement and summary scripts |

Dependencies and lockfiles are unchanged. The responsive pipeline uses the repository's existing Sharp dependency.

## Browser review

| Design concept | Actual implementation |
| --- | --- |
| SEO overview | Bounded counts and findings, current policy, search filter and links to published articles. The existing Studio shell remains in use. [Isolated overview](../test-results/phase-07-7/after/seo-overview.png) |
| Article SEO | The existing article draft panel shows inherited or overridden text, an illustrative current-draft snippet and protected social preview. Its desktop side rail stacks on a phone. [Desktop](../test-results/phase-07-7/after/article-seo-desktop.png) · [Mobile](../test-results/phase-07-7/after/article-seo-mobile.png) |
| Image derivatives | The Media Library detail view adds real dimensions, access status, byte counts and live reference eligibility. The preview screenshot uses the isolated raster fixture. [Media delivery](../test-results/phase-07-7/after/media-derivatives.png) |
| Indexing settings | The existing exact-draft Website toolbar remains. A visible deployment lock accompanies editable metadata defaults. [Phase 07.6 Website shell](../test-results/phase-07-6/after/branding-1440.png) · [Phase 07.7 search settings](../test-results/phase-07-7/after/indexing-settings.png) |
| Performance report | The measurements are a local QA artifact with profile and sample ranges. [Performance report](PHASE_07_7_PERFORMANCE.md) |

The first browser review found oversized secondary headings in media details and wide, ungrouped diagnostics metrics. The release adds quieter headings, framed metrics, a readable measure for scope text and a wrapping filter row. The full mobile editor screenshot includes its existing writing and publishing controls, so reviewers can see the SEO panel in context.

## Manual review

1. Open the [main site](http://localhost:3000), [populated demo](http://127.0.0.1:3001), [demo Knowledge Centre](http://127.0.0.1:3001/knowledge) and [demo Match Analysis](http://127.0.0.1:3001/match-analysis). Compare theme, grid, header, footer and article composition using both desktop and phone widths.
2. In the demo, inspect [robots](http://127.0.0.1:3001/robots.txt), [sitemap](http://127.0.0.1:3001/sitemap.xml) and [RSS](http://127.0.0.1:3001/rss.xml). View article source to verify the absolute canonical in the initial head. Resize with DevTools and inspect `currentSrc`, intrinsic dimensions and the chosen media response.
3. Use an existing authorized local Studio account to inspect [search settings](http://localhost:3000/admin/site?module=search), [SEO diagnostics](http://localhost:3000/admin/site/diagnostics), [articles](http://localhost:3000/admin/articles) and [Media Library](http://localhost:3000/admin/media). The owner can see the deployment lock and article findings. Article and media controls remain governed by existing scoped permissions.
4. Reproduce mutations in a separate seeded Compose test project. Save an optional title suffix as a Website draft, preview, review and publish the exact version. Restore an older edition as a draft. In an article, test an SEO edit against the current live canonical and verify that publishing the approved revision is the action that exposes it. Clear the last approved media reference and verify that variant GET, HEAD and conditional requests are unavailable. Review fixture hosts are `https://public.identity.test` and `https://admin.identity.test` inside the isolated browser network.

## Verification

| Check | Actual result |
| --- | --- |
| Compose and final Docker build | Main and isolated Compose configuration validated. App and worker production builds passed. The release build lists `/robots.txt` as dynamic. [Build](../test-results/phase-07-7/release-build.log) |
| TypeScript, lint and unit | 266 typed files with zero audit diagnostics, strict compilation passed, ESLint passed with zero warnings, 40 of 40 unit tests passed and Drizzle found no drift. [Release engineering](../test-results/phase-07-7/release-engineering.log) |
| Integration | 84 of 84 passed with the final schema and services, comprising 22 identity, 16 editorial, 23 workflow and 23 football cases. The subsequent robots route and Studio presentation correction were verified in the final browser and HTTP runs. [Integration output](../test-results/phase-07-7/engineering-final.log) |
| Dependency audit | The internal Compose network could not resolve the registry. The same locked dependency image returned zero vulnerabilities for `npm audit --omit=dev --audit-level=moderate` on Docker's bridge network. [Audit](../test-results/phase-07-7/dependency-audit-bridge.log) |
| Separated-origin browser | 17 of 17 passed on the first image in 6.6 minutes. A freshly seeded isolated project repeated all 17 on the corrected image in 5.9 minutes. Both included the existing MFA hydration checks and exact-review workflow. [First run](../test-results/phase-07-7/https-final.log) · [Release run](../test-results/phase-07-7/https-release.log) |
| Search policy over HTTPS | The first launch simulation exposed a prerendered local robots response. After replacing it with a request-time route, both launch and locked-mode simulations passed. Each parsed 24 sitemap URLs and a valid RSS document, and checked an actual canonical, article graph, 404 and search exclusion. The administrative host stayed disallowed. [Initial failure](../test-results/phase-07-7/search-http-launch.log) · [Launch](../test-results/phase-07-7/search-http-launch-retry.log) · [Locked](../test-results/phase-07-7/search-http-local-release.log) |
| Additive upgrade and rollback | Existing site data survived migration and repeat. The old 07.6 reader subsequently returned 200 for live pages and health on the migrated isolated data. Its worker was stopped and the proxy returned 503 on its admin origin. Public-host admin requests remained denied. [Upgrade](../test-results/phase-07-7/upgrade.log) · [Rollback](../test-results/phase-07-7/rollback.log) |
| Isolated backfill | Rehearsed on an already published reference with the worker stopped. The dry run discovered one pending eligible asset and skipped one private asset. Apply generated the eligible set; the repeat found it ready and performed no new generation. [Backfill](../test-results/phase-07-7/backfill-isolated-active.log) |

The reproducible isolated checks use the repository's existing `compose.test.yaml` and `.env.test` with separate project names and fixture mounts. Run `db:provision`, `db:migrate`, `editorial:seed`, `football:seed` and `node --conditions=react-server --import tsx scripts/setup-browser.ts` in that project's tools container. Start app, worker and proxy and run the browser service with `sh scripts/browser-https.sh --grep-invert 'foundation reflows'`. Run the three foundation viewport checks on the empty main installation.

The earlier automatic build for robots.txt prerendered a response when the opt-in was absent at build time. The release HTTP handler reads the established request surface and deployment flag on every request and returns no-store. Production remains opt-in.

## Evidence limits and acceptance gates

- The Studio diagnostics model reaches at most the newest 200 articles. It does not exhaustively crawl category, related, institutional or football hub link paths. It cannot certify true orphan status across the full publication. Rendered canonical, robots and schema checks are independently executed on representative HTTP responses. The Studio does not report exhaustive HTTP and structured-data conflicts.
- The HTTP checks exercise representative published and unavailable pages. They are separate from remote crawler validation. Full physical-device, voice and screen-reader, native zoom and owner visual review remain open.
- The rehearsal tested an active published asset, a skipped private asset and a safe repeat, then used the original eligible demo inventory for the bounded local rollout. The existing media security tests cover hostile uploads, separate-origin access and eligibility withdrawal. This does not constitute an exhaustive 55-asset adverse-media rehearsal in isolation or a storage disaster-recovery drill.
- Existing stored source checksums and selected publication and configuration fingerprints are the preservation evidence. The rollout did not reread and hash every stored original object.
- Browser lab comparisons use the measured core route set. Release traces from each build, strict Lighthouse TBT, interaction timing and per-route end-to-end SQL query counts are outside this evidence set. No field metrics or remote search-engine validation were collected.

To reproduce the populated demo measurement against a running build, set the correct stage and image ID. Run this once per build before running the full browser regression in parallel. The script writes incremental Chromium samples and captures, and the summarizer validates compatible sample counts and profiles.

```powershell
$target = 'reader-demo-70641c72dc75-app-1'
$imageId = docker inspect -f '{{.Image}}' $target
docker run --rm --shm-size=1g --network "container:$target" -e STAGE=after -e PORT=3001 -e "IMAGE_ID=$imageId" -v "${PWD}/test-results:/app/test-results" -v "${PWD}/scripts/demo/measure-release.mjs:/app/measure-release.mjs:ro" football-context-identity-tests-browser node measure-release.mjs
node scripts/demo/summarize-release.mjs
```

## Local rollout and preservation

Main and demo run reader image `sha256:fe9656e5050a9e685f10f8710094f10f93f08d7c300047af4bb09184ce98dba0` and worker image `sha256:6db750d23eab81a851fa00083a2610de1534ca683b3e86bceb1ea035041242f6`. Apps, workers, databases and object stores reported healthy. Both public origins returned health 200, the noindex header and robots disallow-all. The current local sitemaps contain 5 main and 124 demo URLs. RSS returned 0 main and 20 demo items. Main smoke and all four foundation browser cases passed. [Health and image IDs](../test-results/phase-07-7/after/health.log) · [XML inventory](../test-results/phase-07-7/after/xml.log) · [Main smoke](../test-results/phase-07-7/main-smoke.log) · [Main browser](../test-results/phase-07-7/main-browser.log)

The existing volume names and fingerprints matched the baseline. The only reported inventory differences were 60 to 61 public tables and 13 to 15 applied migrations on both. Demo retained 59 articles, 55 published editions, 55 media assets, 32 football hubs and configured Website version 1. Both retained one inspected staff identity, eight roles and 52 permissions. No original dataset was reseeded. The first rollout shell invocation stopped on Docker's routine stderr status notices. The retry checked actual command exit codes and completed both migrations and health gates. [Before](../test-results/phase-07-7/before/inventory.log) · [After](../test-results/phase-07-7/after/inventory.log) · [Rollout](../test-results/phase-07-7/rollout.log)

Main had no assets to backfill. Demo processed five batches, each capped at 12. The dry run found 53 eligible and two skipped out of 55. Apply took 237.6 seconds and reported all 53 ready with zero failed or queued. A read-only repeat confirmed the same results in 20 seconds. The manifest contains 159 AVIF files totaling 9,330,878 bytes and 265 WebP files totaling 24,182,094 bytes. The evergreen guide's 768 × 512 rendition is 19,959 bytes in AVIF and 33,318 bytes in WebP. Sizes describe actual encoded files. Existing normalized fallbacks and origins are preserved. [Batch output](../test-results/phase-07-7/backfill-runtime.log) · [Variant evidence](../test-results/phase-07-7/after/variant-inventory.log)

The same read-only Latest query plan reported 2.697 ms execution before and 0.415 ms after, with identical reported plan buffers. Those are single local observations, so they do not establish a speedup. [Before plan](../test-results/phase-07-7/before/query-plan.log) · [After plan](../test-results/phase-07-7/after/query-plan.log)

## Reader screenshot pairs

- Homepage desktop light [before](../test-results/phase-07-7/before/demo-home-1440-light.png) · [after](../test-results/phase-07-7/after/demo-home-1440-light.png)
- Homepage phone dark [before](../test-results/phase-07-7/before/demo-home-390-dark.png) · [after](../test-results/phase-07-7/after/demo-home-390-dark.png)
- Guide desktop light [before](../test-results/phase-07-7/before/demo-guide-1440-light.png) · [after](../test-results/phase-07-7/after/demo-guide-1440-light.png)
- Knowledge Centre desktop dark [before](../test-results/phase-07-7/before/demo-knowledge-1440-dark.png) · [after](../test-results/phase-07-7/after/demo-knowledge-1440-dark.png)

The opened pairs preserve text hierarchy, navigation, frame dimensions and subject crops. The pitch and stadium pictures show some loss of fine texture at the new sizes and qualities. The media and diagnostic layout fixes were rechecked in screenshots on the release image. Owner visual review remains open.

## Measured performance results

The populated demo has 88 successful observations per image across 11 routes and two viewport profiles. There was no horizontal overflow in the final measurements. The highest final phone cold medians were 876 ms LCP, 0.031 CLS and 176 ms for observed long-task blocking. First-load JS rounds to roughly 146–147 KiB, comparable across builds. The representative 390px editorial cover selected 768px AVIF.

| Demo phone cold median | Before | After |
| --- | --- | --- |
| Homepage image transfer | 2,397 KiB | 224 KiB |
| Homepage LCP | 1,052 ms | 456 ms |
| Editorial image transfer | 646 KiB | 196 KiB |
| Editorial LCP | 1,868 ms | 744 ms |
| Guide image transfer | 283 KiB | 79 KiB |
| Guide LCP | 888 ms | 876 ms |

Timing did not improve uniformly. Desktop pre-match LCP moved from 252 to 432 ms, phone Knowledge from 404 to 528 ms and phone Competitions from 372 to 728 ms. The cold ranges overlap and this small run does not isolate the cause. Competition bytes remained approximately 252 KiB. Desktop pre-match TTFB also varied by sample. These measurements leave route timing follow-up open despite lower image bytes and final local medians below the stated lab targets. Warm measurements still reflect the protected image policy, which requires origin checks on subsequent navigations.

[Full cold and warm table](PHASE_07_7_PERFORMANCE.md) · [Populated baseline](../test-results/phase-07-7/before/demo.json) · [Populated release](../test-results/phase-07-7/after/demo.json) · [Empty main release](../test-results/phase-07-7/after/main.json)

Additional release captures show [pre-match on a light phone](../test-results/phase-07-7/after/demo-pre-390-light.png), [standard editorial in desktop dark mode](../test-results/phase-07-7/after/demo-editorial-1440-dark.png), [competition hub in phone dark mode](../test-results/phase-07-7/after/demo-competitions-hub-390-dark.png) and the [empty main homepage on desktop](../test-results/phase-07-7/after/main-home-1440-light.png).

## Final regression and handoff

The populated demo passed all 294 prior viewport and theme cases. Article coverage contributed 56, football directories and discovery 112, and Knowledge Centre 126. The runners also exercised their existing interaction assertions, including clipboard canonicals, eligible related media, directory filtering, series page two and Start reading. The article smoke now explicitly checks the WebP source because the same picture can contain both formats. The isolated projects were stopped with their volumes retained. Both local reader environments remain running. [Article regression](../test-results/phase-07-7/regression-articles.log) · [Discovery regression](../test-results/phase-07-7/regression-discovery.log) · [Knowledge regression](../test-results/phase-07-7/regression-knowledge.log)

Phase 07.7 is implemented and running for owner review. Acceptance remains partial where the evidence limits above apply, including exhaustive diagnostics coverage, formal lab tooling and human accessibility and visual review. No later phase has started.
