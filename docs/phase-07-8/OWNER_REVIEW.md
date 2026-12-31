# Owner checklist — Phase 07.8 manual acceptance

A practical manual review for Festus. Codex must adapt the routes to the final app, fill actual results only and give this to you after automated verification. This is not evidence yet.

## Before review
- Start only the already documented local environments. Main: http://localhost:3000; populated demo: http://127.0.0.1:3001. For representative UI use demo (read-only). Do not make edits or try destructive operations on main/demo. Ask Codex to give you the isolated Compose URL and disposable owner/editor credentials via its existing secure local workflow before testing publish, invite, withdraw or upload. No secrets in reports/chat or screenshots.
- Use actual Chrome/Edge on your Windows laptop. Record browser/version and screen/window width; optionally Firefox. For physical Android/iPhone, test only if local demo is intentionally reachable securely via already authorized setup. Do not open a firewall, proxy or internet tunnel just for review.
- Record date, route, device/browser/zoom/theme, what you tried, actual result or issue. A screenshot of UI is useful when it contains no sensitive data. Mark unavailable checks Pending.

## 1. Desktop and keyboard (10–15 min)
1. Open demo homepage. Compare the current approved layout, light/dark theme, image framing and nav. Press Tab from a fresh page. First relevant focus should expose skip link. Activate and confirm main reading content gets focus. Tab/Shift+Tab through navigation, open Knowledge Centre or other available disclosure with Enter/Space, traverse links, Escape and confirm focus returns where expected. No disappearing focus behind sticky header/trap.
2. Visit demo Match Analysis (/match-analysis), filter by real competition/season, clear filters and navigate pages; check labels, statuses, result count and current page. Visit actual Leagues, Competitions and Teams directory and one hub.
3. Open one standard, pre-match, post-match and long evergreen guide. Example guide /articles/demo-offside-one-pass-at-a-time; representative pre-match /articles/demo-harbour-athletic-v-westmere-the-space-behind-the-first-press. Check readability, table of contents if present, links, image crops/quality, captions and credits, meaningful focus, share copy and feedback. Visit Knowledge Centre (/knowledge), topic and series pages including page 2; compare Start reading and Previous/Next order. Check all article URL paths remain /articles/[slug].
4. Search with real and impossible search terms, use keyboard, check clear/no-result message; review footer and existing published institutional pages; visit a nonexistent slug and confirm useful not-found page.

## 2. Real browser zoom (5–10 min)
In actual browser settings use 100% then 200% zoom and 400% zoom. At nominal 1280px browser content width at 100%, 400% approximates 320 CSS px. Check an article, menu, filters, studio form and review/preview; all content/actions remain reachable, menus do not cut off, focused items not hidden, no page-wide two-axis scrolling except essential individually scrollable data table. Use normal browser zoom shortcuts/menu (Ctrl+plus/minus or Zoom, Ctrl+0 reset), not DevTools emulation alone. Test user text size or text spacing settings/override if available. Label actual method. 
## 3. Screen reader (10–20 min)
If installed, use Windows NVDA with a supported Chrome/Edge or Firefox combination; built-in Narrator is an available additional Windows alternative (state exactly what you use). Use your reader's usual heading/landmark/link/form navigation. Do not install software or change devices without approval. Screen-reader testing is not an automated axe check. 
- On homepage, hear page title, skip link, navigation and main landmarks; app's real link names and expanded/collapsed disclosure state, current page where appropriate.
- On guide, navigate headings and in-page contents; meaningful title/byline and contextual image description/figure; links identifiable, reading order logical.
- On Match Analysis/directory/search, field names, labels, selections and result/no-results status announced without repetition.
- In isolated Studio, hear sign-in and MFA fields with clear instructions and paste support (keep MFA on), validation errors, focus on first error or navigable summary; actual article editor toolbar and input, saved/pending status; Website review title, version description, cancel/publish actions and focus after cancel. Read actual accessible names/status, not exact expected phrases. Do not record or disclose secrets. If task cannot be completed with AT, mark Fail and describe how. If no AT is available, Pending.
- If macOS/iPhone VoiceOver or Android TalkBack available, repeat small reader set and report exact OS/browser/AT; not required to install/buy device right now, any untested target remains identified.

## 4. Physical phone/tablet (5–10 min)
On actual device if securely reachable, open demo. Use Safari on iOS / Chrome on Android if available; touch open header menu, navigate to guide, scroll, use TOC/search filters, rotate landscape and change text size, open competition and Knowledge Centre. Check menu/keyboard/controls don't overlap, portrait image crop and readability. Emulation separate from physical. If cannot connect, Pending and ask Codex to document safe setup later; don't expose the app or admin publicly.

## 5. Studio (10–15 min, isolated only for changes)
Read-only inspect Website search at /admin/site?module=search, /admin/site/diagnostics, /admin/articles and /admin/media on existing local app if authorized. Confirm indexing locked and metrics are local real findings with limitations. In Codex's isolated fixture, sign in with disposable owner/MFA and examine existing admin modules:
- Edit title suffix/tagline, save draft; preview desktop and mobile/theme; live unchanged. Review actual version and cancel; publish exact revision only in isolation; restore earlier edition as draft; pages separately published. 
- Create isolated draft/SEO field and image, intentionally invalid required field; check error summary link/first field, correction help, label and visible focus light/dark. Correct it, review and check workflow, media status. Never rely on a visible button as proof of server permission; Codex has isolated automated tests.
- Change browser width and zoom while menu/edit/review open. Verify names, action state and order, no scrolling traps. 
- Do not paste security codes, mail links/QR, tokens or account details into findings.

## Sign-off (record actual values)
| Check | Status (default) | Evidence/issue |
|---|---|---|
| Desktop visual and keyboard | Pending | |
| Reader, directories, Knowledge Centre, articles | Pending | |
| Native 200/400 zoom and text sizing/spacing | Pending | |
| Actual AT (specify browser/AT/version) | Pending | |
| Physical phone (specify model/browser) | Pending | |
| Studio and isolated review | Pending | |
| Image quality/contrast review | Pending | |
| Owner approval | Pending | Reviewer/date/explicit decision |

Return result summary and unresolved issues to ChatGPT/Codex. Mark pass only for performed checks; note blocked/unavailable combinations. No conformance certification or production indexing approval merely from this checklist. No Phase 08 before final Phase 07 acceptance decision.

## Release review links and fixture setup

- [Populated homepage](http://127.0.0.1:3001), [Competitions](http://127.0.0.1:3001/competitions), [Match Analysis](http://127.0.0.1:3001/match-analysis), [Knowledge Centre](http://127.0.0.1:3001/knowledge), [series page two](http://127.0.0.1:3001/series/reading-the-pitch?page=2) and [guide](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time).
- [Main empty reader](http://localhost:3000), [Studio sign-in](http://localhost:3000/admin/login), [Website search](http://localhost:3000/admin/site?module=search) and [owner diagnostics](http://localhost:3000/admin/site/diagnostics). Keep these running projects read-only for the review.
- Use the separate HTTPS Compose setup in [Deployment](../DEPLOYMENT.md) to test Studio changes. Choose a fresh Compose project name and separate ignored fixture directory, provision and migrate its database, seed the editorial and football definitions, then run `scripts/setup-browser.ts` within the isolated tools service. The proxy names `https://admin.identity.test` and `https://public.identity.test` are scoped to the Docker test network. The browser fixture reads its disposable invitations from that project's ignored files. Ask for an isolated interactive session if you need to perform human Studio tests.
- The [Phase 07.8 report](../PHASE_07_8_REPORT.md) and [issue register](../PHASE_07_8_ISSUES.md) distinguish demonstrated checks from this review sheet. The Pending rows above require your evidence.
