# Phase 05 — Editorial workflow and publishing

Implementation began 2026-12-13; completed and verified 2026-12-15 (America/Vancouver). This report supersedes historical Phase 05 waiting statements; all earlier reports remain preserved. Phase 06 is not authorized or implemented.

## 1. Executive summary

Phase 05 implements editorial review, direct owner publishing, immutable approved/public editions, assignments, durable PostgreSQL scheduling, a restricted Docker worker, calendar and private notifications. Public presentation remains Phase 07. No external deployment, push, production credential use, data deletion or GreenBall360 access occurred.

## 2. Implemented functionality

Explicit transactional lifecycle; two publication workflows; exact-version confirmations; readiness blockers/recommendations; draft/public isolation; private review preview/comparison/notes/history; assignments/deadlines; month/agenda calendar; schedule/reschedule/cancel/retry; job health/failure screens; own notifications; permission-aware per-item bulk actions; real editorial overview counts and article filtering.

## 3. Files created and modified

New server modules: `src/server/editorial/{workflow-schema,workflow,workflow-hooks,workflow-events,readiness,publication,published,workspace,worker}.ts`. Extended `articles`, `collections`, `media`, `storage`, `render`, `policy`, `db`; identity permissions/staff role validation and overview queries. New client modules: publishing-panel, assignment-editor, bulk-workflow, notification-link, workflow-workspace, workflow-page, review-controls and extracted snapshot-comparison. Extended editor/list/shell/navigation; added admin workflow CSS and review/tasks/calendar/jobs/notification pages plus workflow API. Added worker/environment/health/policy scripts, migrations, tests and Docker worker target/service. Updated README, architecture/data/product/design/security/deployment/roadmap/progress/decisions and this report. Existing documentation/instructions and reports remain.

## 4. Dependencies and rationale

No dependency versions or package/lockfile contents changed in Phase 05. Reuse pinned Node 24.24.0, Next 16.5.1, React 19.3.1, TypeScript 5.9.3, PostgreSQL 18.7, Drizzle ORM 0.45.4/kit 0.31.11, Better Auth 1.7.30, Zod 4.6.7 and existing S3/TipTap/Playwright/axe stack. Native Intl avoids a scheduling library. The Vancouver timezone fixture follows the installed current IANA data and the [official B.C. 2026 announcement](https://news.gov.bc.ca/releases/2026AG0013-000209); recurring DST gap/fold cases use Los Angeles and Lord Howe. Disposable pinned Prettier 3.10.2 formats code in Docker. No Vercel, Supabase, Redis or cron-provider dependency.

## 5. Database changes and migrations

Additive `0007_massive_frog_thor.sql` (generated schema/snapshot) and `0008_workflow_policy.sql` (permissions, draft backfill, immutable approval trigger). Nine migrations total and 36 tables; 42 permission catalog entries and eight system roles. Eleven new tables are documented in DATA_MODEL. Existing content and identity remain; migrations verify previous checksums and rerun safely. Worker role provisioning is separate from application runtime. Runtime publications/events/delivery/media approvals are append-only; worker content reads require no content write grants.

## 6. Editorial state transition matrix

DATA_MODEL contains the full matrix. Draft/changes-requested/unpublished can submit. Submitted/reviewing can enter review, request changes or approve. Withdrawal returns eligible review/approved/scheduled work to draft. Publish/schedule from any active working state requires approved content or explicit direct grant. Reschedule/cancel require an active job; retry requires failed job; unpublish requires actual public availability. Archive derives from the existing timestamp; restore never publishes. Private notes do not alter public content. Each mutation verifies article/workflow versions and permissions transactionally.

## 7. Published revision architecture

Approvals bind immutable retained revisions plus complete frozen public metadata. Publications append immutable editions and atomically update a separate current-public pointer. Autosave changes only working content. Editing approved work clears current approval; an already scheduled older approved snapshot remains pinned and visibly identified. Submitted/reviewing work is edit-locked. First publication date is retained; a document hash advances meaningful modification time. Public reads explicitly exclude private staff/workflow/task/note fields and ineligible content.

## 8. Review and approval workflow

Writer saves/submits; reviewer takes responsibility, previews the exact submitted revision, compares prior retained content and requests changes or approves. Writer sees private feedback and resubmits. Default independent review rejects creator/revision author/assigned writer self-approval. Owner/admin may explicitly directly publish without forced second-person approval. Reviewed publication/scheduling remains separate from review permission.

## 9. Roles and publication permissions

| System role | Write/submit | Review/approve | Reviewed publish/schedule/unpublish | Direct publish |
|---|---|---|---|---|
| Owner | Yes | Yes | Yes | Yes |
| Administrator | Yes | Yes | Yes | Yes |
| Editor-in-Chief | Yes | Yes | Yes | No |
| Editor | Yes | Yes | No | No |
| Writer / Analyst | Own/assigned | No | No | No |
| SEO Specialist | SEO metadata only | No | No | No |
| Moderator | No | No | No | No |

Twelve granular grants extend the existing catalog. Custom roles are not automatically expanded. Assignment/team/jobs/calendar/notes have distinct grants. Server-side grants, active session/MFA and resource access govern every human action; UI visibility is only presentation.

## 10. Assignments and tasks

One versioned task per article: writer, reviewer, up to ten collaborators, instructions, priority, status, optional local deadline/zone. Active writer assignment augments editing only with a writer grant; reviewer/collaborator access is read-only absent broader grants. Active assignments are limited to 1000/person. Completed/cancelled tasks cease granting resource access unless existing creator/global permission applies. Staff assignment never changes public author attribution. Own/team views, status updates and private notifications persist.

## 11. Calendar

Real schedules and active deadlines, labeled independently. Month table and agenda, previous/next navigation, date/category/author/staff/status/sort inputs, personal IANA preference and article links. Keyboard users reschedule/change deadlines via forms. At most 500 entries with truncation message; monthly queries bounded around the six-week grid. No fabricated events or mandatory drag interaction.

## 12. Scheduled publishing

Schedule targets exact approved content, not latest draft. Store UTC instant plus entered local date/zone/fold choice. Reject DST gaps and require explicit earlier/later choice for repeated times. Future jobs never claim early. Cancel/reschedule invalidates claim tokens. Withdraw/archive/unpublish cancel active jobs. Every valid overdue job is processed after recovery regardless of lateness. A future timezone law update does not silently change an existing resolved UTC schedule.

## 13. Worker architecture and recovery

Private Docker nonroot worker with dedicated DB role, no human auth/proxy/migration/bootstrap secrets, no exposed port. SKIP LOCKED atomic claims, three-minute lease, random token fencing, unique job edition, five attempts maximum; 5/10/20/40 second transient backoff before remaining attempts. Permanent invalid eligibility fails immediately. Execution rechecks requester active/verified/MFA/grants, approval, archive and readiness. S3 checks run outside transaction locks. Shared identity advisory lock coordinates publication against staff/editorial changes. Heartbeat DB/file, sanitized JSON, SIGTERM next-poll interruption, 3m30s Compose shutdown grace, expired-claim recovery and explicit failed-job retry. Throughput is not load-certified.

## 14. Notifications

Persist per-recipient/event with unique deduplication. Own list/count/read/all, safe links only while resource remains authorized. Assignment/workflow/final-job events notify participants/requester. Transient retries log history without repeated notifications. Notes/bodies never appear in notification payloads or general audit metadata. Optional editorial email is deferred; existing identity Mailpit stays intact.

## 15. Media and publication consistency

Publication readiness validates rendering, attribution/category, collection relationships, internal links, image readiness/rights/alt and private object presence. Approved/public image metadata is frozen; approval-media FK protection prevents deleting referenced assets. Public image eligibility is internal only; authenticated media endpoints remain private. No anonymous media route was added. Storage calls retain bounded retries/timeouts, now explicitly throwing on request timeout. Later private metadata edits cannot change published metadata.

## 16. Unpublication and slug history

Unpublish clears availability atomically, appends delivery intent and cancels active jobs; archive additionally invalidates approvals/cancels tasks. Public reads immediately exclude it. Republish is explicit and preserves first date. Stable UUID and existing reserved slug history survive. Only historically published slugs produce internal 301 redirect contracts, and only toward an eligible current edition; working-only slugs never redirect or expose drafts. Actual HTTP redirects/cache delivery belong to later public phases.

## 17. Administrative routes

Local prefix `/admin`; production dedicated configured administrative origin uses the same clean paths without that prefix. New paths: `/review`, `/review/[id]`, `/tasks`, `/calendar`, `/publishing-jobs`, `/notifications`. Editor/list use existing `/articles` routes. API: `/api/workflow/articles/[id]`, `/workspace`, `/unread` (GET); `/actions`, `/assignments`, `/personal`, `/bulk` (POST). OPTIONS denies. Existing routes remain.

## 18. Security and audit

Existing hostname/proxy/CSRF/MFA/cookie/noindex/private caching/CSP policies apply. Explicit permissions plus resource/version checks protect mutations. Review notes stay private. General audit records fixed event and resource UUID only. Worker cannot read sessions, identity email/MFA secrets, migrations or write article content. Public content server service has no anonymous adapter. No real owner credentials were used in tests or printed. No advertising or marketing scripts were added.

## 19. Docker configuration

App/database/private Garage/Mailpit remain; new worker is separate, private and nonroot. Additive variables: WORKER_DB_USER, WORKER_DB_PASSWORD, WORKER_POLL_MS, EDITORIAL_INDEPENDENT_REVIEW. Initializer preserves existing secrets. DEPLOYMENT has Windows/Linux commands and recovery runbook. Production-style isolated stack uses Caddy with distinct HTTPS origins and isolated volumes. Normal local data is never used as fixtures.

## 20. Exact commands executed

All commands run from project root. Tooling checks used current source/test/script bind mounts where noted; image build is required before runtime checks.

```powershell
docker compose --env-file .env.test -f compose.test.yaml --profile checks build app worker tools browser
docker compose --env-file .env.test -f compose.test.yaml up -d db mailpit storage
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node scripts/db-provision.mjs
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run editorial:seed
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./src:/app/src -v ./scripts:/app/scripts -v ./tests:/app/tests tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./src:/app/src -v ./scripts:/app/scripts -v ./tests:/app/tests tools sh -c 'npm run typecheck && npm run lint && npm test'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./tests:/app/tests browser sh scripts/browser-https.sh
docker run --rm football-context-identity-tests-tools npm audit --audit-level=low
docker compose --profile tools run --rm -v ./src:/app/src -v ./drizzle:/app/drizzle identity-tools npm run db:generate
docker compose --profile tools run --rm -v ./scripts:/app/scripts db-provision
docker compose --profile tools run --rm -v ./scripts:/app/scripts identity-tools npm run db:migrate
docker compose --profile local up -d --wait app worker db storage mailpit
docker compose --profile tools run --rm identity-tools npm run test:smoke
docker compose --profile tools run --rm -v ./scripts:/app/scripts -v ./.test-fixtures:/app/.test-fixtures identity-tools node --import tsx scripts/check-editorial-upgrade.ts
docker compose config --quiet
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml config --quiet
```

Verified production images were also tagged for the identical local app/worker/tooling targets. Initializers ran additively for `.env` and `.env.test`. Formatting used disposable Docker Node with npm exec --package=prettier@3.10.2; no host dependency installation.


Additional executed final verification commands:

```powershell
docker compose --env-file .env.test -f compose.test.yaml stop worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./scripts:/app/scripts tools node scripts/check-worker-runtime.mjs --stopped
docker compose --env-file .env.test -f compose.test.yaml up -d --wait worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./scripts:/app/scripts tools node scripts/check-worker-runtime.mjs
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./tests:/app/tests tools node tests/cli/owner.mjs
docker compose --env-file .env.test -f compose.test.yaml restart storage
docker compose --env-file .env.test -f compose.test.yaml up -d --wait storage
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/check-storage-persistence.ts
docker run --rm --shm-size=1g --network container:football-context-app-1 -v ./test-results:/app/test-results -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'staff login'
docker compose --env-file .env.test -f compose.test.yaml stop
docker compose --profile local ps
```
## 21. Actual automated results

Final source and packaged-image checks passed on 2026-12-15:

| Check | Actual outcome |
|---|---|
| Unit | 22 passed, 0 failed |
| Identity integration | 22 passed, 0 failed |
| CMS/media integration | 15 passed, 0 failed |
| Workflow integration | 21 passed, 0 failed |
| Packaged HTTPS Playwright | 16 passed, 0 failed, 2.6 minutes |
| Local /admin login/accessibility Playwright | 6 passed, 0 failed, 6.1 seconds |
| Strict TypeScript / ESLint | Both passed on final source and tests |
| Production-style Docker app/worker/tools/browser builds | Passed |
| Dependency audit | 0 vulnerabilities |
| Migrations / schema drift | Fresh migrations and reruns passed; nine migrations, 36 tables, no drift |
| Compose | Local, development override and isolated definitions valid |
| Worker runtime | Graceful stop recorded; fresh heartbeat and healthy container after restart |
| Real stdin owner CLI | One isolated owner created, rerun refused, no submitted credential printed |
| Storage persistence | Pre-restart private image hash unchanged; app key bucket creation denied |
| Local HTTP/DB smoke | Passed on final app image |
| Existing development preservation | Staff/setup fingerprints unchanged; zero articles/authors, nine categories, ten topics, eight roles, 42 permissions |

Backend tests include real MFA sessions, exact revision/public snapshot isolation, authorization/self-approval/CAS denials, DST gaps/folds/fractional offsets, pinned schedules, future/due/overdue jobs, concurrent and abandoned claims, stale-token rejection, bounded transient and permanent failures, suspended requester denial, actual restricted worker processes, notification ownership, mixed bulk outcomes and lossless microsecond delivery pagination. Browser tests exercise real UI actions, review feedback/resubmission/approval, scheduling/rescheduling/cancellation, assignments, notifications, status filters, month/agenda accessibility, theme/reflow, private editor/media and prior identity/management/foundation flows.

The first full HTTPS run reported 11 passed / 5 failed. Delayed upload feedback was fixed; the rejected-auth connection reset and scenario timeouts did not recur when heavy infrastructure work was separated from browser runs. New workflow fixtures now observe the real shared-proxy auth window and use the calendar control's accessible role. A new permanent-failure fixture correctly hit the final-owner database protection; it was corrected to suspend a separate administrator. Initial timezone fixtures assumed obsolete Vancouver DST rules and were corrected against current IANA data. Worker locking reads were corrected under the shared transaction lock to retain read-only content grants. All final assertions pass; runtime auth/query controls and denied-operation assertions were preserved.
## 22. Regression results

All relevant Phase 01–04 regressions passed in the final unit/integration/packaged HTTPS run and six separate local login cases. Table/navigation expectations reflect newly implemented modules; prior host/session/MFA/owner/permission/upload/editor denials remain. Normal identity/setup fingerprints are unchanged: one original staff account, eight roles, nine categories/ten topics/zero articles/zero authors, now 42 permissions/nine migrations. Public foundation remains unchanged and noindex. Worker and private storage stop/restart checks, owner CLI, Docker smoke, schema generation, audit and Compose verification pass. No original owner login or credential reset was used for testing.
## 23. Desktop and mobile screenshots

All four captures were generated by the final authenticated Playwright run after axe/reflow checks. Final desktop dark and mobile light captures were visually inspected; filters are readable in a two-column mobile layout and real scheduled records remain distinguishable. Earlier captures in the other themes were also inspected while refining the layout. Captures contain disposable isolated content and no setup secrets. The test also checks 320px reflow and all four themes; this is not a complete WCAG certification.

- [Desktop light](../test-results/phase05-calendar-desktop-light.png)
- [Desktop dark](../test-results/phase05-calendar-desktop-dark.png)
- [Mobile light](../test-results/phase05-calendar-mobile-light.png)
- [Mobile dark](../test-results/phase05-calendar-mobile-dark.png)
## 24. Local URLs

Public foundation http://localhost:3000/; studio http://localhost:3000/admin; articles `/admin/articles`; review `/admin/review`; own tasks `/admin/tasks`; calendar `/admin/calendar`; jobs `/admin/publishing-jobs`; notifications `/admin/notifications`. Mailpit http://localhost:8025/. Database, object storage and worker expose no host ports. Local port/origins remain configurable. Test HTTPS names are container-only.

## 25. Manual testing

Start Docker Desktop and follow DEPLOYMENT initializer/provision/migrate/seed/up commands without removing volumes. Sign in as existing staff with MFA. Create an original article with active author/category/body; save. Owner: publish directly and confirm availability. Edit/autosave, verify current public edition remains unchanged through internal tests, then explicitly publish update. Schedule in your IANA zone; inspect calendar/job history, reschedule/cancel and retry a deliberately failed isolated job. Stop/restart worker and inspect real heartbeat/recovery.

Writer: submit saved work. Editor: review exact revision, request changes with private feedback. Writer: revise/resubmit. Editor: approve. Publisher: publish approved content. Try stale tabs, unauthorized writer publication and configured self-approval. Assign writer/reviewer/deadline/instructions separately from bylines, use My Tasks/team and calendar/agenda filters, update task status and own notification read/all. Unpublish/archive and verify jobs cancelled; restore stays private. Test keyboard/dialog focus, zoom/320px, themes and real screen reader. Public article routes intentionally remain unavailable.

## 26. Limitations and risks

No public article rendering/API, delivery dispatcher, partner integration, newsletter, football entities, deployment or external services. Optional editorial email deferred. Calendar capped 500 entries, staff choices 500, active assignments 1000/person; completed/cancelled assignments revoke supplemental access. Review/history/job screens show bounded recent records. Global transaction lock favors initial correctness; load capacity remains unmeasured. Single-node local storage/backup restore, real screen-reader review and production proxy/VPS operations remain launch gates. Future timezone database changes require image rebuild and human review of schedules; stored UTC instants remain fixed. Delivery pagination uses the tested composite timestamp/UUID cursor with database microseconds; a persistent deduplicating dispatcher and public cache adapter remain later-phase work. No universal accessibility/security/performance certification claimed. Already-published external links are syntax/safety checked; remote HTTP reachability is not crawled or guaranteed.

## 27. Acceptance criteria and status

Phase 05 implementation and required executed local automated verification are complete, ready for user acceptance. No unresolved implementation or automated test failure remains. All prior instructions/reports and development identity/content/media volumes are preserved. Normal local app/database/storage/Mailpit/worker are healthy; isolated test services are stopped without deleting volumes. Human screen-reader review, production load/proxy/security/backup validation and actual public presentation remain explicit later-phase launch work. No Phase 06 work has begun.
## 28. Recommended next phase

User review/acceptance, then separately authorized Phase 06 football entities and placement. Do not begin it automatically. Public presentation remains Phase 07 and partner integration Phase 09. GreenBall360 remains untouched.
