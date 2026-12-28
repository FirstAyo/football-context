# AGENTS.md — Football Context (working name)

## Mission and non-negotiables
Build an independent, original football media and knowledge platform: follow football, understand football, learn football. Football Context is a provisional display name, not an immutable domain or identifier. No existing GreenBall360 articles, images, accounts, data or code are to be migrated. Its existing site remains intact. Integrate only through documented, optional APIs; never access its database or modify its repository without a separate explicit task. No wagering, odds, bookmaker promotions or prediction/reward system on this platform. Never hide content or relationships to obtain ad approval.

## Working rules
- Before changing code, read `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and the relevant specification(s) below. Honor scoped AGENTS.md files. User-confirmed requirements outrank provisional implementation defaults; do not silently change them.
- Work on the explicitly requested phase only. Inspect existing files and git status first, preserve user changes and documentation. Plan briefly, implement, run relevant tests, document actual results. Do not auto-advance phases or claim unrun checks passed.
- Do not deploy, push, alter external services, touch GreenBall360, execute destructive commands or delete persistent Docker volumes without explicit permission. Never use production credentials or production data in local tests.
- Prefer simple modular design, TypeScript strict mode, server-side business logic, validated input, explicit error handling, small reusable components, parameterized database access and dependency lockfiles. Avoid unnecessary packages, abstractions and placeholders masquerading as features.
- Document significant choices in DECISIONS; update PROGRESS with changed paths, commands, pass/fail/not-run checks, blockers, remaining tasks and next recommended phase. Keep instructions reproducible on Windows PowerShell and Linux. Never write secret values to docs/logs/git.

## Architecture baseline
Next.js App Router + TypeScript, Tailwind CSS, shadcn/ui primitives where useful, Lucide, PostgreSQL, Drizzle ORM/migrations, Better Auth, TipTap, Zod. Docker Desktop/Compose locally; self-host on a Linux VPS with Docker Compose and a reverse proxy later. No Vercel or Supabase dependency. Use one modular application, separate worker only when needed, independent database/auth/storage, S3-compatible storage adapter, local email capture. Prefer stable supported compatible versions; verify official docs, pin versions and lockfiles. No cloud-specific runtime assumptions. Use configurable site name, public origin, ports, media provider and integration settings; avoid hardcoded live URLs.

## Administrative host boundary
- User-confirmed target: one modular Next.js application initially, with independent public/admin layouts; production admin uses a configurable dedicated origin with clean URLs, while local development uses `http://localhost:3000/admin` (port configurable). No production hostname or working brand may be hardcoded. See ARCHITECTURE for the origin/path contract and phased implementation; implement only the phase explicitly authorized by the user's current task.
- Validate separate `PUBLIC_ORIGIN` and `ADMIN_ORIGIN` environment configuration. Nginx or Caddy routes approved production hosts; the application independently rejects unknown/wrong hosts and public-host requests for admin pages, auth and privileged endpoints, including direct internal paths and framework request variants. Trust forwarded authority only from the controlled proxy, never arbitrary request headers. Host routing is not authentication.
- Better Auth must use the explicit admin base URL/trusted origins, host-only secure administrative cookies without a Domain attribute or cross-subdomain sharing, server-side session/role/ownership checks, CSRF and redirect validation. Public-origin scripts and public auth must never consume administrative sessions. Local shared-origin cookie limitations must be documented and separately tested with distinct origins before production.
- Admin pages remain noindex, private/uncached, free of public advertising/marketing scripts, with independently configurable headers/CSP and rate limits. Provide privileged MFA support with Phase 02 identity foundations, enforce it for privileged production use before launch, and test hostname/authentication/authorization boundaries as specified in SEO_QUALITY and ROADMAP. Keep modules separable for future independent public/admin deployment; do not split services prematurely.

## Product and content rules
Nine seed categories: Football News, Transfer News, Match Analysis, Injury Updates, Squad Analysis, Football Explained, Competition Guides, Football Tactics, Football History & Records. Editable, not hardcoded enums. An article has one stable canonical URL and one primary category; optional many-to-many teams, competitions, tags, knowledge topics and series; fixture associations when relevant. A competition is a unified entity (including leagues), not a duplicate category. Per-competition section placement, suggestions with manual overrides, preview of destinations, primary About/analysis selection and curated featured placements. Public hubs use original summaries and links to a single article, not replicated article bodies. See PRD and DATA_MODEL.

## Quality gates
- Public site: server-rendered meaningful content, crawlable links/pagination, valid metadata and structured data, no draft/empty-hub indexing, no duplicate routes, optimized media and minimal client JS. Lighthouse target 95+ per category on representative ad-free pages (not a guarantee); WCAG 2.2 AA target with manual and automated verification.
- Admin: responsive, accessible, consistent design, real persisted actions, honest empty/loading/error/success states, no fake analytics, guarded routes and server-side role checks. Public forms and internal tools must validate permissions and payloads on server.
- Security: least privilege, no secrets in client bundles, sanitized rich text, safe uploads, secure sessions, bounded API requests, safe URLs and protected backups. Do not weaken controls just to pass tests.
- Testing: unit, integration, Playwright E2E as appropriate; accessibility checks; production build and Docker smoke tests; report exact outcomes. Test denied operations and failure paths, not just happy paths.

## Specifications
- `docs/PRD.md`: launch product, navigation, publishing and CMS requirements.
- `docs/ARCHITECTURE.md`: boundaries, stack and runtime.
- `docs/DATA_MODEL.md`: conceptual relational model and integrity rules.
- `docs/DESIGN_SYSTEM.md`: public/admin design and accessibility.
- `docs/INTEGRATION.md`: verified audit findings, draft contract and integration guardrails.
- `docs/SEO_QUALITY.md`: search, performance, security and test gates.
- `docs/DEPLOYMENT.md`: Docker local and future VPS plan.
- `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`: phase gates, work log, decision record.
- `prompts/01-foundation.md`: only the first implementation task.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Implemented Phase 06 domain rules

Football services live in `src/server/football`; article-owned associations are revisioned and immutable on publication. Hub configuration/curation is separate live authority: require placement permission for effective public configuration, preserve current primary when preparing a draft, and activate only the reviewed exact version. Never seed factual football entities or infer historical memberships. Alias namespaces are deployment-specific; no live external requests are authorized by their existence. Public football reads remain internal server contracts until a separately authorized public phase. See PHASE_06_REPORT for actual evidence and limitations; do not auto-advance.
