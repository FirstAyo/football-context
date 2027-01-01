# Technical visual references — Phase 08

These conceptual diagrams specify behavior, not UI or verified test results. Reuse existing green Studio and public reader. There are no new visual mockups because no redesign is required. If a minimal HTML sitemap is absent, use the existing reader wrapper, content typography, heading hierarchy, responsive two-column or single-column link groups and current footer; no new hero, invented categories or extra badges.

## 1. Article state and URL history

~~~
        CREATE / EDIT                  EXACT REVIEW + PUBLISH
             |                                  |
       Private draft A ------------------> Public A
       A unavailable                       /articles/a  = 200
                                                |
                draft B (not publicly visible) |
                                                |
                                 approved publish of B
                                                v
       /articles/a   -- permanent HTTP ------> /articles/b
          alias            one hop              200 canonical
                                                |
                                 approved publish of C
                                                v
       /articles/a   -----+
                           +-- permanent ----> /articles/c
       /articles/b   -----+     one hop         200 canonical
                                                |
                                        withdraw / unpublish
                                                v
         New requests to all URLs: unavailable (404 or
         intentional documented 410); no private Location.
~~~

Stable article identity across public editions; do not expose unpublished content or draft slug/SEO. Old slug policy and actual HTTP status must be tested, not inferred from app navigation. Republish through existing immutable review flow only.

## 2. Effective indexing decision

~~~
      Actual HTTP request
              |
      Intended host/routing accepted? ---- no --> reject
              |
             yes
              |
      Public eligible published route? --- no --> unavailable
              |                                  or protected
             yes
              |
      Determine canonical and intended
      search eligibility using live edition
              |
      Deployment permits indexing?
          no  |                           yes
              |                            |
   local/demo: effective noindex        Is public route intended
   robots disallow-all                 to be indexable?
   no advertised sitemap                  |           |
                                      yes |           | no
                                          v           v
                                    index-eligible   noindex
                                    candidate        (still usable)
~~~

The "yes" branch may be exercised only in isolated HTTPS launch simulations. It is not a statement that Google has indexed a URL. Real deployment/opt-in requires separately approved later steps. Public access and indexability are different decisions; robots never substitutes for auth.

## 3. Discover older articles via normal links

~~~
                            Home
                              |
                    Archives / Directories
                       /              \
            Page 1 -- Page 2 -- Page 3  Topic / series
              |           |       |          |
        canonical     canonical   ...      canonical
          articles      articles             articles
                              |
                        Article URL
                      /articles/[slug]

      XML sitemap and RSS are supplementary discovery
      surfaces built from eligible published projections.
~~~

Every real clean page has its own canonical. Search and filtered archive variants remain useful but excluded when policy says noindex. Normal SSR links supply page traversal, not solely client-side route state. Actual content and route names determine eligibility.

## 4. Evidence flow (not an admin dashboard)

~~~
  Prior validated evidence + actual repo state
                  |
   Phase 08 gate / requirement coverage ledger
                  |
    Missing? -- no --> reuse & reverify where needed
        |
       yes
        v
  Reproduce in isolated environment -> minimal fix
        |                                      |
        +------- targeted regression <---------+
                         |
       Final eng / route / SEO / security checks
                         |
     Safe local release + data and noindex comparison
                         |
                 Owner report/acceptance
                         |
                  STOP before Phase 09
~~~
