# Phase 07.8 — Required QA and acceptance matrix

Use this as a working test-plan, not a completed result sheet. Codex should copy/adapt IDs into its actual report and record each executed check with final release ID, engine/browser/OS/version, route/test role, dataset, viewport/theme, method, result (Pass/Fail/Pending/Not applicable), issue ID, and evidence link. Resolve actual equivalent route names from app source; do not invent missing endpoints. Keep historical suites as well as these targeted checks. Use synthetic fixtures/identities only in isolated Compose; main and demo read-only. 
Suggested tiers: **A** automated unit/integration/HTTP/browser checks; **K** keyboard/manual or browser automation with explicit focus assertions; **H** human in real browser/AT/device; **L** lab performance measured. Neither K automation nor narrow viewport substitutes for H. 
Baseline/final on same release-mode profiles; all required failures addressed or explicitly open; no unexecuted pass.

## 1. Public reader processes
| ID | Process | Reproduce and verify | Tier |
|---|---|---|---|
| PUB-01 | Entry and skip | From fresh page Tab, focused skip link visible; activate and focus meaningful main content; normal header/footer landmarks, document title, current nav; no duplicate focusables | A/K/H |
| PUB-02 | Navigation | Desktop disclosure, mobile menu; keyboard open, Tab into links, Shift+Tab, Escape/close and correct focus return, leave without trap; no hidden focus targets; actual link paths and no hover-only; touch tap, no overlay blocks content; JS-free essential navigation | A/K/H |
| PUB-03 | Theme and layout | Light/dark/system, actual approved palettes, contrast and focus on links/buttons/inputs/error states; theme state named, no layout shift or clipped sticky element; reduced motion/forced colors | A/K/H |
| PUB-04 | Homepage | Demo populated features and real headings/cards/links; main empty state; inherited and approved custom module, empty menu and hidden sections isolated, no fake content; correct image/alt/credit and fallback | A/K/H |
| PUB-05 | Latest/categories | Server-rendered canonical links, filters keyboard labels, valid paging, back/forward, no results and clear filters, page current, selected state and status message; duplicate/tracking query normalization, page 2 not canonical to page 1 | A/K |
| PUB-06 | Match analysis | Pre/post archives and filters, team/competition/season/date status, fixture context, stable existing alias/ID, published article canonical; status words not color alone, filter/no-results/pager | A/K/H |
| PUB-07 | Football directories/hubs | Leagues/competitions/teams directory and hubs, long entity names, season links and section nav, curated references and empty/missing, keyboard search, 320px overflow and no script | A/K |
| PUB-08 | Knowledge Centre | All 4 educational categories, topic/series dirs and detail, filters, real eligible picks, Start reading from page 2 still first, next/prev in true order, visible heading navigation and accessible page current/links | A/K/H |
| PUB-09 | Standard article | H1, byline/dates and body hierarchy, alt/caption, reading/list/table semantics, responsive hero, no broken image, share result/published canonical, related not self/draft, wide table region only if necessary | A/K/H |
| PUB-10 | Pre/post article | Both fixture-bound layouts preserve exact published data and editorial title, statuses readable, long team names wrap, fixture dates and links, image fallback and share/canonical independently | A/K |
| PUB-11 | Evergreen article | In-page contents disclosure if implemented, target heading not covered by sticky header, meaningful labels, long/short/missing body elements, accessible image and figure, browser back/forward; no script reading | A/K/H |
| PUB-12 | Search and error | Labelled search, search noindex, result count status and no results, normalized query, invalid input and 404 proper status, public withdrawn/private URLs unavailable, safe return link | A/K |
| PUB-13 | Institutional | Only independent published text visible; linked published pages resolve and not-published unavailable; footer disclosure and links at narrow width; no fake legal text | A/K |
| PUB-14 | XML/feed/health | Actual content types/status, escaped parseable sitemap/RSS, expected eligible counts and exact origin, no private path, main/demo local disallow + noindex, health available | A |
| PUB-15 | Real devices | Desktop native browser zoom 100/200/400%, equivalent 320 CSS px; text spacing/resizing; actual Android/iOS touch/rotation/keyboard where available; screen reader announcements | H |
| PUB-16 | Images/network | SSR srcset/sizes/currentSrc AVIF or WebP fallback, actual dimensions/DPR, visible image quality on phone/desktop, no horizontal scroll/duplicate LCP request; image failed/network slow returns useful content | A/K/L/H |

## 2. Authenticated and publication workflows (isolated only)
Use existing role names/permissions from repository; at minimum owner, authorized editor/media staff and least-privileged/unauthorized. Never expose tokens, seeds, recovery codes or other private values in screenshots or logs. 
| ID | Process | Reproduce and verify | Tier |
|---|---|---|---|
| ADM-01 | Entry/role guard | Anonymous/staff wrong role blocked on direct route and endpoint, permitted role permitted; correct admin host vs public host and redirect/status; private no-store; clear denied state | A/K |
| ADM-02 | Auth setup | Isolated invitation/email verify, auth password/autofill/paste, MFA enroll and challenge/recovery/expiry/revoke, disabled before hydration and while request in flight, keyboard forms/errors and paste code, no MFA bypass or double submit | A/K/H |
| ADM-03 | Shell | Sidebar/drawer/mobile menu, nav current, breadcrumbs, search/filter/pager, profile/theme/login/logout, long labels and short height, focus restoration and no invisible duplicate controls | A/K/H |
| ADM-04 | Identity | Staff directory sort/filter/pagination, account/profile, invites/resend/revoke, role/custom-role and permission guard, owner protection, suspend/session revoke, audit view without sensitive values, actual error/status labels | A/K |
| ADM-05 | Article editing | Create isolated draft; text and keyboard toolbar/contenteditable, cover/media picker, metadata/credit, author/category/topic/series/fixture, auto-save and status/errors, undo, revisions, conflict two sessions, narrow device/zoom reflow | A/K/H |
| ADM-06 | Review/publish | Assignment/current review version, approve/request changes, scheduled and worker, publish exact reviewed edition, stale version/concurrent race denied; no live change from saved draft; withdraw and restore/review as defined; accessible actions | A/K/H |
| ADM-07 | Taxonomy/football | Actual categories/authors/topic/series/team/competition/season/membership/fixture/placement routes and pickers, permissions, ordering and archived/hidden states, stable ID/alias, long names and empty states | A/K |
| ADM-08 | Media | File input alternative to drag-only, upload validation and preview, alt/credit, dimensions/status/authorized retry, keyboard picker/cancel/focus, permission on originals; no public access toggle | A/K/H |
| ADM-09 | Website modules | Branding/nav/home/Knowledge/directories/footer actual modules, inherited/custom selections and keyboard reorder focus/status, validation summary, dark error contrast, no new live setting until review | A/K |
| ADM-10 | Website publish | Save exact draft, private preview iframe/title and full tab, owner/session/host gate, cancel review leaves live unchanged, publish exact version, stale conflict, immutable history and restore as draft; modal/inline focus as implemented | A/K/H |
| ADM-11 | Institution | Independently save/preview/publish/withdraw, link configuration cannot publish page; no leaked private preview, valid existing content and readable editor error states | A/K |
| ADM-12 | SEO settings | Local indexing lock read-only, draft default title/description/image and exact publication, article SEO preview and published title unchanged until authorized edition, no arbitrary override | A/K |
| ADM-13 | Diagnostics | Actual bounded scope, count/filter/page actions, meaningful findings and empty/error, authorized access only, no unscanned content falsely passed or actual orphan claims, no outbound network | A/K |
| ADM-14 | Failures & mobile | Isolated stale revision, invalid field(s), saved vs pending, network error and session expiry safely recover; 320px/short landscape/200–400 zoom with sticky tooling, focus and text spacing | A/K/H |
| ADM-15 | AT | Actual screen reader complete sign-in+MFA, error recovery, rich text, selection, review+cancel/publish in disposable isolate; log sanitized meaningful announcements and keyboard results | H |

## 3. Security, SEO and media edge cases
| ID | Test | Required evidence | Tier |
|---|---|---|---|
| SEC-01 | Origins and authority | Host/forwarded host and wrong-origin attempts; configured canonicals; dedicated HTTPS host/path rejects bypass, auth session/cookie boundary, no leaking private SSR/metadata; CSRF reject mutation | A |
| SEC-02 | Permissions | Each protected state transition rechecks session/MFA/role and current version; owner guard, article/media scoped permission, preview and diagnostics direct unauthorized endpoints denied; permission regression matrices | A |
| SEC-03 | Live immutability | Article and Website draft save/review/restore unchanged live HTML/metadata/media/feed; exact publication and withdrawal; worker retry and duplicate action safe; pages separate; old writer disabled on rollback | A |
| SEC-04 | Content injection | Benign hostile local fixture string escaped in HTML, Tiptap sanitization, JSON-LD closing script, XML escaping, unsafe link/redirect blocked, CSP unchanged | A |
| SEO-01 | Canonicals/metadata | All layouts one canonical /articles/[slug], actual origin, old known slug redirect, normalized query/pagination, excluded search/facets, true 404, source+DOM parity, no private metadata | A |
| SEO-02 | Launch policy | Runtime robots locked main/demo; isolated production-like configured HTTPS origin matches explicit opt-in with crawlable eligible public assets; mismatched/invalid/absent origin or local mode fails closed; admin disallow and noindex | A |
| SEO-03 | XML and schema | Local inventory count vs canonical eligible projection; bounded GET sample/all if current 124 URLs fit cap; uniqueness/dedup, lastmod/revision chronology, small shard limit test, RSS, schema truthful date/author/publisher/image and visible bread crumbs; unknown missing optional data safe | A |
| SEO-04 | Diagnostics | Verify newest 200 and bounded collection limits, explicit scope and actual eligible counts; reachable through SSR link graph sample, no incoming editorial link vs unknown or potential orphan; cap/truncation; no external links fetched or private enumeration | A |
| MED-01 | Generate | Actual manifest dimensions/MIME/bytes/SHA, no upscale and safe orientation/transparency; corrupted/oversized input rejection, worker lease/concurrency/retry interruption, idempotent batch, baseline fallback; sample read verify stored bytes | A |
| MED-02 | Access | Draft/private/scheduled denial, live public eligible variant GET/HEAD/conditional, shared eligible ref survives one removal, last ref withdrawn denies even validator/Range/legacy path, no public originals; logo/site selection doesn't grant; optimizer disabled | A |
| MED-03 | Cache/host | no-store/private; authorization before 304, Range policy, wrong host/auth role/preview iframe same-origin; malformed path/format width; no cross-environment or shared cache; replay after withdraw denied on new request | A |
| MED-04 | Quality | Source/fallback vs new encoded actual dimensions; image plate crops, fine texture, credit/captions, no image and missing optional variant, consumer visual review | A/H/L |

## 4. Accessibility criterion coverage checklist
Map all applicable WCAG 2.2 A/AA success criteria using current normative text; this differential checklist highlights high-risk criteria, not an exhaustive certification. Add every assessed criterion and N/A reason in final report; include complete processes.
| Criterion(s) | Examine |
|---|---|
| 1.1.1, 1.3.1–1.3.3, 1.3.5 | Contextual alt/decorative, structure and relationships, reading order and non-sensory instructions, input purpose |
| 1.2.x as applicable | Actual audio/video/embedded media; captions, audio alternative and control when present; N/A reason if absent, no arbitrary new media |
| 1.4.1–1.4.5, 1.4.10–1.4.13 | Non-color alone, actual text/nontext contrast, text resize, reflow, user text spacing, hover/focus content behavior |
| 2.1.1, 2.1.2, 2.1.4 | Keyboard all real operations, no traps, character shortcuts |
| 2.2.1, 2.2.2, 2.3.1 | Timeouts/pause and motion/flashes as applicable; preserve justified security conditions |
| 2.4.1–2.4.7, 2.4.11 | Skip blocks, title, focus sequence, link purpose, ways to navigate, labels/headings, visible/non-obscured focus |
| 2.5.1–2.5.4, 2.5.7–2.5.8 | Pointer/gesture, cancel, label-in-name, motion, non-drag alternative, target size or exceptions |
| 3.1.1–3.1.2, 3.2.1–3.2.4, 3.2.6 | Language, consistent predictable nav and components/help if applicable, no surprise focus/input context change |
| 3.3.1–3.3.4, 3.3.7–3.3.8 | Error identification, instructions, suggestions, error prevention applicable, redundant entry, authentication assistance without weakening MFA |
| 4.1.2–4.1.3 | Name/role/value, status messages, controls and live region |

## 5. Browser/viewport test selection
| Group | Minimum |
|---|---|
| Chromium final full | Existing 294 populated reader cases (actual existing scope) + 4 foundation + 17 isolated HTTPS and new targeted tests; unit/integration separately; all 320/390/768/1024/1440/1920 actual meaningful coverage; light/dark/system |
| Firefox Playwright | Representative PUB-01/02/05/06/08/09/11/12/16, ADM-01/02/03/05/06/08/10/12/14; desktop and phone layouts, key focus/labels; adapt support if engine unavailable, report exact missing |
| WebKit Playwright | Same representative subset, AVIF fallback, clipboard native fallback, viewport and scroll, menu/review/auth, keyboard; do not assert Linux WebKit = Safari |
| Manual real browsers | Windows Edge/Chrome and Firefox if available; 100/200/400% native zoom, keyboard+text spacing, AT combinations; real Android/iOS if reachable and authorized |
| States | Public populated and empty, loading/error/no image; Studio owner and lesser-role, invalid fields, stale conflicts, pending/hydration, review confirmation, draft/live/withdrawn, preview; default and palette variants, narrow landscape |
| No-script | Public reader and anchor/menu essential browse, index metadata and actual HTML; JS-required admin not claimed supported |
| Lab | 11 prior routes paired baseline/final; five cold samples per build/profile targeted candidate regressions; 3 cold samples other core + warm, actual Lighthouse when available, trace, measured LCP/CLS/TBT or explicitly named proxy; no field claims |

## 6. Release gate form (fill actual result)
| Gate | Evidence required | Result (default) |
|---|---|---|
| Full final build, type/lint, unit, DB, integration, browser | Final image IDs, scripts/counts/logs/retries, full regression plus added tests | Pending |
| Automated/keyboard WCAG checks | Criteria/rules/state scope, issues remediated, exact retests | Pending |
| Actual human assistive technology | Reviewer, browser/AT, route/action/announcement, issue/retest | Pending |
| Native zoom/physical/real browser | Real reviewer and combination, route/viewport/zoom/device outcome | Pending |
| SEO/media/auth safety | Isolated locked/launch, private guards, XML and canonical, manifest/retry/revocation cases | Pending |
| Performance/quality | Reproducible baseline/final report, candidate investigations and actual visual quality review | Pending |
| Data/rollback | Original volumes/settings/accounts/editions/source identities, separate env, final health, safe read rollback | Pending |
| Owner visual approval | Explicit recorded user acceptance date/limitations, not inferred from test run | Pending |

Only close Phase 07 when gates required by actual product acceptance met and owner approves. Pending manual checks are not failures invented by assumption, but cannot count as passes. Record an explicit owner decision for any nonblocking limitation, never conceal known A/AA failures. Local acceptance is not production launch or certification. 
