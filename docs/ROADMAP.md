# Roadmap and phase gates

Current authorization: Phase 06 football entities and content placement, explicitly requested in the user's Phase 06 attachment and subsequent continuation. Preserve Phases 01–05; stop after Phase 06. No public pages, live integration or external deployment is authorized. See PHASE_06_REPORT and PROGRESS for current evidence. Earlier authorization statements below are historical.

Phase 04 authorization: the latest user attachment explicitly accepts Phases 01–03 and requests the editorial CMS/media library only. It supersedes historical waiting statements below. Current implementation and exact verification status are in [PHASE_04_REPORT](PHASE_04_REPORT.md) and PROGRESS. Authenticated draft previews are implemented now; publishing workflow, scheduling/worker and public visibility remain Phase 05 or later. Phase 05 requires separate authorization; do not auto-advance.

Work one phase at a time, record evidence in PROGRESS and stop for user review. Phases may be split into smaller tasks, never silently skipped. Phase numbers here are authoritative for this starter pack.

| Phase | Deliverable / gate |
|---|---|
| 01 Foundation | Repo scaffolding, TypeScript Next App Router, local Docker app + PostgreSQL, env, design tokens, minimal public shell, health endpoint, lint/typecheck/unit/build/smoke, docs. No real CMS/auth yet. |
| 02 Identity & database | Drizzle migrations and Better Auth, secure owner bootstrap, staff roles/guards, independent DB/audit foundations; configurable admin/public origins, local path versus production host routing, restricted host-only sessions, CSRF/auth boundaries and privileged MFA foundations. Automated host/auth/cookie/role/MFA denial tests, including isolated production-like origins. |
| 03 Admin design | Independent responsive admin layout, navigation, real overview, common tables/forms/states; protected clean subdomain URLs and local `/admin`, accessible login/MFA workflows, no public ads/marketing, per-surface policies and admin E2E tests. |
| 04 Editorial & media | Category/tag/author/topic/series managers, article editor, structured content, local storage, revisions, source credits, Markdown/tables, autosave, search/filter/bulk actions. |
| 05 Publishing | Review/approval/scheduling worker, public/private revision visibility, preview, email local capture if needed, audit and publication tests. |
| 06 Football entities & placement | Competitions (leagues unified), seasons, teams, fixtures, per-entity sections/primary About, series/topic memberships, placement preview and overrides. |
| 07 Public platform | Home, articles, categories, league/competition/team hubs, Knowledge Centre, glossary, series, search, footer/navigation/pages, configurable sections, RSS, newsletter consent if implemented. |
| 08 SEO & quality | Metadata, canonical routes, sitemaps, redirects, pagination, schema, performance, responsive and manual/automated accessibility, security review. |
| 09 Partner integration | Media batch lookup, mock fixture discovery, mapping, failure tests; separately authorized GreenBall360 integration only after verifying its live contract. |
| 10 Launch readiness | Complete content and real policies, security/permissions audit, required privileged MFA enforcement, admin/public host-cookie-CSRF/CSP/rate-limit isolation, backup/restore, production Docker/CI and operational runbook; no live deployment without permission. |
| 11 VPS staging & production | Provision only after user approval; verify Nginx/Caddy dedicated-host routing, clean admin URLs, spoofed/wrong-host and direct-upstream denial, TLS/cookie isolation, email, monitoring, rollback and live integration. Public indexing and analytics then measured; admin remains noindex. |
| 12 Growth | Original content publishing, compliant monetization, optional licensed data/features after demand and feasibility. |

Phase 01 is the only authorized implementation once the initial prompt is submitted. Foundation may record a dependency or tooling blocker rather than invent success. No need to finish all modules before the first smoke test.

Subsequent authorization: the user's Phase 02 attachment explicitly accepted Phase 01 and requested identity/database implementation, including minimal authentication/MFA screens and Mailpit now. That request overrides earlier documentation-only timing, without authorizing a full Phase 03 dashboard or later modules. Phase 02 implementation/results are recorded in PROGRESS and PHASE_02_REPORT; Phase 03 still requires separate review/instruction.

Phase 03 authorization: the subsequent user attachment explicitly requests the modern administrative shell and complete identity-management interfaces. This supersedes the earlier Phase 03 waiting status. Implement only overview, staff/invitations/roles, audit and own-account/security interfaces using existing identity services. No editorial, media, football, website-builder, audience or integration module is authorized. Preserve the Phase 01/02 reports as historical evidence. Phase 04 requires separate authorization after Phase 03 review.

Administrative origin requirements were added by the user after Phase 01 as a documentation-only update. They expand the future phase gates above without authorizing Phase 02 or changing the completed foundation. ARCHITECTURE owns the environment/path contract; SEO_QUALITY contains the detailed test allocation. No service split or production proxy implementation is requested now.

Phase 05 authorization: the latest user attachment accepts Phases 01–04 and explicitly authorizes editorial workflow/publishing. It supersedes historical waiting statements above. Phase 05 adds immutable public editions, review, tasks, scheduling worker, calendar and notifications; no public pages or football entities. Current evidence is in PHASE_05_REPORT/PROGRESS. Stop after Phase 05; Phase 06 is the next separately authorized phase.

The owner reported completion of the Phase 07 checklist in the Phase 08 authorization. The [Phase 07.8 report](PHASE_07_8_REPORT.md) preserves the original engineering and manual evidence. The current checkpoint is Phase 08, a bounded final technical audit and gap closure. Phase 09 requires explicit Phase 08 acceptance and separate authorization.
