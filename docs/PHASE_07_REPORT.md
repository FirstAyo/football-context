# Phase 07 implementation record · 20 December 2026

## 1–3. Summary, scope and status

Local preview. Acceptance remains open. The implementation serves current publications from the modular Next application, adds discovery routes and introduces an owner-controlled settings screen. There is no deployment, partner integration, advertising, tracking, reader account or Phase 08 work.

## 4–5. Design and responsive behavior

The reader stylesheet scopes navy, white, slate and accent tokens, responsive grids and a 46rem reading measure. Fontsource serves Inter and Space Grotesk locally. The reader theme defaults to system. A host-only preference cookie is read on the server and updated in the reader, separately from staff preferences. The narrow layout uses a disclosure with Escape handling. The desktop header presents direct links.

## 6. Routes

- /, /latest, /articles/[slug], /category/[slug], /authors/[slug], /search
- /leagues, /competitions, /competitions/[slug], /teams, /teams/[slug]
- /match-analysis, /transfers, /injuries, /knowledge, /football-explained, /football-explained/[slug], /series, /series/[slug]
- /about, /contact, /terms-of-use, /privacy-policy, /editorial-policy and /corrections-policy require explicit activation. Blank policies are never published automatically.
- /rss.xml, /sitemap.xml, /media/[id]/display.webp
- /admin/site and /admin/api/site locally. The administrative origin uses /site and /api/site.

## 7–8. Homepage and navigation

Nine section controls support ordering, visibility, labels, descriptions, item caps, preferred slugs and grid/list/split layouts. Preferred items are ordered within the eligible database result. Automatic candidates fill gaps. Repeated articles are removed in section order. The first edition fallback preserves the original purpose and empty-state affordances. Navigation uses enumerated internal targets and a header/footer assignment. Enabled institutional pages are linked automatically.

## 9. Reading

The article route uses the publication projection, request-local memoization, reserved slug redirects, safe TipTap HTML, heading links, featured WebP, reading estimate, authors, timestamps, correction notes, sources and same-category recommendations. Sharing uses browser capabilities with error feedback.

## 10–12. Football and learning

The directories reuse Phase 06 live hub filtering, domestic league classification, combined featured order and configurable section eligibility. Match discovery joins visible fixtures and recorded season and team data. Query fields cover competition, team, season, UTC day and pre/post type. Knowledge discovery combines learning categories with topic and series associations. Series detail sorts by recorded position.

## 13. Search

The article query uses PostgreSQL simple text search over snapshot title, excerpt, category and topic names. Entity searches use bounded name matching on eligible rows. Query length and page bounds are checked before search, with the existing request budget and no external service.

## 14. Site management

The publication screen uses the existing administrative shell. The initial grant is owners.manage. Staff authorization, origin checks, MFA rules, bounded JSON, strict schema validation and optimistic version checking guard the API. Saving and audit insertion share a database transaction. The preview summarizes settings. Policy copy is plain text.

## 15–16. Visibility and media

Current workflow pointers, eligibility timestamps and archived/deleted checks remain authoritative. Dynamic server reads avoid persistent page cache invalidation. Client history and already downloaded responses are not revocable. Delivery requires the published-media predicate and ready state, allows the display key only and checks WebP markers. Responses are no-store and omit private keys. No source or master download endpoint was added.

## 17–20. SEO, accessibility, performance and security

Article metadata includes canonical, social and escaped Article JSON-LD. Latest archive pagination has its own canonical. Dedicated category aliases redirect. RSS includes the newest 20 eligible stories. The bounded sitemap covers opted-in articles, substantial enabled institutional pages and root/latest when eligible. Deployment-wide noindex remains intentional. Reader controls have labels and visible focus. No Lighthouse or real-user field score is claimed. Administrative session providers remain outside public layouts.

## 21–22. Database and dependencies

Drizzle migration 0011 creates only editorial_site_settings. Initial data is provided by code until a first save. No dependency changes. Both installed Fontsource package manifests specify OFL-1.1. Preserve the bundled licenses on redistribution. No external photography or team marks were downloaded.

## 23. Changed files

All route directories listed above use page.tsx or route.ts under src/app/(public), with the institutional destinations as separate pages. Additional reader files are layout.tsx, actions.tsx, archive.tsx, directory.tsx, institution.tsx, stories.tsx, theme.tsx and reader.css. Other changes are listed below.

- src/app/admin/site/{page,editor}.tsx, src/app/admin/api/site/route.ts, src/app/admin/workspace.css
- src/lib/{admin-navigation,publication}.ts, src/server/publication-settings.ts
- src/server/editorial/{schema,published}.ts, src/server/football/{published,visibility}.ts
- drizzle/0011_publication_settings.sql, drizzle/meta/{0011_snapshot,_journal}.json
- scripts/{smoke.mjs,setup-browser.ts}, tests/unit/publication.test.ts, tests/integration/{identity,workflow}.test.ts, tests/e2e/{workspace,zz-public}.spec.ts
- README.md, docs/{PHASE_07_REPORT,PRD,ARCHITECTURE,DATA_MODEL,DESIGN_SYSTEM,DEPLOYMENT,SEO_QUALITY,PROGRESS,DECISIONS}.md

The working tree already contained Phase 06 and audit edits. Those are excluded from this inventory.

## 24. Verification commands

PowerShell from the repository. The isolated database and credentials must be initialized separately. Never point test commands at development data.

```powershell
docker compose config --quiet
docker compose --env-file .env.test -f compose.test.yaml --profile checks config --quiet
docker compose --profile tools run --rm --no-deps -v ./src:/app/src:ro -v ./drizzle:/app/drizzle identity-tools npm run db:generate -- --name=publication_settings
docker compose --profile tools build app identity-tools
docker compose --profile tools run --rm --no-deps identity-tools sh -c 'npm run audit:types && npm run typecheck && npm run lint && npm test'
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools browser
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --wait db storage mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools npm run db:migrate
docker compose --profile tools run --rm --no-deps identity-tools npm run db:migrate
docker compose build app
docker compose up -d --no-deps --wait app
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
docker image tag football-context-app football-context-identity-tests-app
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --wait app proxy worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps browser sh scripts/browser-https.sh --grep-invert 'foundation reflows'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -v ./tests:/app/tests:ro browser sh scripts/browser-https.sh --grep 'invitation, verification|site owner can'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps browser sh scripts/browser-https.sh --grep 'reader discovery'
docker run --rm --shm-size=1g --network container:football-context-app-1 -v ./test-results:/app/test-results -v ./tests:/app/tests:ro -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'foundation reflows'
docker compose --profile tools run --rm --no-deps -v ./.test-fixtures:/app/.test-fixtures identity-tools node .test-fixtures/phase06-counts.mjs
docker run --rm --network bridge football-context-identity-tools npm audit --audit-level=low
```

Generate the migration only once. The drift check reran npm run db:generate in a disposable container after copying current source and migration metadata. Regenerate invitation fixtures before rerunning enrollment tests.

## 25. Results

- TypeScript 5.9.3 language service verified 211 files, zero diagnostics. Strict compiler, ESLint with zero warning allowance, production webpack build, 27 unit tests and Compose validation passed. npm audit returned zero vulnerabilities. Drizzle reported 58 tables and no schema changes. The build and browser tests preceded final formatting and a wording adjustment to the empty state.
- 76 passing integration results across identity (22), editorial/media (15), workflow (21) and football (18). The runner applies and reruns migrations on fresh isolated databases. Football was repeated after the visibility changes. Workflow was repeated with extra search, preferred selection, RSS and sitemap assertions using the current tests bind mount.
- The populated HTTPS browser run passed 14 of 15 scenarios. The recovery status at identity.spec.ts:220 did not appear in time. Fresh fixture rerun of identity and the owner settings scenario passed 2/2. No timeouts or security rules changed. The owner test also passed again with its dedicated fixture. The final reader matrix passed 1/1 in 41.5 seconds. Empty local foundation checks passed 3/3 in 10.7 seconds. These are separate runs with overlapping coverage.
- Six initial internal-link lint errors and one editor union-narrowing error were corrected. The formatting tool initially failed to match the parenthesized public route group. A separate directory mount resolved this. Prettier 3.6.2 ran in an ephemeral container without changing project dependencies.

## 26. Screenshots and performance

[Reader and administration screenshots](../test-results/reader/) are local, ignored PNG files. There are 56 reader captures named by home, article, competitions, teams, knowledge, analysis or search followed by width and theme, six menu captures at narrow widths and four site settings captures. Reader widths are 320, 390, 768 and 1440 pixels in light and dark. The settings captures use the test owner's default appearance. The reader matrix checked overflow on every page and axe at 320 and 1440. Visual spot checks included the original long mobile header, the replacement dark 320px menu and light 390px filters. No claim of exhaustive visual inspection. Fixtures are synthetic workflow records. Some sections, including filtered analysis, are empty rather than populated reference editions.

Single unthrottled local HTTPS Chromium session, 390 � 844, PerformanceObserver readings after 1.5 seconds per page. These are lab observations with sequential cache warming. The shift column is the sum of observed shifts without recent input, not a field percentile.

| Page | TTFB ms | LCP ms | Shift sum |
| --- | ---: | ---: | ---: |
| Home | 51 | 112 | 0.045 |
| Latest | 17 | 56 | 0 |
| Knowledge | 16 | 40 | 0 |
| Pre-match filter | 24 | 68 | 0 |
| Workflow search | 20 | 60 | 0 |

All five returned 200 with no completed broken images. No INP, field data or Lighthouse run. No WCAG conformance claim.

## 27. Preservation

App health and HTTP smoke passed. Normal counts after the additive migration were 12 migrations, 58 tables, 1 staff, 8 roles, 52 permissions, 9 categories, 10 topics, 9 classifications, 19 section definitions and zero factual hubs, memberships or fixtures. No normal seeds, resets, storage edits or volume deletions. The isolated stack was stopped. The local app, database, worker, storage and Mailpit all reported healthy and the homepage returned HTTP 200. No byte-level storage checksum comparison was performed.

## 28. Manual review

1. Visit http://localhost:3000 and use Tab then Enter to skip navigation. At 320px open Menu and press Escape. Select a theme, refresh and try system mode. Check both 200% and 400% zoom and screen reader announcements.
2. Sign in at http://localhost:3000/admin as owner with MFA. Visit /admin/site, change a label and order, preview and cancel by reloading. Only apply reviewed changes. Verify an unauthorized writer cannot read the page or submit the action.
3. In the isolated stack publish an approved article, check its canonical, byline, images, sources and headings, edit without publishing, then republish. Compare /latest, /search, /rss.xml and /sitemap.xml at each step. Unpublish and check that media referenced nowhere else is unavailable.
4. Filter /match-analysis by UTC date and type. Compare a verified team's section selection with its current approved placement. Check the historical article after rescheduling. Check /knowledge and ordered series with real editorial material.
5. Check every institutional URL before and after enabling reviewed copy. Confirm that no draft, staff cookie, internal note or private asset appears on public responses.

## 29�30. Limitations and acceptance

Partial implementation. Keep indexing disabled and do not launch. Outstanding work includes a richer populated learning and analysis fixture set, complete mobile/desktop visual review, glossary editorial model, full editorial curation preview and picker UI, configurable logo/favicon/social image and external/dropdown/footer groups, an indexing opt-in gate, complete structured data and archive canonical coverage, responsive derivative selection, additional search indexing and ranking, deeper team/competition cross-links, and end-to-end lifecycle coverage across every surface. The current configuration preview is textual, preferred selections use slugs, navigation is flat and mobile uses a disclosure. The sitemap has a single-file bound and does not list every directory. Verify storage checksums, production proxy behavior and real content performance before acceptance. No Phase 08 work is authorized by this report.
