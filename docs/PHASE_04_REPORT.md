# Phase 04 — Editorial CMS & Media Library

This report records Phase 04 implementation and verification. Earlier reports remain historical evidence. Phase 05, public publishing and external deployment are not authorized by this work.

## 1. Executive summary

The existing modular application now includes private article drafting, structured rich text, version conflict protection, revisions, editorial collections, independent author profiles and a private persistent image library. Existing identity services, mandatory session MFA, dedicated-host boundaries and local `/admin` routing are reused. Public pages still show the foundation empty state.

## 2. Implemented functionality

Article directory with ownership-filtered search/suggestions, filters, sorting, pagination, duplicate, archive, restore and retained trash; bulk commands are transactional. Editor includes organization, sources, SEO/social intent, private desktop/mobile previews, Markdown conversion, tables, callouts, inline/featured imagery and history. Collection and author managers persist real changes. Media has progress, multiple file selection/drop, grid/list, folders, metadata/rights, usage protection and cleanup retry.

## 3. Changed file inventory

- `src/server/editorial/`: schema, database adapter, policy, article/collection/media commands and queries, renderer, seeds, storage adapter, recovery and page adapters.
- `src/lib/editorial/`: validated content contract, shared TipTap extensions and encrypted browser recovery.
- `src/components/editorial/`: article directory/editor/search/selectors, rich editor, recovery hook, author/collection managers, reusable preview and media browser/picker.
- `src/app/admin/`: explicit articles/new/edit/preview, categories, tags, topics, series, authors and media pages; guarded editorial API dispatcher; editorial stylesheet and layout import.
- Existing identity permissions, JSON request budgeting, audit metadata projection, navigation and shell extended; logout clears session recovery across tabs.
- `drizzle/0005_silky_phalanx.sql`, `0006_editorial_policy.sql`, journal/snapshot; migration grants and seed CLI.
- Docker/Compose storage service, `.env.example`, initializer, proxy upload budget, package manifest/lockfile, integration runner/browser fixtures, new unit/integration/browser/storage checks.
- README, architecture/data/design/security/deployment/roadmap/decision/progress documentation and this report. No earlier report or instruction file removed.

## 4. Dependency versions and licensing

Exact pins and npm lockfile are retained. Added TipTap core/react/pm/starter-kit/table/html/markdown **3.35.2** (MIT), Happy DOM **21.0.4** (MIT), AWS S3 SDK **3.1189.0** (Apache-2.0), Sharp **0.35.6** (Apache-2.0), sanitize-html **2.18.2** (MIT), types/sanitize-html **2.16.2** (MIT). The existing Next/React/TypeScript/Drizzle/Better Auth versions remain unchanged. TipTap runs locally without paid extensions, accounts or conversion services. Its [Markdown extension is documented as beta](https://tiptap.dev/docs/editor/markdown/getting-started/installation/); conversion warnings and review are intentional.

Garage **2.6.0**, image digest `sha256:4b5a318fc9fe2fbec5d3af590eeafe05d83492e6411266fa0b9e215c20264013`, is a separate [AGPLv3 service](https://github.com/deuxfleurs-org/garage/blob/main-v2/LICENSE). The upstream binary is unmodified. Keep upstream notices/source availability when distributing images; review distribution obligations before launch. Sharp's bundled native libraries have their own notices, including libvips LGPL terms; preserve package notices. No legal compliance certification is claimed. Formatter **3.10.2** was used in a disposable container, without adding a runtime dependency.

## 5. Editorial schema and migrations

Eleven additive `editorial_*` tables accompany fourteen existing `staff_*` tables: article, revision, source, collection, article_collection, author, article_author, media_asset, media_folder, media_usage and article_slug. UUID editorial identity, UTC times, foreign keys, uniqueness/check constraints, owner/update/category indexes and GIN search index are version controlled. Article category uses a composite category-kind foreign key; collection associations use composite kind foreign keys. Collection kinds are immutable and parent-kind/cycle rules have a database trigger as well as service validation. Slug reservations include historical slugs and cannot be reused by another article.

0005 creates editorial structures. 0006 extends the permission catalog/system grants without overwriting custom roles and adds hierarchy invariants. Existing applied migration files remain unchanged. During isolated verification, 0005 initially created a composite foreign key before its supporting unique index; the unapplied migration was corrected to create that index first. Migration checksum protection remains enabled. Runtime credentials cannot migrate, alter system roles or rewrite retained revisions; maintenance credentials are separate.

## 6. Seed results

Idempotent seeds create exactly the nine specified categories and ten proposed knowledge topics, with original descriptions. Deterministic IDs plus conflict-ignore preserve renamed/edited seed records. No seed author, fabricated credential, article or football entity is created. Integration tests verify repeated seeds preserve an administrator's changed description. Actual normal development counts are **9 categories, 10 topics, 0 articles, 0 authors**, with **7 applied migrations, 30 permission definitions, 1 existing staff and 8 roles**. Staff/setup fingerprints and PostgreSQL cluster identifier `7718207729437364267` are unchanged. Existing owner credentials were never replaced.

## 7. Article editor architecture

Schema-version-1 TipTap JSON is authoritative. The shared extension list powers browser editing and server HTML generation. Zod plus structural/size/depth/node/table constraints reject unknown nodes, executable HTML/embeds and unsafe links. Server rendering uses an explicit sanitize-html allowlist. HTML is generated on reads rather than persisted with deployment-specific private URLs; plain text, heading anchors, word count and reading estimate are recomputed in the save transaction.

Body headings are H2–H6; the screen/article title is H1. Tools include marks, nested lists/shortcuts, quotes/dividers, safe links/internal draft search, captioned tables and cell operations, private inline images with article-specific alternatives/captions/credits, info/note callouts, undo/redo, bounded exact-segment find/replace, distraction mode, Markdown preview/import/paste/export and live TOC. External images are never fetched. Markdown explicitly warns about loss of underlines, merged cells, captions, callouts and image metadata; structured JSON remains the source of truth. Unsupported pasted HTML is reduced to supported formatting with a notice. Unsupported editor formatting blocks saving and retains the dirty-navigation warning; undo/correction is required. Existing saved slugs stay stable when titles change unless explicitly edited.

## 8. Autosave and revisions

Autosave is debounced two seconds. Every save checks current session, fresh grants, resource ownership and expected integer version inside a transaction. Client mutation UUID/hash enables safe replay of the same save after network failure. A conflict preserves local work and offers complete metadata/body comparison, server reload or explicit reviewed resubmission against the observed version. Another concurrent change still rejects that resubmission.

Manual changes/restoration retain revisions; autosave checkpoints are spaced five minutes apart. Meaningful operations checkpoint an otherwise unsnapshotted preceding version. At most 100 snapshots per article are retained, including metadata, bylines, sources and associations. Restore creates a new version, never rewrites history. Media usage records protect retained snapshots; old revision pruning releases only those historical usages.

Optional recovery uses AES-GCM in tab sessionStorage, bound to user, authenticated session and article, expiring at session expiry or twelve hours. Recovery key derives from a separate server secret, is delivered only after authorization and lives in memory; stored records contain ciphertext, opaque scope and expiry. Expiry is authenticated. No session token/auth secret/plain draft is stored in localStorage. Logout clears recovery and notifies open tabs; focus checks reauthorize. Recovery cannot bypass version checks. Browser storage is optional and does not replace a successful server save. Before-unload protection applies to dirty full-page navigation.

## 9. Taxonomy and series

Categories, tags, topics and series have distinct management routes/permissions and shared normalized columns in a typed collection table. This avoids duplicating metadata without conflating product concepts. Category/topic parents must match kind and cannot cycle. Tag merge transfers memberships without duplicates and retains article revisions. Usage and historical references block destructive deletion; archive is the retained alternative. Category reassignment processes at most fifty drafts per command and reports that bound. Series ordering is transactional with distinct per-series positions, complete member validation, drag/drop and up/down buttons; previous/next IDs derive from ordered membership. Visibility settings are future discovery intent only.

## 10. Authors

Independent profiles contain supplied biography, expertise, credentials, public links and optional portrait; multiple ordered bylines carry contribution labels. No login is required for a contributor. Staff association requires staff-role authority, is hidden from other managers and is preserved when those managers edit public profile fields. Article preview projections omit staff emails/auth state. Referenced profiles cannot be deleted.

## 11. Media library

Single/multiple sequential uploads (up to ten per batch), actual XHR progress/processing states, grid/list, search/folder/state/sort/pagination, folders, image previews, dimensions/storage size, alternative text/caption/credit/source/license/rights and reference counts are implemented. Reusable library metadata and article overrides are independent. Duplicate detection reuses identical ready assets for the same uploader. Archived assets remain available to retained content. Delete is permitted only for unused assets; failed cleanup remains visible and retryable.

## 12. Storage choice

Garage was selected as maintained, self-hosted, S3-compatible software with a pinned release/digest and no external account. See [releases](https://garagehq.deuxfleurs.fr/_releases.html), [configuration](https://garagehq.deuxfleurs.fr/documentation/reference-manual/configuration/) and [quick start](https://garagehq.deuxfleurs.fr/documentation/quick-start/). No obsolete MinIO image was introduced. Application code targets a narrow S3 adapter so topology/provider can change independently.

The local single-node configuration has **no redundancy**; upstream explicitly advises against that topology for production. VPS launch needs a reviewed redundant storage/backup design, capacity plan and restore drill. This phase does not claim production operational readiness.

## 13. Media security

Private Docker S3 network, no host ports/public website bucket, RPC/admin bound to storage loopback; independent credentials. Bootstrap reduces the app key to read/write its bucket, without owner/create-bucket privileges. Browser sees stable media UUIDs and authenticated app delivery, never object keys or credentials.

Allow JPEG/PNG/WebP/AVIF signatures only, require real Sharp decoding, reject animation, constrain encoded bytes/decoded pixels/dimensions, bound process concurrency and decoding time, autorotate and re-encode to WebP. Default display max 2560px, thumbnail 512px, 12 MiB upload, 25 MP, 10000px maximum dimension, 1 GiB stored quota. Sensitive metadata is stripped; attribution is explicit text. Optional retained master is a sanitized full-resolution WebP, **not the unsafe raw upload**. It increases quota/backup usage. No SVG/documents, arbitrary remote fetch or path-derived object names.

Reserve actual derivative bytes transactionally before object writes. Incomplete writes/cleanup retain a durable state/quota reservation. Active uploads cannot be deleted; finalization verifies state. Referenced current/revision/author/collection assets cannot be deleted. Denied private delivery, partial-write cleanup and restart persistence are integration-tested. Cleanup retries are administrative actions; no unrequested worker is added.

## 14. Authorization and audit

Thirty explicit grants now extend existing eight roles. New grants cover read-any, archive-own/any, retained deletion, revision read/restore, individual collection/author management and media upload/manage/read-any. Writers work on their own drafts/assets; editors manage editorial content/taxonomy/media; SEO specialists read drafts and change SEO fields, with core content protected. Owner/admin grants follow established owner exclusions. Reserved publish/review permissions do not create publishing functionality. Custom role grants are not silently expanded.

Every HTTP adapter applies host/origin/CSRF/rate/body controls before commands. Services enforce auth/MFA and row-level ownership; transactional mutations re-read session and grants under the existing identity advisory lock. Bulk commands roll back on any denial. Audit stores event, actor and opaque resource UUID only, without draft bodies, URLs containing secrets or image bytes. Existing audit viewer allowlists resource identifiers.

## 15. SEO and previews

Slug uniqueness/history, SEO/social fields, library social image selection, intended indexing preference and editorial length/heading/alt guidance are implemented. Canonical overrides require explanation and a safe article path on configured public origin. Previews are authenticated server-rendered views of current/selected revision with narrow/wide presentation, TOC, sources and bylines. Administrative noindex/no-store/CSP remain unconditional. No public article route, sitemap entry, Article schema or publication state is created.

## 16. Administrative routes

Local prefix `/admin`; dedicated-host prefix is empty. Pages: `/articles`, `/articles/new`, `/articles/[uuid]`, `/articles/[uuid]/preview`, `/categories`, `/tags`, `/topics`, `/series`, `/authors`, `/media`. Existing auth/workspace/team/account routes remain. Editorial API prefix `/api/editorial`: GET lookups, suggestions, articles[/uuid], series/uuid/members, collections/kind, authors, media, media/uuid/file, recovery, storage-health; POST save, article-actions, collection-save/actions, author-save/actions, upload, media-save/actions, folder-actions. OPTIONS rejects cross-origin preflight. All endpoints remain within the existing admin host boundary.

## 17. Docker and environment

New `storage` service and project-scoped `media_storage` volume; isolated stack uses its own test volume. PostgreSQL/Mailpit and existing volumes remain. App runtime receives only S3 application credentials and recovery secret; Garage RPC/admin credentials stay in storage. `scripts/init-editorial-env.mjs` fills missing/blank Phase 04 values and preserves existing credentials; `--test` initializes only the existing isolated environment. Configuration variables and commands are in DEPLOYMENT and `.env.example`. Next proxy body buffer is 16 MiB; upload handler independently rejects over 12 MiB, with bounded JSON limits. Runtime health retains the Phase 01 database response contract; guarded storage-health is separate.

## 18. Commands executed

Commands are issued from the repository in PowerShell and run code inside Docker. Equivalent Docker CLI arguments work in Linux shells. Full reproducible verification sequence is in DEPLOYMENT. Executed commands include tools/app/browser/storage builds; both initializers; Drizzle generate; migrations and reruns; seed/reruns; npm test/typecheck/lint/test:integration; isolated storage restart/hash/least-privilege check; Compose validation. Final outcomes are recorded below and in PROGRESS. Never run `down -v`, prune or destructive reset commands.

Exact principal verification commands executed (repeated diagnostic attempts are explained in section 19):

```powershell
docker compose --profile tools build app identity-tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks build browser
docker tag football-context-app:latest football-context-identity-tests-app:latest
docker tag football-context-identity-tools:latest football-context-identity-tests-tools:latest
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app
docker compose --env-file .env.test -f compose.test.yaml run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml run --rm --no-deps browser
docker compose --env-file .env.test -f compose.test.yaml run --rm --no-deps --volume ./src:/app/src --volume ./tests:/app/tests --volume ./scripts:/app/scripts tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml run --rm --no-deps --volume ./src:/app/src --volume ./tests:/app/tests --volume ./scripts:/app/scripts tools sh -c 'npm run lint && npm run typecheck'
docker run --rm football-context-identity-tools npm test
docker run --rm football-context-identity-tests-tools npm audit --audit-level=low
docker compose --env-file .env.test -f compose.test.yaml run --rm --no-deps --volume ./tests:/app/tests tools node tests/cli/owner.mjs
docker compose --profile tools run --rm --no-deps identity-tools npm run db:generate
docker compose --profile tools run --rm --no-deps identity-tools npm run db:migrate
docker compose --profile tools run --rm --no-deps identity-tools npm run editorial:seed
docker compose --profile local up -d --wait app
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
docker compose --profile tools run --rm --no-deps --volume ./.test-fixtures:/app/.test-fixtures identity-tools node --import tsx scripts/check-editorial-upgrade.ts
docker compose config --quiet
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml config --quiet
```

Local browser command used the app's network namespace (so `localhost` is the real configured local origin), without real-owner sign-in:

```powershell
docker run --rm --shm-size=1g --network container:football-context-app-1 --mount 'type=bind,source=C:/Users/First Ayo/Desktop/Crafted-Template/football-context/test-results,target=/app/test-results' --mount 'type=bind,source=C:/Users/First Ayo/Desktop/Crafted-Template/football-context/tests,target=/app/tests' -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'staff login'
```

Use your checkout's absolute path for those two mounts. `scripts/check-editorial-upgrade.ts --before` captured the private ignored fingerprint before migration. `scripts/editorial-dependencies.mjs` verified installed versions/licenses; formatting used disposable `npm exec --yes --package=prettier@3.10.2 -- prettier --write` over the changed paths. No production configuration was loaded.

## 19. Actual automated results

Final checks pass:

| Check | Actual result |
|---|---|
| Unit | **17 passed, 0 failed** |
| Identity integration | **22 passed, 0 failed** |
| Editorial integration | **15 passed, 0 failed** |
| Combined packaged HTTPS Playwright | **15 passed, 0 failed**, 2.0 minutes |
| Local `/admin` login Playwright | **6 passed, 0 failed**, 12.2 seconds |
| ESLint / strict TypeScript | Both pass on final source/tests |
| Production standalone Docker build | Pass; application and refreshed tools/browser images built |
| Dependency audit | **0 vulnerabilities** |
| Migration/seed reruns / schema generation | Pass; **25 tables, no schema drift**, unchanged migration checksums |
| Owner CLI | Pass; one isolated owner, repeat refused, no submitted credential printed |
| Real Docker HTTP/DB smoke | Pass; public empty state, health, robots/noindex, protected routes |
| Compose | Local, development override and isolated definitions validate |
| Private storage | Restart/hash persistence and application bucket-creation denial pass |
| Development preservation | Staff/setup fingerprints and cluster unchanged; 9 categories/10 topics/0 articles/0 authors |

The editorial browser scenario includes actual server read/reload of its captioned table, keyboard tag/author selection, recovery/conflict/private preview, invalid/valid upload, public-host endpoint denial, themes/reflow, controls remaining inside settings bounds and axe. No automated WCAG/security certification is inferred.

Failures were investigated rather than hidden: unapplied DDL index ordering; new test typing/lint errors; stale local tools npm alias; test selectors; TipTap's default view hiding captions and new `align` attribute failing strict validation; upload failure feedback erased by refresh; pre-hydration upload/theme interactions; settings controls clipping inside the panel despite page-level reflow passing. A database run concurrent with compilation exceeded the preserved 1.5-second query timeout and caused cascading auth assertions; rerunning without the build passed all checks. One overlapping browser setup regenerated fixture invitations mid-suite, invalidating a writer reference; fixtures must be prepared once and held constant for each complete run. No query/auth timeout, assertion or security policy was weakened.

## 20. Regressions

Existing unit/identity and all fourteen prior HTTPS browser cases pass alongside the new editorial scenario. Phase 03 navigation assertion was updated because Articles is now implemented; administrative writer denials remain. Six local login cases, real owner CLI, production build, schema/migration, Docker HTTP and storage checks pass. Public foundation remains empty and noindex. No assertions or security controls were disabled to pass checks.

## 21. Screenshots

Playwright produced all four nonempty screenshots after authenticated fixtures, and checked 320px reflow. Captures contain disposable test content, no credentials/MFA setup. Desktop light and mobile dark were visually inspected after the final run; table persistence, list markers and unclipped settings controls are visible. The other two theme captures are available for user review. Automated accessibility is evidence for tested views only, not WCAG conformance.

- [Desktop light](../test-results/phase04-editor-desktop-light.png)
- [Desktop dark](../test-results/phase04-editor-desktop-dark.png)
- [Mobile light](../test-results/phase04-editor-mobile-light.png)
- [Mobile dark](../test-results/phase04-editor-mobile-dark.png)

## 22. Local URLs

- Public foundation: `http://localhost:3000/`.
- Administrative studio: `http://localhost:3000/admin`.
- Articles: `http://localhost:3000/admin/articles`; create `/admin/articles/new`.
- Categories/tags/topics/series/authors/media use `/admin/{module}`.
- Mail capture: `http://localhost:8025/` when local profile runs.
- DB and storage have **no host URLs**. Isolated HTTPS names are container-network-only and need no Windows hosts-file edits.

Ports/origins are configurable. Existing verified owner credentials remain unchanged; none are included here.

## 23. Manual testing

Start Docker Desktop; follow DEPLOYMENT initializer/build/migrate/seed/up sequence without resetting volumes. Sign in with existing verified staff credentials and MFA. Open Articles, create an original draft, supply title/category/body and wait for saved status. Exercise headings/marks/lists/table/caption/callout/link, Markdown preview/export and undo. Add sources, bylines, tags/topics/series and SEO fields; save and open authenticated desktop/mobile previews. Confirm public `/articles/...` remains unavailable.

Open the same draft in two tabs, save one then edit/save the stale one: compare/review or reload, with no silent overwrite. Use browser offline mode to interrupt saves, refresh, reauthorize/recover the encrypted tab record and save; browser storage may be unavailable, so do not rely on recovery instead of server save. View revision comparisons and restore a snapshot as a new version.

Create/edit/archive taxonomy/profile data; test duplicate names, parent cycles, tag merge and series up/down order. Upload your own licensed images, edit attribution/rights/alt text, select featured/inline imagery, switch grid/list/folder, and try invalid/oversized input. Verify referenced media cannot be deleted. Sign in as writer/SEO/custom role to confirm direct endpoint denials and limits. Check keyboard focus, Escape/dialog return, 320px/zoom, themes and a real screen reader. Avoid creating fabricated production content; test fixtures exist only in the isolated stack.

## 24. Limitations and risks

Single-node local storage is not production redundant; real backup/restore, load testing, screen-reader review and production proxy/VPS verification remain launch gates. No public rendering/indexing/performance score is claimed. Markdown conversion is lossy/beta; find/replace matches text segments rather than spanning distinct marked nodes. Recovery is session/tab-bound and expires; unrelated/new sessions cannot decrypt it. Revision limit is 100; deletion is retained trash, not a legal retention/erasure workflow. Folder limit 200, series 500 chapters, editor lookups 1000 collections/500 authors with bounded search suggestions; future large catalogs need expanded selectors/keyset pagination as usage warrants. Global identity lock favors correctness at initial scale; sustained edit throughput requires measurement. No real-time collaboration or background cleanup worker is included.

## 25. Acceptance status

Phase 04 implementation and required executed automated checks are complete, ready for user review. No known unresolved implementation/test failure remains. Existing development identity data and volumes are preserved; no normal-database demo article/author exists. Docker local app/DB/Mailpit/storage remain healthy. Operational production readiness, full accessibility compliance and unexecuted human/manual tests remain outside this acceptance claim. Phase 05 has not started.

## 26. Recommended next phase

User review of Phase 04, then separately authorized Phase 05 publishing/review/scheduling. Do not start it automatically. Football entities/placement stay Phase 06; public platform Phase 07. GreenBall360 remains untouched.
