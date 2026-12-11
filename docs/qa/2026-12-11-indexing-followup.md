# Indexing and guide follow-up — 11 December 2026

## Google observations

The authenticated domain property's URL inspection confirmed:

| URL | Index state | Crawl observation |
| --- | --- | --- |
| `/services/financial-performance-intelligence` | Indexed | 11 December, 04:38:24 as displayed |
| `/tr/services/financial-performance-intelligence` | Indexed | 11 December, 06:35:11 as displayed |
| `/products/obserian` | Indexed | Last crawl still 3 December |
| `/tr/products/obserian` | Indexed | 11 December, 05:38:09 as displayed |
| `/tr/rehberler` | Indexed | Collection inspected directly |
| `/tr/rehberler/personel-butcesi` | Indexed | Detail inspected directly |
| `/tr/rehberler/nakit-akisi-planlama` | Indexed | Detail inspected directly |
| `/tr/rehberler/butce-planlama-uygulama-kontrol-listesi` | Indexed | Subsequently inspected directly |
| `/tr/rehberler/excelden-butce-planlamaya-gecis` | URL unknown to Google | No crawl recorded |
| `/tr/rehberler/rolling-forecast` | URL unknown to Google | No crawl recorded |
| `/tr/rehberler/senaryo-planlama` | URL unknown to Google | No crawl recorded |

All six Turkish guides returned HTTP 200 with index allowed, self-canonicals and sitemap inclusion. The live sitemap had 213 URLs and 95 canonical feed articles. Search Console's submitted sitemap row was successful, last read 10 December, with 212 discovered URLs. Search Console reporting can lag; do not equate these counts with completed indexing.

An English Obserian indexing request on 11 December reached **Quota Exceeded**: Google said the daily limit had been reached and to try again tomorrow. That request was not confirmed, and the three unknown guides' individual requests were not submitted after this quota response. Do not repeatedly retry or change accounts to evade it. The site can still be discovered through the sitemap and normal crawlable links.

## Authorized independent work

- Added paired EN/TR worked examples, checklist guidance and two FAQs to the three pending guides while keeping their URLs and existing service consolidation.
- Rolling forecast shows three monthly horizon updates. Excel transition reconciles TL/TRY versus thousand TL/TRY. Scenario planning calculates revenue, variable cost and contribution from transparent assumptions; contribution is explicitly distinct from net profit.
- Every example is labeled illustrative rather than a customer implementation or forecast. No customer/individual identity, project outcome or success percentage was added.
- Tables have proper column and row headers, captions, a keyboard-focusable horizontal scroll region and a localized mobile hint. Guide articles use `min-w-0` so tables fit inside the page grid.
- Preserved original publication dates, recorded the substantive guide update as 11 December and separated visible publication/update dates. Article metadata and sitemap use these source dates.
- Added specific primary-source IBM links for rolling forecasts, scenario planning and Planning Analytics for Excel. No third-party endorsement or paid/exchanged backlink was created.
- Public guide retrieval can supply the worked example within the existing 1,600-character budget, including its illustrative label. Spark/Presales and shared model-provider code remain unchanged.

## Verification and limits

- 154 unit tests in 19 files passed, including bilingual scenario arithmetic, spreadsheet-unit reconciliation, retrieval bounds and original publication dates.
- ESLint, TypeScript and production build passed. The six-guide HTTP check verified SSR content, example navigation, language variants, structured publication/update dates and sitemap timestamps. The existing 65-check SEO suite passed with 213 sitemap URLs and 95 articles.
- A real English local public-assistant request correctly calculated 85,500 − 54,000 = 31,500 and explicitly identified the figure as illustrative, not a customer result.
- A separate headless Chromium session verified all six EN/TR guides at 375px: document width stayed 375px, each table's 341px scroll region stayed inside the viewport and could scroll across its 540px table. Turkish mobile and English 1440px desktop screenshots were visually reviewed. The user's active Chrome session was not used for this check.
- Post-release live checks remain a release gate. A further manual sitemap submission has not been confirmed; the existing successful sitemap remains crawlable and its guide entries contain the new source dates. Individual URL-request acceptance and finished indexing must be reported separately.
- Normal release path: reviewed intended files → GitHub main → Git-triggered Vercel production, with no preview/direct deployment. No migrations or production security-setting changes are required.
