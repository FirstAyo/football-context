# Architecture

## Phase 04 editorial implementation

The Phase 04 attachment authorizes the editorial modules described in [PHASE_04_REPORT](PHASE_04_REPORT.md). `src/server/editorial` owns private commands/queries and an independent S3 adapter; `src/lib/editorial` owns the versioned content contract/shared TipTap extensions. Thin explicit admin pages/API adapters reuse the existing host/auth/origin boundary and take precedence over the workspace catchall. Public reads/layout stay independent; no publication service, public article route, worker or football entity is added.

Structured JSON is authoritative. Structural validation and sanitized server rendering share editor extensions. Derived text/headings/counts update transactionally; private deployment-specific HTML is generated rather than stored. Fresh resource permissions, optimistic version checks and idempotent mutation identifiers protect writes. Revision retention/current-history media references preserve recoverability. Optional encrypted tab recovery is bound to the authorized session and separate server secret.

Private S3-compatible Garage is a pinned separate service. UUID object keys remain internal; browser delivery repeats authorization. Production storage topology and public media delivery require later deliberate changes. Single-node local storage is not a production durability claim. Modules remain separable for future admin/public deployments.

## Phase 03 workspace implementation

The existing `/admin/[[...screen]]` adapter now dispatches the guarded overview, staff/details, invitations, roles, audit and own-account screens as well as existing auth screens. Local paths retain `/admin`; host-mode external paths remain clean. `src/lib/admin-navigation.ts` centralizes the complete future navigation taxonomy, currently implemented destinations, permission requirements and browser-safe prefix URL helper. Only functional authorized items render. It does not grant access: every server-rendered loader and endpoint repeats the session/MFA/permission checks.

`src/server/admin/queries.ts` owns private read projections: bounded/validated GET filters, server-side pagination (20 rows, maximum page 1000), allowlisted sorting, SQL search and joins/counts. Staff roles and aggregate assignment counts are batched; no per-row authorization claims are cached. No private loader uses public/shared caching. Loaders project explicit fields and ISO UTC dates; session tokens, passwords, MFA secrets, auth account records and configuration are never serialized. Audit metadata is independently allowlisted on reads. Errors reaching the framework contain generic text, not query values.

`src/components/admin/` separates shell/preferences/primitives, management views and own-account settings. Server-rendered data feeds client interactions; GET navigation loads current server state, and mutations refresh the server view after success. No parallel client-side permission model or client-only data store. `/admin/api/workspace` is a guarded read adapter for the same loaders; `/admin/api/account` uses existing Better Auth methods for profile/own-session management. `/admin/api/staff` extends the Phase 02 command adapter for invitation rotation/revocation and custom-role update/deletion. Existing staff/owner services remain authoritative.

System-role definitions stay protected. Custom-role updates require authority over both current and proposed grants, revoke assigned staff sessions/challenges and cannot weaken mandatory MFA. Assigned roles cannot be deleted. Every staff role must include studio access so mandatory enrollment remains reachable; the catalog is bounded at 200 roles. Invitation resend rotates the hash and expiry transactionally; revoke records explicit state. Email delivery happens after commit, so delivery failure requires another resend, not restoring a prior token.

Account profile edits allow display name only. Email remains read-only. Password changes and recovery-code regeneration use Better Auth, require complete MFA plus a session created within 15 minutes and library password checks; password changes always request revocation of other sessions. Personal session revocation and password changes also retire pending MFA challenges, preserving the established revocation boundary. Own-session revocation maps a session ID to its opaque token only on the server. No MFA-disable or trusted-device bypass is exposed. Secret regeneration output is transient component state cleared when closed, never stored as an interface preference.

Routes, permission mapping, components, limitations and actual checks are recorded in PHASE_03_REPORT. Host/cookie/CSRF/CSP/noindex boundaries from Phase 02 remain applicable to all new adapters. No later-phase public/content/football module is implemented.

## Boundaries
One modular full-stack Next.js App Router application for public pages, admin and versioned API, plus separate worker when scheduled publishing is implemented. PostgreSQL owned by this project; Better Auth in application; Drizzle for type-safe queries/migrations. No shared database, identity, deployment or credentials with GreenBall360. Use public/authorized server-to-server API only. Core reading and authoring remain functional with partner disconnected.

Proposed source layout: `src/app/(public)` public routes; `src/app/admin` administrative pages and, when implemented, administrative API/auth routes under `src/app/admin/api`; `src/app/api` public API/health; `src/server` server-only services, repositories, auth, policy, integrations; `src/components` reusable design primitives; `src/lib` browser-safe shared helpers; `drizzle/` migrations; `worker/` jobs when needed. Root layout is limited to shared document primitives/tokens; separate public/admin layouts own their shells, providers, metadata and scripts. Public ads/marketing must not enter a shared ancestor. This clarifies the earlier provisional API/auth placement before any auth implementation. Organize domains within these folders, not unnecessary services. Preserve scoped AGENTS.md files and move matching guidance with any later route relocation.

## Runtime and dependency decisions
- Stable supported compatible Node LTS, Next.js/React, TypeScript, Tailwind, shadcn/ui where useful, Lucide, Drizzle/PostgreSQL, Better Auth, TipTap, Zod; npm lockfile (proposed). Add packages when their phase requires them, document exact versions and rationale; don't install entire wishlist upfront.
- Use native Next.js server rendering/caching intentionally; public queries always enforce publication eligibility. Invalidate related pages/cache on publish/unpublish or metadata changes; private admin/preview no shared cache. Document self-hosted cache behavior before multiple replicas.
- S3-compatible storage abstraction: private credentials server-side, validated uploads and safe public media delivery; local service later; choose maintained production-compatible implementation before media phase. No arbitrary external image fetches or unsafe URL proxies. Local email capture (Mailpit) then production SMTP.
- Worker: independent process when needed, DB-backed transactional job claims/idempotency, UTC clocks, bounded retries, logging and restart safety; no duplicated scheduled publish. Public visibility determined by actual eligible status/time, not by frontend clock alone.
- Config: explicit local/test/staging/production validation; separate configurable public and administrative origins and routing mode as specified below. Working brand has safe display defaults and is not an infrastructure identifier. Server secrets never exposed as NEXT_PUBLIC. No real ad tags, analytics trackers or production email by default in development.
- Docker dev/production separate config, consistent Linux runtime and pinned base image/version; reverse proxy HTTPS in production; no VPS provision now.

## Public and administrative origin contract (implemented in Phase 02)

Start with one modular application and separate layouts. Production uses distinct public and admin origins; `https://example.com` and `https://admin.example.com` are illustrative only. Nginx or Caddy dispatches by approved host, with application-side validation as defense in depth. Admin links use an origin/path helper, never string concatenation with the brand, request Host or hardcoded `/admin` throughout UI components.

Implemented configuration in `.env.example`, Compose and `src/lib/identity-config.ts`:

| Variable | Contract |
|---|---|
| `PUBLIC_ORIGIN` | Existing setting; exact public scheme/host/port origin, without path, credentials, query or fragment. |
| `ADMIN_ORIGIN` | Separate exact administrative origin. Local default may equal `PUBLIC_ORIGIN`; production/staging require a distinct approved HTTPS admin host. Never infer it from the working name, request or public hostname. |
| `DEPLOYMENT_ENV` | Explicit local/test/staging/production distinction, validated at startup. A local production-style Docker build is still local; do not infer deployment exposure from `NODE_ENV`. |
| `ADMIN_ROUTING_MODE` | `path` for explicit local/shared-origin tests; `host` for staging/production. Invalid combinations fail closed; production must not silently enable a public `/admin` fallback. |

`BETTER_AUTH_SECRET` is a private authentication/encryption secret; `TRUSTED_PROXY_TOKEN` authenticates the private proxy transport and never grants staff privileges by itself. Site name, host port and Compose project name remain independently configurable. Path mode is explicit local HTTP; host mode requires distinct HTTPS hosts even in tests. Unknown/invalid configuration fails readiness/requests closed. No actual production domain is configured.

| Surface | Local path mode | Production host mode | Internal route ownership |
|---|---|---|---|
| Public pages | `PUBLIC_ORIGIN/…` | `PUBLIC_ORIGIN/…` | Public route group |
| Admin dashboard/pages | `ADMIN_ORIGIN/admin`, `/admin/articles`, etc. | `ADMIN_ORIGIN/`, `/articles`, etc. | `/admin`, `/admin/articles`, etc. |
| Admin auth | `ADMIN_ORIGIN/admin/api/auth/…` | `ADMIN_ORIGIN/api/auth/…` | `/admin/api/auth/…` |
| Privileged admin API | `ADMIN_ORIGIN/admin/api/…` | `ADMIN_ORIGIN/api/…` | `/admin/api/…` |

The table describes implemented routing boundaries; only Phase 02 identity destinations exist, not article or CMS routes. Public APIs (including future partner read APIs) are explicitly classified separately. Internal administrative paths are not additional production URLs. Reject public-host access to `/admin` and descendants, reserved admin auth endpoints and any alternate privileged entry point; do not redirect privileged submissions between hosts. On the admin host, map clean external routes to internal admin routes once, reject exposed `/admin` aliases, and avoid rewrite loops or duplicate pages. Handle API/auth/static/framework resources explicitly rather than blindly prefixing every URL. Unknown hosts are rejected. Navigation/assets, Server Actions, RSC requests, downloads, previews and route handlers must respect the same surface boundary.

Proxy and application share a documented route/host contract. Preserve or overwrite the effective external host/protocol only through a trusted proxy; discard client-supplied forwarding/rewrite headers and never let a marker header grant admin access. Backend HTTP ports are private in production. Validate exact normalized authorities, including ports and malformed/ambiguous headers; no suffix matching, wildcard host trust or request-derived canonical/auth origins. Recheck the admin surface before session resolution/refresh, then authenticate and authorize at each server entry point. Edge/proxy routing or a layout guard alone cannot protect APIs or business operations.

Better Auth uses explicit admin origin/base path for each mode and an exact environment-specific trusted-origin allowlist. Do not automatically trust the public/sibling origin, production localhost or wildcard subdomains. Host-only production session cookies omit Domain, use Secure/HttpOnly and an explicit reviewed SameSite policy; disable cross-subdomain cookie sharing. Prefer a `__Host-` session cookie with Path=/ where compatible with the selected version; use distinct local cookie names/path policy for HTTP path mode and test the emitted attributes. All plugin/state cookies require equivalent scope review. Public code must not read, refresh, set or forward administrative sessions.

Public and admin subdomains can be same-site despite being different origins: SameSite cookies are not sufficient CSRF protection. Custom handlers and Server Actions need explicit admin-origin/CSRF checks in addition to Better Auth's handler protections. Validate callback/return URLs against approved admin destinations. See SEO_QUALITY for failure cases, MFA and launch gates.

Local `/admin` is a convenience, not an isolation guarantee: cookies have no port boundary, and paths do not isolate same-origin scripts. Scope local cookies to `/admin` where compatible, keep public local code from consuming them, and use disposable local accounts only. Separate-origin HTTPS test configuration is required to verify production cookie isolation; local HTTP exceptions must be explicit and cannot reach staging/production.

## Future independent deployment

Keep public read models, admin commands/auth, shared domain services and repositories separate from transport/layout code. Public modules must not import admin session providers, private data loaders or UI; shared domain logic must not depend on a particular hostname or route prefix. Public/admin link builders, security policies and asset ownership stay explicit. Both surfaces can initially use the same app process and project DB; this is not a promise of separate databases or microservices.

Later extraction should move thin route/layout adapters into separate Next.js entry points/images while reusing domain modules. Separate deployment will still require deliberate packaging, least-privilege credentials, private command/API boundaries, cache invalidation, migrations ownership and release coordination; it is enabled by the module boundaries, not implemented now. Support independent per-surface headers/CSP and rate-limit policies from the outset of admin implementation; never load public ads or unnecessary marketing scripts in admin. Proxy selection, exact policy values and any service split require their authorized phases.

## Phase 02 identity implementation

`src/proxy.ts` validates every request before dispatch, strips client-supplied surface/path markers, maps clean admin host paths to `/admin`, and supplies nonce-based admin CSP/no-store/noindex. `src/server/host-policy.ts` independently checks normalized authorities, trusted proxy key/forwarding and mutation origins. The only transport exception is GET/HEAD loopback `/api/health`, including the matching headers Next.js itself adds; it cannot authorize any other path. Public aliases used by Phase 01 Docker smoke checks never gain administrative access.

Admin route handlers repeat the boundary and validate bounded JSON payloads. Their auth endpoint allowlist excludes all public signup, user deletion, social login, MFA disable and trusted-device bypass. Better Auth uses a separate administrative base URL/path, exact trusted origins, scrypt passwords, mandatory verification, expiring/revocable DB sessions and its maintained TOTP/backup-code plugin. Normal browser responses omit raw session tokens; profile endpoints return only appropriate profile/role data.

Host-only HTTPS cookies use `__Host-staff.*`, Secure/HttpOnly, Path=/, SameSite=Lax and no Domain; cross-subdomain sharing is disabled. Better Auth's automatic `__Secure-` name decoration is disabled so the explicit `__Host-` prefix is valid; Secure remains explicitly enabled by cookie attributes whenever the configured admin origin is HTTPS. Local HTTP uses `local-staff.*` scoped to `/admin`. Duplicate session-cookie names are rejected. The separate-origin browser suite verifies actual issuance and isolation, not just configuration strings.

All initial roles are treated as privileged staff identities. Every guarded request reloads live user/session/role/permission data. A server-only `staff_session.mfa_verified` proof is set only after Better Auth successfully verifies TOTP or a recovery code; it defaults false on every new session and is never client-writable or a cached permission claim. This prevents another pre-enrollment password-only session, or a racing password sign-in, from inheriting full access when the account enables MFA. Existing enabled accounts require proven MFA before rekeying/retrieving their authenticator secret. Password reset, role changes, suspension and administrative revocation invalidate sessions/pending challenges.

Owner setup and invitation acceptance use library-provided password handling inside an outer Drizzle transaction with a transaction-bound auth adapter. A server-only provisioning context rejects signup outside those controlled operations. Invitation tokens are random, hashed at rest, expiring and consumed under a transaction lock; inviter permissions are rechecked. Maintenance invitations without a staff actor require the migration identity's setup-ledger privilege. RBAC mutations serialize ownership changes, reject escalation and revoke affected sessions; DB triggers independently protect system-role definitions and the final owner. A replacement owner must be active, email-verified and MFA-enabled before the current final owner can be removed/suspended.

Runtime schema access is separated from migration/maintenance privileges. Migrations are explicit, checksummed and locked; runtime grants are applied transactionally. The app has no migration/bootstrap credentials. Audit storage is append-only for the runtime role. Mailpit runs only in the local profile/private network; tests use their own capture service. No worker, CMS, editorial/football entities or production service is introduced. See README for commands and PROGRESS for actual verification.

## Quality and lifecycle
Migrations version controlled; no production schema mutation from app startup. Local bootstrap explicit/repeatable. Tests use isolated DBs and mock partner. Observability: structured sanitized logs, health/readiness separate where needed, no sensitive error output; add real monitoring before launch. Independent backups (DB/media/config) and tested restore, rollback planning. See DEPLOYMENT, SEO_QUALITY and INTEGRATION.

## Phase 05 implemented publishing boundary — 2026-12-13

The Phase 05 user request supersedes historical statements that publishing is pending. One modular Next.js application remains; the new `worker` is a private Docker process sharing server publishing services, not an administrative HTTP service. Public pages remain Phase 07; football entities remain Phase 06. No public article/media API or partner integration is exposed now.

`editorial_article` and its associations hold working content. `editorial_workflow` holds working state and a separate nullable currently published edition pointer. An immutable approval binds one retained revision and a complete public document snapshot; publication appends an immutable edition and atomically changes the availability pointer. Byline names/biographies, category/collection metadata, article-specific image text, media metadata, sources, body and SEO are frozen. Draft autosave and later global metadata edits cannot alter an existing public edition. Public server reads select only eligible editions and explicitly project public fields. Internal article links resolve to eligible published canonical slugs at approval; there is no anonymous adapter.

Human mutations recheck sessions and permissions inside a transaction using existing identity advisory lock 740202, article/workflow versions and exact revision IDs. Worker completion takes the same lock; content/media reads therefore need no worker write grants or redundant locking reads. Slow S3 verification occurs before this transaction, followed by eligibility checks. The initial global lock favors correctness; measure throughput before replacing it with narrower coordinated locks.

Working edits clear the current approval pointer. A previously scheduled immutable approval remains pinned and is explicitly identified in the UI; newer draft content needs renewed approval. Withdrawal invalidates approvals and cancels jobs. Unpublication removes availability and cancels active jobs. Archive derives from the existing archived timestamp, cancels tasks/jobs and clears availability; restoration never republishes. Original publication date survives unpublication and republishing. Meaningful document changes advance modified time; unchanged republishing preserves it.

Private server contracts are `publishedContent`, `publishedRedirect`, `publishedMediaEligibility` and `deliveryChanges` in `src/server/editorial/published.ts`. They are future Phase 07/09 interfaces, not permission to read private revisions or access GreenBall360. Redirects originate only from previously published slugs. The delivery log records invalidation intent in the publication transaction; actual public cache/partner delivery belongs to later phases.

The internal `deliveryChanges` cursor is `{at, id}`: UTC timestamp with PostgreSQL microsecond precision plus UUID, ordered lexicographically. Returned `createdAt` strings preserve all six fractional digits. Consumers resume using the last event timestamp/id; tied timestamps cannot drop records. Publication/invalidation remains transactional; a future dispatcher must retain its cursor and deduplicate event IDs. No dispatcher or public cache adapter is introduced here.

## Phase 06 football domain

`src/server/football` owns entities, section configuration, revision associations, curation and fixture aliases. Thin authenticated route adapters use `/admin/api/football/*`; independent public server reads have no anonymous HTTP adapter. The single modular Next.js application and separate administrative layout/origin contract remain intact.

A shared `football_hub` identity discriminates competition/team with composite kind constraints. Leagues are competition classifications. Seasons belong to one competition; memberships belong to an exact season. Fixtures reference stable independent UUIDs and validated season/competition/home/away relationships. There is no live provider or score feed.

Article-owned relationships and section/request choices participate in working snapshots, retained revisions, exact approvals and immutable publication documents. Publication materializes indexed edition associations atomically with the existing availability pointer. A working save cannot change the public edition. Old publications without a football field remain readable. Older clients omitting the field preserve existing relationships; explicit empty relationships remove them in a new working revision.

Hub readiness/visibility, enabled sections and curated selections are separately managed live configuration. Public projections filter frozen relationships through current visibility without mutating immutable editions. Hiding a hub/section removes its discovery placements; it does not unpublish the article's canonical edition. Restored hubs remain private until explicitly configured. Read services deduplicate via EXISTS and use bounded, deterministic pagination.

One primary row per hub/fixture holds the configured current article and an optional pending exact article version. Preparing a draft preserves the current selection. Publication promotes a matching pending version only when associations/type remain appropriate and the preparing curator retains verified, MFA-enabled placement authority. CAS versions, transaction advisory lock 740202 and unique indexes serialize competing choices. Featured ordering is independent configuration; only eligible associated published editions are returned. Requests in the editor never grant curation authority.

## Phase 07 public routes
Server Components under src/app/(public) read the editorial publication projection and visible football hubs. Public layouts use the reader_theme cookie only. Display derivatives are separately authorized on each request. The admin site screen saves validated configuration through /api/site on the administrative surface. Neither a page cache nor a worker callback is necessary for current server reads.

## Phase 07.4 public football routing

Competition and team hubs resolve eligible canonical slugs and honor historical slug reservations. Shareable section views use existing section keys in the query string. Competition membership views use the named season key. Leagues remains a collection of competition entities. Match Analysis has separate pre-match and post-match archive paths backed by one reader and existing edition relationships. The former exact type-query URLs map to the equivalent archive and retain their filters and page. Each story has one canonical route at /articles/[slug].

## Phase 07.5 Knowledge Centre

Server Components share the reader shell and call the bounded learning projection in src/server/editorial/knowledge.ts. Learning routes use stable education UUIDs and checked live taxonomy identity, while rendered articles and sequence order use eligible publication snapshots. Dedicated collection and card projections avoid fetching full article bodies for discovery. The public reader does not join working article relation tables. Pagination and filters use GET. The existing protected media route remains the final delivery authority.

## Phase 07.6 website workspace

The administrative Website module uses the existing studio shell and `owners.manage`. Its API writes a versioned draft and requires the exact draft and reviewed live versions to publish. Public server reads retain one request-memoized active settings projection. The shared reader also supports explicit settings injection on the guarded administrative preview route with no shared cache. An exact same-origin frame exception applies to that preview route. The guarded preview derivative endpoint still checks current public media eligibility. Individual institutional pages have separate draft and publication actions. See the [Phase 07.6 report](PHASE_07_6_REPORT.md).

## Phase 07.7 search and raster delivery

Public route metadata, article graphs, XML feeds and diagnostics share canonical URL and published-data services. Indexability depends on runtime deployment configuration and route eligibility. The robots endpoint checks the classified host on each request. Website defaults follow exact-revision review, and the live search projection is independently nullable for additive compatibility.

Ready responsive images are indexed by the protected asset ID and a finite versioned width and format. The worker pre-encodes from normalized storage, and every delivery request rechecks live eligibility. The older WebP derivatives remain useful when the optional variants are absent. The generic optimizer stays disabled. [Phase 07.7 implementation and operational evidence](PHASE_07_7_REPORT.md)
