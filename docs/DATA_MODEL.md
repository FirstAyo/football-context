# Data model (conceptual; not executable SQL)

## Phase 04 implemented model

Migrations 0005/0006 add eleven `editorial_*` tables alongside fourteen existing `staff_*` tables. Article UUID identity, required primary category/kind foreign key, unique slug/history reservations, schema-version-1 JSON, derived text/headings/counts, optimistic version/idempotency hash, creator/updater, SEO/social intent and retained archive/trash timestamps are implemented. No publishing status/public visibility exists yet.

One typed collection table shares metadata across **distinct** category/tag/topic/series kinds, with per-kind normalized name/slug uniqueness, immutable kind, composite-kind foreign keys and parent cycle guards. Only category/topic can have parents of the same kind. Article collection memberships allow tags/topics and unique per-series chapter positions. Competition entities remain separate future work. Author profiles are independent of login; ordered bylines carry contribution labels, while optional privileged staff associations are excluded from preview projections. Sources are ordered validated references.

Revisions store complete immutable snapshots, unique article/version and latest-100 retention. Restore appends a version. Media assets track safe metadata, uploader, dimensions/derivatives, reserved quota and uploading/ready/cleanup/deleting state; folders organize assets. Media usage references either a current article or retained revision. Current/history/author/collection references block destructive file removal. Retained trash preserves attribution, slugs, snapshots and media. Seeds create nine categories and ten topics only, preserving later edits on rerun. See [Phase 04 report](PHASE_04_REPORT.md) for table inventory, limits and evidence.

## Phase 03 identity-management additions

Additive migration `drizzle/0004_big_ink.sql` adds nullable `staff_invitation.revoked_at` and non-null `staff_role.description` with a safe empty default, then supplies descriptions for the eight protected system roles using the migration identity. Five migrations total; the 14-table identity scope is unchanged. Existing accounts, roles, password/MFA records and persistent volumes are retained. SQL/snapshots/journal remain version controlled; earlier applied migrations are not edited.

Invitation display precedence is accepted, revoked, expired, pending. Revoked or accepted tokens cannot be used; resend is available only for pending/expired non-revoked records, rotates the random token hash in place and sets a fresh 48-hour expiry. A newly created invitation retires earlier unaccepted/unrevoked invitations for that email. No plaintext token is stored or included in management projections. Audit records for invitation/custom-role commands include only a validated resource UUID alongside fixed event/actor/subject data.

Custom-role descriptions are bounded to 240 characters. Protected-role triggers remain; custom updates cannot increase privileges beyond the actor, always preserve privileged/MFA status and invalidate assigned sessions/challenges. Every staff role includes `studio.access`; at most 200 roles are supported in this initial manager. Deletion requires no assignments. No editorial, football or media table was added. Existing audit time/actor, session expiry/user, invitation email and relationship indexes support the bounded initial queries; further search indexing must follow measured volume and query plans.

Prefer UUID domain identifiers, UTC timestamptz, explicit foreign keys/uniqueness and indexes matching queries; Better Auth identity types must match the chosen adapter, not forced UUID if incompatible. Avoid creating future tables before their phase. Names below are proposed, finalize with migrations and document deviations.

- Identity: Better Auth user/session/account/verification tables; staff roles/permissions (ownership, author assignment), audit logs; public author profiles separate from private identities. Explicit authorization for all mutations and private reads. Owner bootstrap without default credentials; prevent last-owner lockout.
- Editorial: articles (global unique slug, title, excerpt, structured content, SEO/social fields, cover asset, primary category, status, publish timestamps, updates, revision/version); article_revisions, article_authors (ordered), article_sources (source label/URL/access date), tags/article_tags, categories (optional parent, unique slug, SEO, visibility). Rich text source of truth structured editor data; sanitize derived HTML, preserve stable heading IDs. Slug changes transactional with redirect history; prevent loops/collisions. State transitions enforced server-side; keep published version independent of private draft edits if revising live articles.
- Football: competitions (unique slug, type, governing body, geography, editorial overview, SEO, publish/visibility); leagues are a competition type/filter, not duplicate table. Seasons belong to competition, unique season key; teams (club or national); competition_season_teams; fixtures (own UUID, home/away distinct, kickoff UTC, competition/season consistency, lifecycle incl postponed/cancelled where appropriate). Verified manual records initially; no fake live data. Avoid cascading destructive deletes of published content; archive/restrict as appropriate.
- Placement: article_competitions, article_teams, article_topics, article_series_memberships (ordered positions unique per series), knowledge_topics, series; `competition_sections` and `article_competition_sections` keyed to a specific competition and article association. Equivalent team section support where implemented. Category->section suggestion editable, explicit override persisted. Validate that section belongs to selected entity and is supported; no duplicate placement. Curated About primary per competition; multiple associations supported, optional for general articles. Featured placements per hub or homepage, with order and active dates if required. Overview gathers links, not duplicated content.
- Integration: fixture_aliases (namespace + external_id unique, own fixture FK, lifecycle/status, confirmation/audit), article_fixtures (fixture, article, type, designated primary analysis; enforce at most one primary for analysis per fixture via constraint/transaction; ensure eligible on lookup). Independent fixtures can exist without alias. Avoid team-name-only matching. See INTEGRATION.
- Media: media_assets (object key unique, MIME, dimensions, bytes, alt/caption/credit/rights metadata, usage references), folders optional. Validate actual type and size; prevent deleting in-use assets unless safely replaced.
- CMS: site_settings, menus/navigation_items, homepage_sections, footer groups, general pages, redirects, publishing_jobs, editorial tasks, audit_logs. Configure bounded layouts and destinations; maintain canonical paths. Newsletter consent/unsubscribe records if implemented.

## Administrative identity boundary (Phase 02 specification)

Staff identity/session data belongs to the administrative authentication module; public author profiles remain separate and must not expose staff secrets, sessions or MFA state. A later reader-account feature must not automatically reuse staff sessions or cookie scope. Plan maintained Better Auth MFA fields/tables with the chosen adapter in Phase 02, protect enrollment secrets and recovery material, and audit role/session/MFA changes without logging secrets. Final schema, encryption/key handling and retention are implementation decisions to verify then, not new tables now. Host/origin routing and cookie settings are server configuration rather than editable CMS content; neither a brand edit nor a content payload may expand trusted origins. Independent future app deployments do not imply duplicated identity tables; define migration ownership and least-privilege access deliberately before a split.

## Implemented Phase 02 tables and invariants

Executable source: `src/server/identity/schema.ts`; migrations: `drizzle/0000_nappy_krista_starr.sql` (generated identity schema), `0001_identity_policy.sql` (permission seeds/protection triggers), `0002_owner_recovery_policy.sql` (capable replacement-owner requirement), `0003_session_mfa_proof.sql` (per-session MFA proof). Drizzle snapshots/journal are version controlled, UTF-8 without BOM. Applied migration checksums must match before reruns; never edit already-applied SQL. No editorial, taxonomy, football or media table is created.

| Table | Purpose / integrity |
|---|---|
| `staff_user` | Better Auth staff profile; unique normalized email, verification/MFA/suspension state; public author profiles are not implemented. |
| `staff_account` | Library-owned credential hash/account data; unique provider/account pair, indexed user FK. |
| `staff_session` | Unique opaque token, indexed user/expiry, UTC timestamps, private server-written MFA proof; no permission claims used for authorization. |
| `staff_verification` | Library-managed verification/reset/MFA challenges, indexed identifier and expiry. |
| `staff_two_factor` | Library-encrypted authenticator secret/recovery codes, unique user FK, verified/failed-attempt/lockout fields matching the pinned plugin. |
| `staff_role` | Eight protected seed roles plus future custom roles; stable IDs, unique names, privileged flag. |
| `staff_permission` | Protected catalog of 16 granular permissions; definitions change through migrations. |
| `staff_role_permission` | Composite role/permission PK and explicit FKs; system grants protected by DB trigger. |
| `staff_user_role` | Composite user/role PK, role index, restrictive FKs; final-owner trigger. |
| `staff_invitation` | Unique SHA256 token hash, normalized email, bounded role snapshot, inviter and UTC expiry/acceptance. Acceptance/retirement serialized and single-use. |
| `staff_setup` | Singleton owner bootstrap ledger, id=1 and owner FK; runtime SELECT only. |
| `staff_audit` | Actor/subject FKs, event, UTC timestamp and sanitized metadata; runtime INSERT/SELECT only, indexed time/actor. No credentials/tokens/MFA secrets. |
| `staff_rate_bucket` | Atomic per-action/IP-hash fixed-window limiter shared across app instances. |
| `staff_auth_rate_limit` | Better Auth's database rate-limit storage. |

Better Auth IDs are text containing explicitly generated UUIDs via its supported generator function; role/permission IDs are stable strings. This avoids the adapter's database-generated UUID assumption for text PKs. Foreign keys, composite uniqueness and transaction/advisory locks enforce relation integrity. Account/session FKs cascade where library lifecycle requires it; role assignments/setup/audit restrict identity removal, and no account-delete endpoint is exposed. Dates use PostgreSQL timestamptz / UTC instants.

The migration role owns DDL/migration history. The runtime role has no superuser/role/DB/schema creation rights; audit modifications, permission definitions, setup writes and system-role mutations are denied. Ownership changes are serialized in application services and protected again by DB triggers. A final enabled owner is protected even during initial verification/enrollment; an alternative must have verified email and MFA before replacing it. Custom-role creation/assignment is supported by server APIs; a full role-management UI and arbitrary new permission definitions are outside this phase.

## Integrity and read rules
All public article queries must require published status and publication time reached, exclude archived/unpublished, use published revisions where applicable. Association and feature lists filter same eligibility. No auto index of empty hubs; explicit visibility/readiness. Mutations transactional for publish, revision, slug, alias and primary selection; concurrency tests. Index published date/category, article relation foreign keys, slugs and alias lookups; add search indexes only based on design/query needs. Migration tests on empty and upgraded local DB. Use least-privilege DB roles; app-level auth required regardless of RLS choice; do not promise RLS until designed/tested. Document actual schema and deletion behavior in phase 2.

## Phase 05 workflow model — implemented 2026-12-13

Additive migrations `0007_massive_frog_thor.sql` and `0008_workflow_policy.sql` add eleven tables (36 total): workflow, approval, approval_media, publication, publishing_job, workflow_event, task, notification, staff_preference, worker_heartbeat and delivery_event, all with the `editorial_` prefix. Existing article UUIDs, taxonomy, revisions, slug reservations and media persist. Existing articles backfill to draft without publishing. Protected system-role grants expand; custom roles are not silently expanded.

| Action | Allowed working states | Permission / result |
|---|---|---|
| Submit | draft, changes-requested, unpublished | articles.submit plus editing authority; pins review revision |
| Take review | submitted, reviewing | articles.review; assigned reviewer or assignment manager |
| Request changes / approve | submitted, reviewing | distinct articles.request-changes / articles.approve; exact submitted revision |
| Withdraw | submitted, reviewing, changes-requested, approved, scheduled | articles.withdraw plus editing/review authority; draft, approval invalidation and job cancellation |
| Publish / schedule | any nonarchived state | articles.publish plus approved revision, or articles.publish-direct; schedule also articles.schedule |
| Reschedule / cancel | any nonarchived state with active job | articles.schedule; reschedule also articles.publish; token fenced |
| Unpublish | any nonarchived state with public edition | articles.unpublish; clears availability, cancels jobs |
| Retry failed job | any nonarchived state with failed eligible job | jobs.manage plus articles.publish; worker rechecks scheduling authority |
| Private note | any nonarchived state | articles.notes; never in public DTO or general audit payload |
| Archive / restore | existing article rules | published content additionally requires articles.unpublish; restore to draft |

Stored states are draft, submitted, reviewing, changes-requested, approved, scheduled, published and unpublished. Archived is derived from `editorial_article.archived_at`; there is no competing archive flag. Public availability is published / unpublished / never-published independently of working state. Submitted/reviewing content is edit-locked until withdrawal or requested changes. Direct publishers may explicitly bypass independent review; generic edit grants cannot.

Approvals are immutable except invalidation timestamp, with a database trigger. Published editions, workflow events, approval-media references, slug reservations, delivery events and audit are append-only to runtime roles. Runtime revisions support INSERT/SELECT and retention DELETE, never UPDATE. Retain the latest 100 unpinned revisions plus all referenced approval/review/event snapshots; history retention is consequently not a hard total cap. Approved and published media remain protected from deletion.

Tasks are one per article, with independent writer, reviewer, up to ten collaborators, instructions, priority, deadline, zone, status and CAS version. Active assignments grant bounded article read access; only the assigned writer with an editing grant gains edit access. Completed/cancelled assignments stop granting access unless creator/global grants already allow it. Maximum 1000 active assignments per person; assignment context is bounded. Assignment is never public authorship.

Notifications are private per-recipient rows, unique by event and recipient; read operations are owner-scoped. Retry attempts produce history without repeatedly notifying staff; final outcome notifies relevant participants/requester. Public documents omit staff IDs, assignment information, feedback, review notes and canonical override reasons.

## Phase 06 implemented relational model

Migrations `0009_glossy_abomination.sql` and `0010_football_policy.sql` add 21 tables (57 total) and additive permissions/invariant triggers. Definitions are `football_classification`, `football_section_definition`, `football_category_suggestion`. Entity tables are `football_hub`, `football_hub_slug`, `football_season`, `football_membership`, `football_fixture`, `football_hub_section`. Working relationships are `football_article_hub`, `football_article_section`, `football_article_fixture`; revision reference guards are `football_revision_hub`, `football_revision_fixture`; immutable edition links are `football_publication_hub`, `football_publication_section`, `football_publication_fixture`. Curation uses `football_primary` and `football_featured`; aliases use `football_fixture_alias` and append-only `football_alias_event`.

Composite foreign keys ensure hub kind, supported section kind, season/competition and team relationships. Unique indexes reserve canonical/historical slugs, a season key per competition, at most one current season, one primary per target, and unique featured article/order positions. Fixtures reject identical teams; strict membership is verified by services and database triggers. Verified exceptions require a separate privileged grant and a recorded explanation; retaining an unchanged exception does not require re-verification. Dates are validated and kickoff is stored in UTC with the entered IANA zone. Rescheduling preserves UUIDs.

Archive retains relationships; restore does not infer membership or republish content. Only archived unused records may be deleted. Restrictive foreign keys protect seasons, membership, aliases, current/revision/publication article references and curation. Deleting an unused hub removes its private section/slug configuration transactionally; a referenced hub fails as a whole. Revision guards cascade only when the existing revision-retention policy prunes a revision. Articles and immutable publication history never cascade away with entity deletion.

The maintenance-only `npm run football:seed` is audited/idempotent: nine classification definitions and nineteen default sections; category suggestions reference existing category UUIDs after initial slug-based mapping. Existing nine categories/ten topics remain intact. No factual competitions, teams, memberships, fixtures, authors, articles or copyrighted assets are seeded.

## Publication settings
Migration 0011 adds editorial_site_settings with a primary key, integer version, JSONB configuration and update timestamp. Absence selects defaults. The public row stores ordered controls and institutional text. A stale version returns 409. Preferred slugs confer no visibility rights.

## Phase 07.4 public discovery projections

Public directory searches use eligible identity names, short names and public alternative names. Membership filters use eligible teams, competitions and seasons in the same relationship. Article modules read the current immutable publication and its normalized placements. Enabled section order and active primary/featured selection apply at render time. Match archive filters join a single eligible fixture per matching published association. The fixture status and rescheduled UTC kickoff remain independent of the edition's recorded analysis type.

## Phase 07.5 category, topic and series reads

An education category restricts the single primary snapshotted identity. Topics can cross categories through published article assignments. Each active edition has at most one series membership with a published position. Read order uses position, then publication activation time and edition ID, and public numbering closes any gap left by a draft or withdrawn member. Topic and series discovery require at least one eligible public member and a nonarchived live identity. This checkpoint adds no schema.

## Phase 07.6 website configuration records

Migration `0012_gifted_blacklash.sql` adds the nullable presentation extension on the existing active settings row, `editorial_website_draft` and `editorial_website_edition`. Draft scope identifies the shared website or an individual institutional key. Draft revision advances on accepted changes and publication. Editions are append-only with a unique scope/version, actor, time and validated content. Website history excludes institutional body text. The active row's website version remains independent of institutional publication.


## Phase 07.7 image delivery and Website search defaults

`editorial_media_variants` has at most one finite rendition manifest per media asset, with queued, ready or failed status, attempts and update date. Each ready item records a known width, format, real dimensions, encoded byte size and digest. The rendition never grants media authorization. Asset identity, retained original and credit remain in the existing media records.

The optional `editorial_site_settings.search` projection stores approved Website search defaults after exact review and publish. Edition and draft payloads carry the optional defaults. Existing presentation JSON retains its compatible shape, and article SEO remains revision-owned.
