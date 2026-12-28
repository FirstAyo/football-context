# Phase 07.1 · Persistent local demo

## What is running

On 20 December 2026 the main installation at [localhost:3000](http://localhost:3000) showed the empty-content branch in src/app/(public)/page.tsx. The first-edition message is a fallback. The same component renders populated sections when eligible results exist. [Open the fictional edition](http://127.0.0.1:3001) to evaluate that design. It carries the Demo indicator in the configured name. The demo is an isolated installation of the app, with ordinary editorial administration. No Phase 07.2 redesign, Phase 08, external partner traffic, advertising, deployment, commit or push.

## Architecture and protection

The launcher uses the default local Docker context and a dedicated random Compose project. compose.demo.yaml extends compose.yaml. Database, Garage objects, network, email capture, publishing worker, environment and authentication secrets are separate. Only the loopback app and Mailpit ports are published. The browser must use 127.0.0.1 for the demo and localhost for the normal site. Cookies are scoped by host, not port. The existing local HTTP limitations and noindex policy still apply.

Secrets are generated into ignored .env.demo and the publisher's MFA enrollment is local to the ignored .test-fixtures/local-demo directory. Protect both. Never publish them or expose Mailpit remotely. The setup account enrolls with Better Auth, verifies email and TOTP, then signs out after seeding. Maintenance runs with separate migration credentials inside the demo tools container. Normal staff access uses the standard app identity and MFA. The seed guard checks for a local container, project, loopback origins, expected role, database, dedicated database marker, private storage and mail destinations. An advisory lock excludes simultaneous seeding. There is no database truncation or volume removal command.

## PowerShell operations

Use the repository root, Docker Desktop and Node 22.23+ on Windows. No setup is needed for the running edition. For a new installation only, optionally set $env:DEMO_PORT before the first start. The default is 3001. Mailpit requires port 8026.

```powershell
node scripts/demo.mjs start
& ./scripts/demo/photos.ps1
node scripts/demo.mjs seed
node scripts/demo.mjs check
node scripts/demo.mjs status
```

- Stop with `node scripts/demo.mjs stop` and resume with `node scripts/demo.mjs start`. Restart both data services and the app with `node scripts/demo.mjs restart`. Use `node scripts/demo.mjs build` after source changes to refresh images and migrations.
- `node scripts/demo.mjs refresh` reruns the same additive seed. It reuses existing records by slug, season key, scheduling relationships and image hash. It does not force changes over edited articles or republish withdrawn stories. Changing fixture identifiers or slugs manually can defeat matching. Use a fresh project for an exact baseline after manual changes.
- `node scripts/demo.mjs reset --confirm-demo` stops only the selected demo and rotates its environment file to .env.demo.<old-project>. Follow with start and seed. This resets the entire demo, including demo staff and settings. Old data and volumes remain recoverable and continue taking disk space. The normal .env and normal project are never selected. Reset without confirmation was rejected. A full confirmed reset was intentionally not performed on the populated installation.
- `node scripts/demo.mjs invite` creates an owner invitation for a generated demo-only email. Open [demo mail](http://127.0.0.1:8026), select the latest invitation and use the displayed recipient address. Choose a personal password, complete email verification from that inbox and enroll an authenticator. Keep recovery codes private. Sign in at [demo administration](http://127.0.0.1:3001/admin). Use [publication settings](http://127.0.0.1:3001/admin/site) for curation. The [normal administration](http://localhost:3000/admin) remains independent. Do not reuse credentials.
- For captures, if the browser image is absent, build it with `docker build -f Dockerfile.test -t football-context-identity-tests-browser .`. Run `node scripts/demo.mjs screens`. The temporary browser shares only the app container network namespace, forwarding its loopback port to the app while preserving the configured HTTP authority.

## Records verified after restart

| Published category | Stories |
| --- | ---: |
| Football News | 8 |
| Transfer News | 6 |
| Match Analysis | 8 |
| Injury Updates | 4 |
| Squad Analysis | 4 |
| Football Explained | 8 |
| Competition Guides | 6 |
| Football Tactics | 6 |
| Football History & Records | 5 |
| Total | 55 |

There are 59 article records including one draft, one submitted for review, one scheduled and one unpublished. The scheduled rehearsal uses a real worker job 90 days after seed time. The baseline changes when it becomes due. There are 8 competitions, 24 clubs, 3 seasons, 36 historical/current memberships, 16 fixtures, 5 fictional authors, 3 series, 10 topics, 10 primary selections, 6 featured placements and 55 distinct media records. Publication dates span nine UTC days, using a guarded demo-only server date argument. This is illustrative history, independent of the actual creation and audit times. Existing records use the normal approved publication snapshots. No public route reads a separate fixture feed.

## Review paths

- [Home](http://127.0.0.1:3001) and [latest](http://127.0.0.1:3001/latest). Compare the manually prioritized lead with date ordering.
- [Offside explainer](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time) includes heading levels, lists, a table, a quotation, inline photography and an internal link. Compare it with a short news brief. Most demo stories are deliberately short, with the richest document structures concentrated in this explainer.
- [Coastal League](http://127.0.0.1:3001/competitions/coastal-league), [Harbour Athletic](http://127.0.0.1:3001/teams/harbour-athletic) and [Match Analysis](http://127.0.0.1:3001/match-analysis) lead to the same Harbour Athletic v Westmere article. Compare its canonical link across routes. Test the Format and About sections on [Estuary Cup](http://127.0.0.1:3001/competitions/estuary-cup).
- [Knowledge](http://127.0.0.1:3001/knowledge), [series](http://127.0.0.1:3001/series/reading-the-pitch), [author](http://127.0.0.1:3001/authors/iris-north), [search](http://127.0.0.1:3001/search?q=Harbour). Test both colour modes and use the menu with keyboard only.

## Photos and rights

The [asset manifest](../scripts/demo/photos.json) lists the source page, image URL, photographer handle and alternative text for each photo. Only results linking the standard [Unsplash License](https://unsplash.com/license) were selected, excluding paid Plus images. The licence allows free use and modification. Attribution is retained in the media library and shown as a credit. Images illustrate football situations and do not depict the fictional reports or imply endorsement. An editorial rights review is still needed before any real-world reuse. No club logo library or real reports were imported.

The downloader caches JPEGs in .test-fixtures/local-demo. Storage is via the existing upload and WebP processing service. 52 stories have featured images, three omit them, one additional image appears inline, and two are reserved outside publication. The browser loads local derivatives. Source URLs can change. For an unavailable image, supply an authorized JPEG using the basename from its manifest URL plus .jpg, and update the manifest credit, source and alt text before seeding. The current importer labels assets as Unsplash, so update its license and rights fields first if using another provider.

## Verification and limitations

TypeScript compilation, ESLint with zero allowed warnings and 27 unit tests passed. Isolated integration checks passed for workflow (21) and football (18), including fresh migrations and reruns. The tests used separate retained integration databases. The earlier full identity and media suites were not repeated for this checkpoint. The initial fixed schedule was beyond the accepted window. Using a relative release date resolved the error. A rerun reused records. Repeated seeding and a stop/start cycle retained the 59 articles and 55 images. Normal tools rejected the demo seeder. The demo article returned 200 on the demo and 404 on the normal app. Normal counts matched the previous baseline of 1 staff, 8 roles, 52 permissions, 12 migrations, 58 tables, 9 categories, 10 topics and zero football hubs, fixtures and memberships. This is a read-only count and HTTP comparison, not a byte-level backup comparison.

The four private URLs returned 404 and their slugs did not appear on the homepage, latest, search, sitemap or RSS. The publication eligibility check rejected a reserved private photo. Public and admin responses retained noindex. All sampled public pages returned 200, including the category, league, competition, team, author and series archives. The test used a real session for CMS writes. A human enrollment with a personal authenticator remains a manual review step.

Additional checks from PowerShell:

```powershell
docker compose --profile tools run --rm --no-deps -v ./scripts:/app/scripts:ro -v ./src:/app/src:ro -v ./tests:/app/tests:ro identity-tools sh -c 'npm run typecheck && npm run lint && npm test'
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --wait db storage mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -e TEST_SUITE=workflow tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -e TEST_SUITE=football tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks stop db storage mailpit
```

## Visual evidence

[All 70 PNGs](../test-results/demo/) are local and ignored by git. File names use page-width-theme. Seven full pages, a homepage viewport and mobile menu where applicable were captured in light and dark at 320, 390, 768 and 1440px. Automated checks found no horizontal document overflow, failed image decodes or unexpected HTTP errors in the matrix. Visual inspection was selective.

[Desktop](../test-results/demo/home-1440-light-viewport.png) · [Full homepage](../test-results/demo/home-1440-light.png) · [Phone](../test-results/demo/home-320-light-viewport.png) · [Menu](../test-results/demo/menu-390-dark.png) · [Article](../test-results/demo/article-390-light.png) · [Competition](../test-results/demo/competition-1440-dark.png) · [Team](../test-results/demo/team-768-light.png) · [Analysis](../test-results/demo/analysis-390-dark.png) · [Knowledge](../test-results/demo/knowledge-768-light.png) · [Search](../test-results/demo/search-320-dark.png)

The 320px homepage reaches 25,198px and the 1440px version reaches 11,899px. The edition heading and section spacing delay the lead. At 1440px the supporting headline appears above the lead headline. On narrow screens date and fixture labels break awkwardly across lines. Credit text sits almost flush against the photos. Inconsistent photo aspect ratios and card heights reduce alignment. The mobile menu occupies only part of the available width. The homepage contains 32 images, making page weight and repeated long scrolls important follow-up concerns. No comprehensive redesign or performance score is claimed.

## Files

- compose.demo.yaml, docker/db/demo.sql, scripts/demo.mjs
- scripts/demo/{photos.json,photos.ps1,populate.ts,screens.mjs,seed.ts,stories.ts}
- src/server/editorial/workflow.ts
- README.md, docs/{PROGRESS,DECISIONS,PHASE_07_1_REPORT}.md

The generated environment, enrollment file, local images, Docker volumes and screenshots are local-only artifacts. Phase 07 remains open. Stop at 07.1.

Final check: node scripts/demo.mjs build passed the Docker production build, migration rerun and service health checks. The initial demo owner invitation was generated with node scripts/demo.mjs invite and delivered to the isolated inbox. Both roots returned HTTP 200 and noindex, nofollow after the rebuild. Only the numeric loopback host returned the weekend edition.
