# Public website audit corrections — 10 December 2026

Status: local implementation verified. The user supplied two mapping corrections, then explicitly authorized memory updates and deployment through main. The reviewed solution-area selector now combines with industry, technology and text search. Production release evidence is recorded in the release addendum below.

## Implemented scope

- Public assistant searches the archived articles, ranks relevant titles and supplies bounded excerpts with canonical links; lead failures remain visible and preserve form inputs.
- Maturytics assessment buttons open the contact form, with the approved request/scope wording. Product links preselect the appropriate interest. EN/TR response wording promises one business day. Existing numerical metrics and comparison claims remain as requested.
- Obserian positioning covers data observability, quality and governance. Discover and article filters include observability. Articles and case studies have search; cases also have a technology filter.
- EN/TR detail schemas, product sharing images, localized 404 content, corrected interface labels, contrast, mobile product layout, hero playback controls, menu focus handling and LinkedIn modal keyboard handling were updated.
- Language switching preserves query parameters, including product interest and article searches.
- Sitemap dates use maintained authored revisions and actual article/CMS modification dates. Corporate copy revisions require updating `content/website/revisions.json`; dates do not change on each request. No visibility tracking dashboard was added.
- Spark and Presales source routes, APIs, product documentation and domain modules were not edited. Shared CSS additions are scoped to the public header; the public 404 wrapper retains the internal default error rendering.

## Verification

- Production build passed after the final article-query robustness fix.
- ESLint and TypeScript checks passed; the production build also checked final TypeScript changes. `git diff --check` passed.
- 144 unit tests across 16 files passed. Article archive integration test passed against a separate, empty local PostgreSQL database; production data was not used.
- Final local production HTTP/SEO suite: 65 checks passed, 212 unique sitemap URLs and 94 canonical feed articles.
- Final localized copy crawl: 67 pages, including all 33 Turkish case studies, passed the targeted checks for old literal translations, language and removed board-member content.
- Additional final HTTP checks passed for EN/TR 404 status and server-rendered copy, EN/TR article search, repeated `q` parameters, search/filter noindex directives, stable sitemap dates across requests and contact response wording.
- Native Chrome checks covered mobile menu/contact visibility and focus return, keyboard focus trapping, assessment contact prefilling, query-preserving language switching, article/case searches, localized 404, hero pause and visible assistant lead failure with inputs preserved.
- Actual local assistant calls returned a relevant older article link and a Turkish company response. Resend was explicitly disabled during the failure-path test; no email was sent. The main contact form was checked for validation without sending a submission.

## Limits and pending work

- The solution-area selector uses explicit reviewed assignments, not automatic classification by technology. New CMS stories require a reviewed assignment to appear in a specific solution area.
- Two user corrections are recorded in `2026-12-10-case-solution-area-review.md`: Commercial Analytics & Market Intelligence → Data / AI; Integrated Commercial Reporting → Financial Planning. Revised totals: 20 Data / AI, 7 Financial Planning and 6 Marketing Analytics. The subsequent user instruction authorized the complete mapping and release.
- Local sitemap/schema validation does not establish Google indexing or AI ranking. Search Console processing remains separate from deployment.
- Physical iOS/Safari testing was not performed. LinkedIn keyboard behavior used a temporary local fixture because local feed credentials were expired; the fixture was removed. The final sticky-header and shorter product-title refinements passed build checks but were not separately rechecked in the browser.
- Temporary servers and the isolated PostgreSQL instance are shut down after verification.

## Release addendum

- User authorized publishing through main after the two mapping corrections. The final selector uses all 33 reviewed assignments (20 Data / AI, 7 Financial Planning, 6 Marketing Analytics), combined with existing filters.
- Final local validation: 146 unit tests in 17 files, ESLint, production build and the 65-check SEO suite passed (212 sitemap URLs, 94 canonical articles). The prior isolated archive integration test also passed.
- Native Chrome verified the Turkish Financial Planning group has 7 stories including Integrated Commercial Reporting; Data / AI has 20 including Commercial Analytics & Market Intelligence. At 375 × 667, search, technology and solution controls fit without clipping. Device emulation and the temporary tab were closed afterward.
- Public release uses an intended-files commit on GitHub main and the connected Vercel production build. No preview or direct deployment is used. Production results are reported separately after deployment.
