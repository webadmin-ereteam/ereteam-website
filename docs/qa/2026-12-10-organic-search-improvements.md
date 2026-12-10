# Organic search improvements — 10 December 2026

## Evidence and scope

Search Console was read directly in the authenticated domain property. The corporate URL filter was `^https?://(www\.)?ereteam\.com/`, country Turkey, Web, 9 September–8 December 2026. Displayed totals were 145 clicks, 1.72K impressions, 8.4% CTR and average position 2.9. The visible branded rows account for the clicks: ereteam 123, erateam 9, obserian 6, eretim 4, ereteam.com 2 and ere team 1. These filters can make table/chart totals partial. The baseline predates today's releases and does not show their effect. It does not establish generic budget-planning rankings.

Google's live inspection fetched both finance URLs successfully with mobile rendering, crawl/index allowed and the expected self-canonical. Indexing requests for both were accepted into the priority queue. The sitemap is successful with 212 discovered URLs; discovery is not proof of indexing. Obserian's existing indexed version had a 3 December crawl date when inspected.

The user requested organic-search improvements, kept cases anonymous and declined named experts. No invented reviewer, new customer identity or additional performance claim was added. Original Soro article bodies and existing success metrics remain unchanged. English articles remain English; corporate guidance is available in both languages. The existing finance consolidation and service-navigation exclusion for the integrated budget case are preserved.

## Implemented

- Financial service H1, title, description and Service identity align with IBM Planning Analytics and enterprise budget planning. The existing URL remains unchanged.
- Bilingual buyer guidance explains project scope, data readiness, acceptance criteria, cost factors and duration without fixing a price or delivery commitment. It links directly to existing Excel-transition, rolling-forecast, implementation-checklist and workforce guides.
- Obserian has bilingual explanations of quality, observability and governance, evaluation questions, a scoped pilot approach and official product references. A section navigation makes the explanations, capabilities and deployment areas reachable.
- Article sidebars link to expertise that matches their stated subject: finance, observability, master data, maturity, marketing or data/AI. This changes sidebar navigation, not source article text. Links do not imply a commercial endorsement by an article's original author.
- Case details use the reviewed solution-area mapping instead of title keywords. Integrated Commercial Reporting points to finance; Commercial Analytics & Market Intelligence points to data/AI. Marketing cases point to marketing expertise. Unreviewed future cases fall back to the general services index.
- Two homepage outcome cards lead to their actual public case details. The integrated budget card retains its existing collection destination.
- The structured case ItemList now lists the same 33 public stories as the visible collection, with localized detail URLs.
- The public assistant retrieves bounded excerpts of the published buyer guidance. Planning scope/cost questions replace the prior planning excerpt rather than extending it. Core model, article and history budgets remain intact.

## Sources and rationale

- [Google: helpful, reliable content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content): useful explanations and evidence take priority over publishing many keyword variants.
- [Google: crawlable links and descriptive anchors](https://developers.google.com/search/docs/crawling-indexing/links-crawlable): relevant service/guide connections use actual anchor links.
- [Google: title links](https://developers.google.com/search/docs/appearance/title-link): concise page titles describe the subject without repeated keyword lists.
- [Google: requesting a recrawl](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl): requests and sitemap acceptance do not guarantee indexing or rankings; repeated requests do not accelerate crawling.
- [IBM Planning Analytics](https://www.ibm.com/products/planning-analytics): primary source for the product's TM1 foundation, Excel interface and planning scope.
- [IBM's Ereteam partner directory entry](https://www.ibm.com/partnerplus/directory/company/9601): existing public company reference, without adding certification claims or importing directory contact details.
- [Obserian official site](https://www.obserian.com/): primary source for monitoring, validation, lineage, governance and deployment scope.

Search-result samples were qualitative and not a Google rank-tracking measurement. No competitor text or claimed ranking was copied into the site. No new keyword-only landing pages, ratings, named reviewers, paid links, external outreach or visibility dashboard were added.

## Verification

- 150 unit tests across 18 files, ESLint and production build passed. The targeted HTTP script checks 17 pages: four localized buyer sections, six reviewed case links, five article topics and the two localized public case ItemLists. All passed locally. The existing 65-check SEO suite passed with 212 sitemap URLs and 94 canonical feed articles.
- Real local provider call for English Obserian quality/observability and evaluation returned HTTP 200 and a substantive answer using the published guidance. An initial local failure was caused by the isolated PostgreSQL instance starting on its default port; the test instance was restarted explicitly on port 55440 and the call passed. No production database or shared limiter code was changed.
- Original article bodies and case records are unchanged. Spark and Presales paths and shared assistant provider code are outside the diff.
- New content uses the existing responsive container, one-column/mobile and three-column/desktop patterns, semantic headings, labeled section navigation and native details controls. Native browser verification initially stopped while Chrome was in use. After the user explicitly permitted the check, both new Turkish sections were observed at 375 × 667 on the live site: long headings and body copy fit without horizontal clipping, cards stacked correctly, the finance duration answer expanded and related guide links remained readable. Device emulation was turned off, the test tab closed and the previous HubSpot tab restored. One pre-existing English connection-step description in Turkish Obserian was found and translated; a regression assertion was added.
- Production deployment and live checks follow the existing GitHub-main → Vercel production workflow. Deployment evidence is reported after release; no Google ranking improvement is asserted by this report.

### Production verification

Commit `19f00dd404a12fe53fa635cdd59b11bfbe0b196e` reached Git-triggered Vercel production READY as `dpl_Dp7nLTuFm4vYjrJLdGGMHJpPHjJX`, assigned to www.ereteam.com and ereteam.com. The 17-page content suite and 65-check SEO suite passed on the live site. A real Turkish finance cost/duration question returned HTTP 200 and conditional scope-based guidance, with no fixed cost or timeline. Runtime error-level logs showed the existing PostgreSQL future-sslmode stderr warnings, without an observed application exception. No database security settings were changed.

The final small follow-up contains the source-connection translation found during the authorized mobile check and this QA record; it uses the same main/GitHub production path.
