# Phase 07.5 — Knowledge Centre and evergreen learning

## Scope and baseline

Phase 07.5 replaces the generic mixed learning feed with a shared library for educational categories, published subject collections and editorial reading sequences. It retains the Phase 07.2 reader shell, Phase 07.3 article layouts, Phase 07.4 directories and Match Analysis, and the canonical `/articles/[slug]` route. All six concept PNGs were opened before implementation.

The populated baseline showed a mixed article feed at `/knowledge`, a generic category grid, one blended article feed at `/series`, and an ordered story grid at `/series/[slug]`. The topic directory and new topic detail URLs returned 404. The earlier topic archive was `/football-explained/[slug]`. Baseline captures are in [before](../test-results/phase-07-5/before). The starting engineering baseline was 32 unit cases, 81 integration cases, four main browser cases and 16 isolated HTTPS scenarios with one owner MFA setup timeout recovered by a focused retry.

## Canonical route map

| Destination | Populated review URL |
| --- | --- |
| Knowledge landing | [Knowledge Centre](http://127.0.0.1:3001/knowledge) |
| Four education archives | [Football Explained](http://127.0.0.1:3001/football-explained), [Competition Guides](http://127.0.0.1:3001/category/competition-guides), [Football Tactics](http://127.0.0.1:3001/category/football-tactics), [Football History & Records](http://127.0.0.1:3001/category/football-history-records) |
| Topic directory and detail | [Topics](http://127.0.0.1:3001/topics), [Football Rules](http://127.0.0.1:3001/topics/football-rules) |
| Series directory and detail | [Series](http://127.0.0.1:3001/series), [Reading the pitch](http://127.0.0.1:3001/series/reading-the-pitch), [Page two](http://127.0.0.1:3001/series/reading-the-pitch?page=2) |
| Canonical reader | Follow **Start reading** or any story headline to `/articles/[slug]`. |

`/category/football-explained` and the old `/football-explained/[topic-slug]` return 308 to the canonical learning destination with applicable query state. The seeded education category identity is bound to the existing deterministic UUID. Renaming that identity or editing its slug leaves the route and article variant stable. A historical topic or series slug can redirect when an eligible active edition supplies the old slug and the current collection remains eligible. The live slug wins; there is no taxonomy slug reservation history for names used only on private editions.

## Publishing and eligibility

- Educational categories select editions by the single snapshotted primary category identity. The four active category destinations retain honest empty pages. Archived categories leave the learning menu and their learning route returns 404. The archive intro reads the actual description and the page title reads the current category name.
- Topic and series directories show active taxonomy identities with at least one eligible currently published member. The former **Intended future discovery visibility** preference is not an independent publication action. Hidden, archived and empty collections do not show titles via a public detail page or sitemap. Current name, description, introduction, SEO fields, display order and slug are live metadata managed by authorized taxonomy curators. Membership comes exclusively from active publication snapshots with editorial status, archive/delete and time gates. The topic archive preserves cross-category articles, including legitimate noneducational publications.
- Landing shows up to three guides. If the existing enabled Football Explained home section has explicit manual picks, only eligible educational picks in stored order are surfaced as Featured guides. Otherwise the module is Latest guides. The landing also links four education archives, six eligible topics and three series. No independent feature flags, custom subtitle field, courses or tracking were added.
- Category and topic detail use title/excerpt search, stable paging (nine articles), newest publication or actual modification order and eligible scoped choices. Topic directory and series catalogue match public name, slug or description with escaped literal search. Unicode input is normalized and bounded at 100 characters; invalid pages normalize to page one. Filter keys are `q`, `topic` for category, `category` for topic, optional `sort=updated` and `page`. Controls and pagination work without JavaScript, and applying a form returns to page one. Topic-related subjects and series come from real publication intersections.
- All series order by stored published position, then publication time and edition ID. Visible numbers are contiguous across six-article pages. Start reading finds the first eligible article globally. Article context uses the same order and lookup to find previous/next. A one-article series has a valid reading order and no previous/next links. Withdrawing or republishing an edition is reflected on the next server render. The approved model has one series membership per published edition.
- Existing protected images are used for articles. The chosen collection image is shown only when ready and already covered by an eligible member article's published media snapshot. A series can fall back to its first eligible article's photo. Other hero fallbacks use the shared decorative pitch, and directory tiles can be text-only. No new public media grant is created. Learning archive metadata, breadcrumbs and sitemap use canonical eligible paths and keep local noindex.

## CMS walkthrough

1. In the studio, use **Categories**, **Knowledge Topics** and **Article Series** to manage their actual names, slugs, descriptions and display order. Series also supports **Introduction**. The **Featured image** selector can reuse public member media. The selector alone does not publish a private image.
2. Edit an article in **Articles**. Choose the primary **Category**, assign the relevant knowledge topics and, if appropriate, select its series and chapter position. Competition/team placement is separate and optional. Save the exact revision.
3. Use the existing review and publishing controls to approve/publish the saved edition. Check the public category, topic, series and any eligible football placement. Editing a working assignment or position leaves the online collection untouched until publication. Withdrawing a member removes its article and closes public position gaps. The last withdrawal removes an otherwise empty topic or series from discovery.

## Changed paths

- Public rendering and SEO: `src/app/(public)/learning-{pages,ui}.tsx`, `learning.css`, `discovery-ui.tsx`, `stories.tsx`, matched pages under `knowledge`, `football-explained`, `category`, `topics`, `series`, `articles` and `sitemap.xml`.
- Published projections and helpers: `src/server/editorial/{knowledge,reading,seeds}.ts`, `src/lib/editorial/knowledge.ts`. No schema, migration or runtime dependency changes.
- MFA synchronization: `src/components/identity/auth-screen.tsx`, `src/app/admin/studio.css`, `tests/e2e/workspace.spec.ts`.
- Verification: `tests/unit/knowledge.test.ts`, `tests/integration/football.test.ts`, `scripts/demo/review-knowledge.mjs`.
- Documentation: this report, PROGRESS, DECISIONS and the affected project contracts.

## MFA investigation

The Phase 07.4 failure snapshot showed the MFA setup screen still present, with no setup key and no server error. Its test waited on the key before distinguishing a lost submit from a rejected API request. The old SSR form exposed enabled password controls without a hydration gate and defaulted to the browser's GET submission method until its client event handler took control. The fix leaves the SSR fieldset disabled until the existing client auth component hydrates, with POST as the form's explicit fallback. The owner test checks the disabled pre-JavaScript form and its method, then confirms the actual authorized POST response before reading the setup key. No password, key or recovery value is written to new logs or screenshots. Existing CSRF, permission, session, rate and MFA controls retain their existing behavior. The Phase 07.4 run did not record a setup request, so the exact historical root cause remains unconfirmed.

## Manual review

Open the populated URLs above. Try both themes on desktop and a phone. Search a topic, filter an education archive, reset, and use Back. In Reading the pitch, follow Start reading, visit page two, and confirm it still starts at the same article. Follow previous/next from an eligible guide and return to the reading order. Test the main empty states at [localhost:3000/knowledge](http://localhost:3000/knowledge). Real-device, native browser zoom, screen-reader and owner visual acceptance are separate open review gates.



## Visual comparison

| Family | Baseline | Final desktop | Final phone |
| --- | --- | --- | --- |
| Knowledge Centre | [Before](../test-results/phase-07-5/before/demo-knowledge-1440.png) | [Light](../test-results/phase-07-5/after/demo-knowledge-1440-light-full.png) | [Dark](../test-results/phase-07-5/after/demo-knowledge-390-dark.png) |
| Educational category | [Before](../test-results/phase-07-5/before/demo-explained-1440.png) | [Light](../test-results/phase-07-5/after/demo-explained-1440-light-full.png) | [Light](../test-results/phase-07-5/after/demo-explained-390-light.png) |
| Topics directory | [Previous 404](../test-results/phase-07-5/before/demo-topics-1440.png) | [Light](../test-results/phase-07-5/after/demo-topics-1440-light-full.png) | [Dark](../test-results/phase-07-5/after/demo-topics-390-dark.png) |
| Topic detail | [Previous 404](../test-results/phase-07-5/before/demo-topic-1440.png) | [Light](../test-results/phase-07-5/after/demo-topic-1440-light-full.png) | [Dark](../test-results/phase-07-5/after/demo-topic-390-dark.png) |
| Series directory | [Before](../test-results/phase-07-5/before/demo-series-1440.png) | [Light](../test-results/phase-07-5/after/demo-series-1440-light-full.png) | [Dark](../test-results/phase-07-5/after/demo-series-390-dark.png) |
| Series detail | [Before](../test-results/phase-07-5/before/demo-sequence-1440.png) | [Light](../test-results/phase-07-5/after/demo-sequence-1440-light-full.png) | [Dark](../test-results/phase-07-5/after/demo-sequence-390-dark-full.png) |

The Knowledge Centre uses four text tiles because the demo has no approved category cover selections. The real titles and descriptions replace the illustrative copy in the concept. Category and topic archives use a compact blue header and a real results grid in the absence of relevant explicit feature curation. The topic directory retains the concept's dense cards without imposing inaccurate icon meanings. The series directory uses actual first-member media and the series detail uses a compact hero, a genuine Start reading link, and numbered rows with an optional rail. The common masthead and footer keep their approved structure. At phone widths the decorative hero element is omitted, the series rail follows the reading order, and the main action remains visible before the series list.

The first-render review found clipped sort text and a long category topic strip on phones. The correction keeps a compact topic link and the directory link in the phone strip, keeps the complete selector available, shortens the sort labels and raises the article grid by approximately 120 CSS px in the 390px Football Explained capture. The second build was rendered again in the same demo.

Other review links: [Competition Guides](../test-results/phase-07-5/after/demo-guides-1440-light.png), [Football Tactics](../test-results/phase-07-5/after/demo-tactics-1440-light.png), [History & Records](../test-results/phase-07-5/after/demo-history-1440-light.png), and the [main empty library](../test-results/phase-07-5/after/main-knowledge-1440-light.png).



## Environment preservation

The initial and post-build read-only inventories agree on nine categories and ten topics in each environment, no main articles/media and 59 demo workflow records (55 published and four nonpublic), 55 demo media records, 32 football identities, 16 fixtures, 36 memberships and three seasons. The demo still contains three series with six, eight and six eligible members. Both databases have one staff account, eight roles, 52 permissions and 58 public tables. Only the application services were recreated. Their database and media volumes are still attached to their original separate services. These checks establish count and selected identity preservation; they do not establish byte-level equality. [Read-only inventory](../test-results/phase-07-5/preservation.log)

Main and demo returned HTTP 200 for health, the three Knowledge Centre index pages and Pre-match Analysis after the rebuild. Both use image `sha256:bfafe68d5b50c60e41df7c56ead602487993abab52b64ce8e83050f72911f322`. The shared image was also tagged for the separate HTTPS test stack. [Container health](../test-results/phase-07-5/runtime-health.log)

## Reproduction commands

Run the development and demo application services on their existing, separate Compose projects. Build the same application image for both. Use the existing disposable test stack's private DB, storage, worker, HTTPS proxy and test invitations for engineering tests.

```sh
docker compose build app
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools sh -c 'npm run audit:types && npm run typecheck && npm run lint && npm test && npm run db:generate && npm run test:integration'
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -v ./tests:/app/tests:ro browser sh scripts/browser-https.sh --grep-invert 'foundation reflows'
```

The three populated-reader-incompatible empty-state foundation reflow tests run with the other foundation case on the main origin. For the learning matrix, use the browser image in the network namespace of the app container. Replace `<demo-app-container>` with the app for the configured demo project. For main use `football-context-app-1` and `PORT=3000`.

```sh
docker run --rm --shm-size=1g --network container:<demo-app-container> -e PORT=3001 -v ./scripts:/app/scripts:ro -v ./test-results:/app/test-results football-context-identity-tests-browser node scripts/demo/review-knowledge.mjs
```



## Verification results

| Check | Actual result |
| --- | --- |
| Production Docker build and Compose validation | Passed. Next.js 16.5.1 production build completed. Main, demo and isolated Compose definitions passed `config --quiet`. |
| TypeScript and ESLint | TypeScript 5.9.3 checked 241 files with zero language-service diagnostics. Strict typecheck and ESLint with zero allowed warnings passed. A live VS Code Problems panel was outside this run. |
| Unit and full integration | 34 unit tests and 82 isolated integration tests passed. Integration counts were 22 identity, 16 editorial/media, 21 workflow and 23 football, including the new learning scenario. |
| Drizzle and dependency audit | Drizzle found 58 tables and no migration drift. Lockfile dependency audit reported zero known vulnerabilities. |
| Main runtime and browser | Smoke passed. Four foundation browser cases passed in 31.7 seconds. The new main learning matrix passed 28 empty-state width/theme cases. |
| Populated demo learning | 126 viewport/theme cases passed at 320, 390, 768, 1024, 1280, 1440 and 1920 CSS px. The run included all four education archives, light/dark, system preference, no-JavaScript filters, keyboard search/menu, Back/Reset, page-two numbering and canonical Start reading, no external requests, HTTP noindex, axe on desktop and phone samples, and a 320px long-heading stress case. |
| Phase 07.4 discovery interactions | Existing demo interaction script passed against the same rebuilt image, including old paths, filtering, pagination, reflow and keyboard behavior. |

The isolated learning browser fixture used real staff permissions and the CMS/workflow APIs. It published a guide into a topic, series and football placement, checked the canonical reader, verified pending membership edits had no public effect, republished and withdrew the edition. The direct public pages and sitemap no longer surfaced it after withdrawal. The [isolated one-article series](../test-results/phase-07-5/after/isolated-single-series-1440.png) and [320px published Unicode topic](../test-results/phase-07-5/after/isolated-topic-320.png) were opened. The populated demo also has a [page-two reading list](../test-results/phase-07-5/after/demo-sequence-page-2-390-full.png), [article series rail](../test-results/phase-07-5/after/demo-reader-series-390-full.png), [no-results search](../test-results/phase-07-5/after/demo-topics-no-results-390.png), and a [browser-only long-title stress capture](../test-results/phase-07-5/after/demo-long-sequence-320.png).

At 1440×900, the verified learning hero is approximately 186px, the photographed series hero 202px, and the first directory tiles and reading-order rows start at about 312px and 420px from the viewport top. At 390×844, the first Football Explained result starts at 663px after the correction, with the topic detail result at 545px and series order at 382px. Observed Space Grotesk headings used 700 weight and 44px desktop or 32px phone. Maximum same-row guide media height difference was 0.016 CSS px. Local demo response-start values ranged from 30 to 1623ms with a mean of 138ms under concurrent Docker/Chromium checks. These are lab measurements with mixed warm-up and load. No field performance conclusions were drawn.

The [isolated PostgreSQL plans](../test-results/phase-07-5/query-plan.log) for bounded topic membership and series order each returned six rows in 0.347ms and 0.314ms respectively. PostgreSQL used the edition primary key with small workflow/article scans. The tests use realistic editorial transitions at small scale; a production-size archive benchmark and launch indexing review remain open.

First-pass issues were a raw PostgreSQL timestamp assumed to be a JavaScript Date (corrected at the projection boundary) and a series-order test that treated a position submitted through the existing CMS as a raw stored sort key. The test now moves the article to actual working slot one, verifies published order stays fixed before republish, and verifies the new edition changes public order. The complete integration suite passed after correction. [Engineering log](../test-results/phase-07-5/engineering-final.log) · [Demo browser matrix](../test-results/phase-07-5/demo-after.json) · [Main browser matrix](../test-results/phase-07-5/main-after.json) · [Foundation log](../test-results/phase-07-5/main-foundation.log) · [Dependency audit](../test-results/phase-07-5/dependencies.log)


The original demo check also confirmed that four existing nonpublic article routes returned 404, that discovery HTML, search, RSS and sitemap did not contain their slugs, and that both derivatives of the reserved private photo returned 404. [Public-boundary checks](../test-results/phase-07-5/public-boundaries.log)

The first Phase 07.5 HTTPS run's owner workspace failure occurred in its new pre-hydration test. Next.js streamed the SSR form inside a hidden fragment when JavaScript was disabled, so the visible-role lookup could not find the setup button. The test now inspects the actual streamed form, confirms the setup button text and disabled state, confirms the disabled password field and explicit POST method, and still waits for the real successful authorized POST before reading the key. The retry uses the unchanged final application image and fresh disposable accounts. [First HTTPS log](../test-results/phase-07-5/https-regression.log)


### HTTPS rerun history

- Retained-stack run: 15 of 16 passed in 8.1 minutes. The new SSR check used a visibility-based selector for a streamed hidden form. The test correction keeps the same disabled-state and method assertions.
- Retained-stack rerun: stopped after the admin tags test could not find the newly created tag on the first page of the accumulated fixture data. This confirmed the need for a fresh browser project instead of repeatedly adding records to the same first-page-dependent suite. [Retained rerun](../test-results/phase-07-5/https-final.log)
- Fresh-project diagnostic run: 11 of 16 passed in 6.9 minutes, including the corrected owner workspace and MFA case. The database had migrations and login fixtures but lacked the editorial and football definition seeds. Editorial, football and workflow cases failed on missing required selections, and the dependent site/reader cases lacked published data. The repository's `editorial:seed` and `football:seed` commands were subsequently run only inside `football-context-phase075-tests`. That project has separate volumes and a separate disposable invitation bind mount. All runtime volumes were retained. [Fresh-project diagnostic log](../test-results/phase-07-5/https-clean.log)



### Final HTTPS and checkpoint status

The definition-seeded isolated project passed all 16 HTTPS scenarios in 5.3 minutes. The owner workspace case passed in 21.5 seconds and verified both the disabled pre-hydration form and a successful setup POST. The earlier MFA setup-key timeout did not recur in the corrected owner scenario. The report distinguishes the confirmed pre-hydration defect from the unconfirmed cause of the older timeout. Strict typecheck and zero-warning ESLint also passed after the browser-only selector correction. [Final HTTPS run](../test-results/phase-07-5/https-seeded.log) · [Final browser test type/lint check](../test-results/phase-07-5/browser-test-types.log)

Both isolated Compose projects were stopped with their volumes retained. The main and demo applications stayed running on the same final image and each returned HTTP 200 from the health route after the stop. Phase 07.5 is ready for owner review. Owner visual acceptance, real-device, native browser zoom and screen-reader review remain open. Phase 07.6, 07.7, 07.8 and Phase 08 were not started.
