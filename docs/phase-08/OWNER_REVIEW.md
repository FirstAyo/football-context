# Owner review — Phase 08

Festus, the prior Phase 07 UI is approved. This is a short final technical quality review, not another full visual assessment. Estimated 10–15 minutes after Codex implements and reports, plus any outstanding human test specific to a change.

## What to inspect
- [ ] Open populated demo http://127.0.0.1:3001 and main http://localhost:3000; same familiar design, both healthy and main's original data intact.
- [ ] Open a public article and verify current /articles/[slug] address, correct headline, images/byline, share and related links. Review actual old-slug example from Codex's separate test data in its report; do not rename live local articles to test this.
- [ ] Open populated Latest, Match Analysis, a competition, Knowledge Centre and a series. Try page 2 and normal next/previous links where available. Verify no missing/duplicated cards during stable browsing; search/filter states still useful.
- [ ] Inspect HTML sitemap if newly added using actual URL supplied by Codex; groups and links are useful, no broken routes. No redesign.
- [ ] Open demo /robots.txt, /sitemap.xml and /rss.xml; Codex confirms local noindex response headers and robots disallow-all, XML inventory for local checks only. Do not request live indexing.
- [ ] Open existing Studio search settings /admin/site?module=search and diagnostics /admin/site/diagnostics read-only as authorized; existing workflow and deployment lock remain; diagnostics accurately describes scope. No production data or credentials.
- [ ] If Codex changed an interaction or utility surface, visually check narrow/wide, light/dark, keyboard and native zoom; actual AT/physical check where available, record exact method. The Phase 07 acceptance remains recorded, not a reason to invent details for unperformed tests. All admin changes or publish tests only in isolated disposable session.

## Codex evidence to check
- [ ] Phase 08 report contains actual no-follow redirect status/Location, alias chain/withdrawal, pagination, true unavailable status, metadata/schema/XML and local index-lock evidence.
- [ ] Dependency advisory actually resolved if outstanding, current full/production audits recorded; no unsafe forced package upgrade.
- [ ] Security review documents tested roles/denials, host/origin, protected media/cache and limits; no unqualified compliance claims.
- [ ] Build/types/lint and all required final regression gates passed on current image; failures/retries/skips honestly reported.
- [ ] Performance no material regression and remaining 201ms prior lab observation accurately scoped; no field score claimed.
- [ ] Original main/demo stores, records, accounts, settings and media preserved, both same final release, noindex; no VPS/GreenBall360 or external action.

Mark only observed checks complete; put blocked or pending checks, evidence, and notes in report. Recheck fixes if issues found. Send result and report to ChatGPT. Accept Phase 08 explicitly only when local blocking issues are closed and remaining limitations/risks are understood. This is not approval to launch/index, apply for AdSense or access/change GreenBall360; Phase 09 begins after separate handoff and approval.
