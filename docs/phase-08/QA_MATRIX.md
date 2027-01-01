# Phase 08 verification matrix

This is a template, not results. Use actual current routes and supported query keys (examples are not route mandates). Add actual sample URL, mode, fixture, expected vs observed, evidence path, release ID, status Pass/Fail/Pending/NA + reason. Map prior 07.7/08 tests to gates before implementing; run missing and relevant current-release cases. Local originals read-only; all publish, invalid input or role changes isolated.

## A. Canonical and crawl inventory

| ID | Representative family | Expected checks |
|---|---|---|
| R01 | Home (/), latest | 200 real SSR body, single configured canonical, meaningful title/description, visible headings/links, WebSite/Organization facts if applicable; empty main noindex. |
| R02 | Standard editorial article, pre-match, post-match, guide | 200 same /articles/[slug], live title/author/date/cover, schema type matches visible content, valid share/related/breadcrumb/OG URLs, no private references. |
| R03 | Category generic and dedicated archives, analysis split | Compare actual equivalent vs distinct route scope; known duplicate normalization, genuinely distinct self canonical; SSR links. |
| R04 | Leagues, Competitions, Teams, one each populated detail/hub and section | Correct published projection, no duplicate league model, sensible self/variant canonical, no empty index; filter states, season links. |
| R05 | Knowledge, topic, educational archives, series page 1 and 2 | Actual archive pages, clean self canonical, page 2 starts/previous/next follow editorial order, topic links. |
| R06 | Author, glossary if implemented, institutional pages, HTML sitemap | Current public info only, auth/private excluded, no fabricated page or author, real accessible groups and normal links; exclude utility/thin per policy. |
| R07 | Search, facet/filter, sorting, tracking, page=1 | Usable, noindex where intended, correct normalized canonical/query semantics; no reflection/cross-host. |
| R08 | Clean paging page 2+, invalid/huge/duplicate page inputs, out-of-range | Separate canonical and meaningful body for valid pages; bounded input, deterministic errors/policy, no infinite crawl/soft-404. |
| R09 | Unknown article/hub, nonpublic, nonexistent page | True status 404 (or documented 410 tombstone), no disclosure, valid unavailable page. |
| R10 | Auth/admin/private preview | Access/host guard, no sitemap/RSS, noindex and private/no-store, wrong host denies. |
| R11 | robots, XML sitemap and children, RSS | Parse XML and validate host, content type, duplicate/escaping/canonical/status/eligibility, real lastmod or omit; stable GUID; locked originals not advertising. |

Run locked main + demo, valid isolated launch and mismatched/invalid isolated launch. Verify source and headers on genuine HTTP requests, compare normalized absolute URL including root equivalence. For actual eligible routes in local inventory traverse allowed local SSR anchors with caps starting home. Count scan and reachability, exclusions, unknowns, link errors, aliases and potential orphans within sample. Never claim unscanned pages unreachable. Test after restart and exact settings publication in isolated fixture. Confirm effective production eligibility only in isolated valid mode; separate from local intended-indexability inventory.

## B. Publication and redirect scenario (single article fixture A/B/C)

| ID | Action / check | Required observation |
|---|---|---|
| L01 | Draft A, approved/future still not due | 404/unavailable public URL; no metadata, sitemap, RSS, schema or public derivative grant. |
| L02 | Publish reviewed A | Actual 200, canonical A; public fields only; stable ID, original published date. |
| L03 | Save B slug + new SEO/title in draft | A still 200 previous published revision; B not publicly accessible; no changed public head or OG. |
| L04 | Publish B exactly approved | A 301/308 at raw HTTP, Location normalized current B, GET and HEAD; B 200; no alias listed in current sitemap/feed. Same article ID/GUID. |
| L05 | Publish C | A and B each direct redirect to C; links/share/graph now C. No self, loop, chain or leaked user input. Restart repeat. |
| L06 | Try stale publish and slug collision concurrent, current and historical | Clear reject/atomic integrity; no reassignment to different article; no partially changed redirect or index. |
| L07 | Restore old edition as draft, publish if supported | Live unchanged until exact reviewed publish; if previous slug reused by same article supported, history collapsed safely; otherwise current documented rejection. |
| L08 | Withdraw/unpublish current | C and aliases unavailable; no private Location, metadata, RSS/XML, conditional media leak. No redirect homepage. |
| L09 | Republish exact eligible edition | Correct live route and historic aliases restored as policy; stable IDs, no pending version leak. |
| L10 | Encoded/malformed/control/path slug, invalid or external target, case/trailing slash/query, wrong Host/header, unsupported method | Bounded validation/normalization, no unsafe redirect/authority/host bypass, meaningful error, private data protected. |
| L11 | Public but noindex edition | Access and eligible alias may remain, no search-indexable sitemap entry in launch; distinguish public grant vs indexing. |
| L12 | Two different editions, repeated and concurrent requests | Source/query isolation, private editor data never cached publicly; no shared stale revocable redirect or media response. |

Use test-admin actions normally with disposable roles, not mutation of main/demo. Check no-follow raw status, Location normalized, hops and final GET/HEAD; source metadata/graph plus XML/RSS after transitions, direct media eligibility. Capture only synthetic data.

## C. Discovery and XML scale

| ID | Test | Required observation |
|---|---|---|
| D01 | Isolated published fixture >2 pagination boundaries, ties, archive and series | SSR anchors to all expected IDs across stable snapshot with no duplicates/missing; order and self canonical; filter/pager preservation and correct Start reading. |
| D02 | Unpublish/publish at page boundary, final page out of range | Correct counts and stable order, no private leak/no stale page; bounded handling. |
| D03 | Query input huge, malformed/unknown/duplicate/negative | Reject or bounded documented normalization, no unbounded DB work/redirect recursion; no index explosion. |
| D04 | Sitemap shard small test threshold plus real limits validation | Exactly eligible canonical IDs once, index and children well formed, sufficient size bounds, correct lastmod, unknown shard proper status. |
| D05 | RSS before/after rename/update/withdraw, Unicode and benign XML/JSON punctuation | Correct stable ID, canonical, dates, only eligible facts; parser success, no unsafe markup. |
| D06 | Local link crawl beyond first page + bounded Studio modeled diagnostics | Real capped discovery and scope counts, no outbound requests, no false actual indexing claims. |
| D07 | SEO draft/Website fallback/page publishing and restore | Current immutable public source only; nonpublic asset cannot become public from SEO fallback. |

## D. Security review (test existing first; fill gaps)

| ID | Evidence focus | Expected |
|---|---|---|
| S01 | Anonymous/no-MFA/invite/reset/session-expired/revoked/suspended | Auth/authorization denied appropriately; rate limits; no sensitive log. |
| S02 | Different roles, resource IDs and assignment, protected APIs directly | Server denies unauthorized access/action; owner cannot be locked out; audit safe. |
| S03 | Invalid/missing origin, wrong host, forwarded authority; actual HTTPS | CSRF/host separation and validated canonical; secure host-only cookies; no TLS bypass. |
| S04 | Direct publish, concurrent stale version, worker replay | Exact review version, permission and transactional consistency; no unauthorized live revision. |
| S05 | Benign hostile inputs in text/links/JSON/XML/search, validation/limits | Safe output, parameterized queries, no arbitrary remote fetch, private metadata absent. |
| S06 | Preview/admin and errors/redirects/assets headers | CSP/no-store/noindex/other intended headers; no cache leak or unexpected origin. |
| S07 | Protected media private/current/withdrawn/shared/archived, old variant, conditional HEAD/range/optimizer | Gate before cache/304, no last-grant bypass, legitimate shared access remains; corrupt/unsupported safe fallback/denial. |
| S08 | Actual installed dependency path and audits, minimatch advisory | Compatible patch if needed, full and production audit actual results documented; clean lock reproducible; no suppressed findings. |
| S09 | Config/secrets, role grants, service exposure, worker/logs | Server-only secrets, no hardcoded defaults or public DB/storage, least privilege and sanitized logs; deploy-only validation pending. |

Map controls to source, prior and final tests, residual risk and exact evidence. ASVS is reference framework only, no formal security certification. Use separate HTTPS project, no external scans or real credentials.

## E. Regression and final release gate

| ID | Gate |
|---|---|
| G01 | Current build app/worker, compose, audit:types/typecheck, lint, unit, db schema drift, integration; actual results. |
| G02 | Current isolated HTTPS full suite with new scenarios, no lowered assertions; main health/foundation. |
| G03 | 294 prior reader + 142 prior targeted browser checks or justified updated coverage; changed route/responsive/keyboard/axe both themes. |
| G04 | Fair matched lab evidence for relevant routes if changed; actual Lighthouse scores/median/range and methodology; no field metric claims. |
| G05 | Owner manual evidence as available; verify actual new/modified routes, no invented screen reader/physical-device result. |
| G06 | Pre/post release separate original DB/media volumes and current contents fingerprint, correct image IDs, noindex and health; safe rollback. |
| G07 | All P0/P1 closed; other risks clear, accurate dependency status, role/security gaps reported, no indexing/launch/partner action. |
| G08 | Report and source updates; await explicit Phase 08 acceptance. |

Historical counts (40 unit/84 integration/18 HTTPS/4 foundation/294/142) are baseline not substitute for current tests. Use existing scripts and actual results. Fail, blocked, skipped and inherited evidence all distinguished.
