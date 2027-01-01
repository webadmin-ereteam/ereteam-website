# Public website search and article publishing

## Scope and release

The public marketing site uses server-rendered content and self-referencing
canonicals. Keep changes out of Spark and Presales domain code. The production
site deploys from GitHub `main`; test locally, push only intended files and verify
the resulting Git-triggered Vercel deployment. Do not create preview deployments.

## Planning information architecture

- English umbrella: `/services/financial-performance-intelligence`
- English product implementation: `/services/financial-performance-intelligence#ibm-planning-analytics`
- English business need: `/services/financial-performance-intelligence#budget-planning`
- Turkish overview: `/tr`
- Turkish product implementation: `/tr/services/financial-performance-intelligence#ibm-planning-analytics`
- Turkish business need: `/tr/services/financial-performance-intelligence#budget-planning`
- Discover / Keşfet: `/insights` and `/tr/insights`
- Six paired implementation guides: `/insights/guides/*` and `/tr/rehberler/*`
- Two older Turkish summaries `/tr/basari-hikayeleri/*` permanently redirect to the corresponding Turkish Sanity case pages.
- Existing Sanity case records have detail URLs `/use-cases/[project-slug]`.

`content/website/planning.json` is the source for authored planning pages.
Reciprocal language alternates are included only for actual language equivalents.
Turkish pages, including shared navigation and footer, declare and render Turkish. The server sets the document language before hydration; navigation also updates it during browser navigation.
Do not relabel untranslated English content as Turkish or canonicalize Turkish
content to English equivalents.

Do not invent customer names, numerical results, experts, reviews, certifications,
security promises, prices or deployment guarantees. The Turkish summaries reuse
only the already-published Sanity scopes and qualitative outcomes. Product facts
link to IBM's official product page; product availability depends on edition,
deployment and licensing. New editorial material is authored for this release;
no human expert review is claimed.

## Public page rendering

The shared Open Graph image, English product pages, service overview, About,
privacy, Discover and authored guides are generated at build time. The English
homepage uses 15-minute ISR. English service details, partner and company
pages and case details revalidate hourly, careers every minute. The authenticated
revalidation webhook can invalidate these routes earlier.

The Turkish router reads the locale header at request time. Only the public
HTML documents listed in `next.config.mjs` use a 15-minute Vercel CDN lifetime.
This includes unfiltered case lists in both languages. Keep filter queries,
RSC, prefetch, server actions, authorization, live articles, social media,
contact forms and private tools out of the rule. The release check verifies
the prerender manifest and response headers against the isolated server.

## Soro freshness and durable archive

`lib/soro.ts` fetches the source RSS at request time with `cache: no-store`, a
15-second timeout, and a minute `ereteam_refresh` upstream query key. That query
key never enters canonical page URLs. Do not wrap this reader in persistent
Next.js caching. Concurrent requests can share an in-flight read. The detail
page shares the result between metadata and body within one render.

After a successful fetch, compare a SHA-256 digest of the response bytes,
excluding only the channel build timestamp. Each worker keeps one parsed and
sanitized result in memory. Cold workers can also reuse that transformation
from the Next.js Data Cache keyed by deployment and digest. The live fetch,
assembled catalog and page response remain uncached. A changed story uses a
different digest immediately. If the
shared cache is unavailable, parse the live bytes locally.
Always reconcile against the current archive for slugs, aliases and dates.
A failed or empty feed still triggers recovery and cannot pass a source check.

All source articles are preserved in PostgreSQL `WebsiteArticle` through an
additive migration. Identity derives from RSS GUID (or source URL/title fallback).
Existing slugs are immutable; aliases preserve source paths and title changes.
Missing feed items are never deleted. `content/soro/archive.json` is a bundled
100-article recovery snapshot through 14 December 2026. The site keeps new
and revised source articles in the private `website/articles/v1/changes.json.gz`
file. Conditional writes merge concurrent updates and skip unchanged bodies.
If RSS fails, the reader checks the shared copy for recent publications even
when its local cache is warm. The bundled archive remains available if all
external sources fail. When neither RSS nor the database can confirm a missing
article, the detail page offers a retry. Normal unknown URLs still return 404
when the sources are available.

To bound Neon transfer, PostgreSQL projects article headers without HTML or plain
text. When an ID and share version match the bundle, the server restores the
title, excerpt, image and publication date locally. PostgreSQL still supplies
aliases, attribution, modification dates and other independent fields. Transfer
estimates count the compact result before restoration.

Production workers share a public header index for the same deployment, feed
digest and fixed 30-minute UTC window when incoming records already match the
archive. Direct database edits can take up to 30 minutes to appear. A new feed
digest bypasses that entry. Empty or failed feeds bypass the shared index and
use the five-minute local recovery window. Scheduled sync reads PostgreSQL
directly. The 32-entry in-process Turkish copy cache only reuses identical
source text for the same slug and reapplies current metadata.
Detail requests resolve a single slug, while legacy aliases use headers.
Article lists, search, feeds and chat use the fresh RSS and matching bundled
bodies. Only absent or edited bodies use a targeted ID query. A process can
reuse up to 256 such bodies while their share versions match. Only changes and
new feed items are written. Writes invalidate the local index. A failed database
read backs off for one minute without blocking fresh RSS or bundled content.

Daily Vercel cron `/api/cron/articles` at 03:00 UTC (06:00 Istanbul) synchronizes
the feed even without a page visit and seeds missing bundled IDs. It bypasses
the header cache. During a database outage it still saves feed changes to the
private copy. Once the database returns, the next successful sync includes
preserved articles that have already left the RSS window.
The reader respects a numeric Retry-After on a rejected RSS
request and serves the fallback during that interval. Failed archive reads, empty or failed feeds and failed writes
return HTTP 503 from the cron even when the public fallback works. `CRON_SECRET` must exist; the route requires
its bearer token. The existing production variable was verified present without
reading its value. Inspect runtime warnings and verify table counts after release.

`/insights/feed.xml` is the public RSS with canonical website article URLs. Soro's
source RSS uses older root-level URL paths; the legacy resolver redirects only
recognized first-party aliases. Unknown paths return 404. Foreign source URLs
cannot become redirects. `/blog/[slug]` uses the same resolver.

Two overlapping English article pairs are consolidated with permanent redirects
in `lib/website/planning.ts`. Their originals stay archived. The primary pages
retain the published content and add implementation considerations, service
links and vendor sources. The two English supplements are applied by canonical
slug after each feed read, independently of changes to the headline. They
stay outside the stored source body. The 100 bundled records produce 98 canonical articles.

After each feed or archive read, `article-editorial.ts` applies the reviewed
Turkish copy. The 1 January review in `turkish-article-copy.ts` covers 13 posts
in addition to the five reviewed on 28 December. It matches canonical slugs,
exact source titles and excerpts, and reviewed phrases in visible text nodes.
Soro retains its source records. Review new publications independently.

The article index has 12 server-rendered cards per page. Pagination has its own
canonical; topic filters are noindex/follow. All canonical article URLs remain in
the sitemap. Article descriptions use meaningful summary/body text, not a short
RSS image caption. Article OG metadata uses type `article`.

## Editorial brief for future Soro work

Before a new article, define its language, buyer question, parent service or product, existing competing articles/guides and first-party sources. IBM Planning Analytics/TM1 and Obserian/data observability are equally important editorial priorities. Keep the cloud, data engineering, AI, Pharmeta and Maturytics themes relevant to enterprise buyers as well. Do not narrow the calendar to financial planning alone.

The corporate site and six authored planning guides have matching English and Turkish versions. Each Soro post preserves its original English or Turkish text. Check existing articles AND guides before creating a new topic. Update an existing guide when the question is already covered; avoid near-duplicate keyword variants. Link planning content to the finance umbrella or English guide collection, and Obserian/data-observability content to `/products/obserian`. Use verified published URLs, relevant implementation evidence and current official product sources. Do not invent customers, metrics, prices, features, expert review, certifications, security assurances, compliance commitments or guaranteed outcomes.

On 10 December 2026, Business Type (1,805 characters) and Brand Voice & Tone (1,842 characters) were saved and verified after reloading Soro Brand DNA. Both explicitly retain Obserian/data observability alongside Planning Analytics. Content Language was verified as English and the existing Obserian theme was retained. Updating Brand DNA does not establish that already-scheduled article briefs were regenerated.

## Legacy URL mapping

`next.config.mjs` contains explicit mappings for old planning, service, company,
contact and available legal-PDF addresses. Unknown historical press/blog articles
must be recovered from original sources before restoration; do not redirect
unrelated content to the home page. Old WordPress PDF paths may also encounter
platform filtering, so verify the exact old addresses in production. Keep a
separate inventory of unrecoverable URLs instead of inventing replacements.

## Measurement and Search Console

The domain property `sc-domain:ereteam.com` includes EOPS. Use page regex
`^https?://(www\.)?ereteam\.com/` to analyze the corporate site. Separate Turkey
from other countries and branded from non-branded queries. The baseline period
was 9 September–8 December 2026: Turkish blog pages had 19 impressions and zero
clicks. Do not compare unlike country, host or date filters.

Google's dedicated generative-AI report is distinct from ChatGPT, Perplexity and
Claude visibility. Do not add its totals to standard Search totals. Search Console
showed the financial umbrella URL as discovered/not indexed on 10 December;
Google's live test could fetch it. An indexing request is a request, not proof of
indexing or a guaranteed ranking. Submit the main updated URLs and resubmit the
sitemap after release, then inspect the later Google index state.

Consent-gated GA4 events: `planning_contact_click` records only the page and
language; `generate_lead` fires only after a successful contact form response.
No names, email, phone or free text are sent in these events. These are events,
not automatically configured GA4 key events or proof of a qualified CRM lead.

For non-Google AI products, keep a repeatable prompt matrix with product/model,
date, locale, search on/off, brand mention and exact citation URL. One answer
cannot establish overall visibility. Partner/customer backlinks and independent
expert reviews need real external cooperation; do not manufacture them.

## Validation

- `npm test`, `npm run lint`, `npm run build`, `git diff --check`
- Apply all migrations to an isolated PostgreSQL database before production.
- `TEST_DATABASE_URL=<isolated> npm run test:integration`
- `node --conditions=react-server --env-file=.env --import tsx scripts/sync-website-articles.ts`
- `node --import tsx scripts/check-website-seo.ts https://www.ereteam.com`

The SEO check reads the full `/opengraph-image` response and checks the PNG
signature, image data, ending and dimensions (1200 × 630). A renderer can
send HTTP 200 before it fails to write image data.

Check mobile layout, Turkish content language, canonical/hreflang, pagination,
legacy aliases, feed, stored-record counts, unauthorized cron rejection, public
assistant response and the live deployment commit. Stop temporary local servers
and the isolated test database after verification.

## Bilingual corporate site and consolidated finance page

English URLs are unchanged. Their Turkish counterparts use `/tr` plus the same path and the same components, sections, images and forms. The TR / ENG control switches corresponding pages; it does not always send visitors to the homepage. `lib/website/locales.ts` owns route correspondence, `content/website/tr.json` owns translated interface copy. The server HTML sets the document language before hydration. Both variants have self-canonicals and reciprocal language alternates.

IBM Planning Analytics / TM1 and enterprise budget planning are sections of `/services/financial-performance-intelligence` and `/tr/services/financial-performance-intelligence`. Earlier standalone service URLs permanently redirect to the appropriate combined page and are excluded from the sitemap. Turkish planning guides remain under `/tr/rehberler`.

Every Soro article has one original URL. The document language, navigation, sharing controls, assistant and links follow the language of that publication.

Sanity public content uses ENG (existing fields), TR (`tr` object) and shared fields. Shared images, identifiers, taxonomy keys and order remain intact. Public queries select TR fields when present and use the bundled translation of existing published copy as a fallback. Empty translated fields do not erase English content. Success-story URL slugs are shared and kept stable across translations.

Partners Board visibility is controlled by the shared Sanity `isVisible` field. Hidden members are excluded from both language versions and the public assistant context. Records remain in the CMS for editorial history.


## Reviewed bilingual content, 10 December 2026

The Discover / Keşfet menu links to articles, planning guides, success stories and LinkedIn updates in both languages. The six authored guides and the two finance implementation sections have equal English/Turkish coverage (five sections per area and three FAQs per area). Guide language switches use explicit route pairs because their slugs differ. Soro article bodies are unchanged.

All 34 Sanity success-story records (33 public; the existing Government exclusion is unchanged) were compared with their English sources and their Turkish titles, summaries and outcomes reviewed. Preserve published figures, technologies, IDs and stable shared slugs. The integrated budget planning case stays public in both languages; only its direct link from the finance service navigation was removed. The older duplicate Turkish summaries resolve to the existing bilingual case pages and do not appear separately in the sitemap.

General Turkish copy was reviewed across corporate pages, service examples, products, contact, careers, partner areas and navigation. Sanity partner translations were updated as well, since stored TR fields take precedence over the bundled dictionary. `scripts/update-success-story-translations.ts` applies these reviewed case/partner translations with revision guards, a required local backup, shared/English-field verification and a dry-run default. It is an explicit editorial migration, not a background process that overwrites future CMS edits.


## Language control and mobile release checks

ENG is on the left and TR on the right in every language control. `/` is the English entry point; visiting a valid `/tr` URL preserves the explicit Turkish selection. Product comparison regions keep a readable minimum column width and scroll horizontally on small screens, with a localized swipe hint and keyboard focus. Product hero titles use a smaller mobile minimum and safe wrapping so long Turkish words are not clipped.

## Public audit follow-up

- Obserian's public title and metadata explicitly include data observability alongside quality and governance. Preserve Planning Analytics inside Financial Performance.
- Articles have bilingual search and separate planning/finance and data-quality/observability filters. The topic and article language controls only filter results. RSS remains at /insights/feed.xml. Search prioritizes title and summary matches. The optional scope=full also ranks exact normalized body phrases after these results. The list applies noindex/follow for q, topic, lang or scope. Corporate contact and service parameters do not trigger this rule. Unfiltered pagination retains its canonical and language alternates.
- Reviewed case descriptions are paired in `content/website/case-descriptions.json` by existing case slug. Revisit them when the corresponding CMS scope changes. New cases fall back to their CMS summaries. Long headlines omit the optional brand suffix. Titles, bodies and published results remain intact.
- Both social media sitemap dates use the newer of the authored revision and the latest public LinkedIn publication. The sitemap does not request image previews.
- Detail structured data is shared by the English layouts and Turkish route renderer through `DetailStructuredData`. All six product/service pairs retain corresponding SoftwareApplication/Service and BreadcrumbList objects. Turkish product sharing images match the product, rather than using the generic site image.
- Known product CTAs use a validated `product` query parameter on contact URLs. It prefills only the existing interest options; no new product claims, pricing or submission destinations are introduced.
- The public modal/menu trap keyboard focus and restore it on close. The mobile menu hides the public assistant; internal product paths retain their existing exclusion. Carousel rotation has an explicit pause/play control and stops after manual selection or when reduced motion is requested.
- Product success metrics and comparison claims are retained by explicit user choice. They were not independently substantiated in this change. Maturytics CTA and surrounding copy request an assessment; both languages state that the team responds within one business day.

### Accurate content modification dates

`content/website/revisions.json` records authored corporate copy dates. Update the relevant entry with a real content revision; do not advance it simply because a request, build or deployment occurred. TR/ENG counterparts use the same underlying authored revision. The article collection uses the later of its authored UI revision and the latest actual article publication/modification. The case collection uses the later of its copy revision and Sanity document `_updatedAt` values.

RSS article payloads retain `modifiedAt`: an unchanged feed keeps the existing date, while a changed content/version hash records when that change was observed. Original publication dates, IDs, slugs and aliases remain intact. `WebsiteArticle.updatedAt` remains a synchronization/storage timestamp and is not used as a content-modification date. No sitemap `<lastmod>` is set to the current request time. This is source-date maintenance; no visibility dashboard, recurring AI monitoring or scheduled report was added.

### Reviewed success-story solution filters

The public EN/TR collection combines industry, technology, search and solution-area filters. `content/website/case-solution-areas.json` holds 33 user-reviewed slug assignments (20 Data / AI, 7 Financial Planning, 6 Marketing Analytics). Commercial Analytics & Market Intelligence belongs to Data / AI; Integrated Commercial Reporting belongs to Financial Planning. New CMS stories are not automatically classified; add a reviewed slug assignment when appropriate.

## Organic-search content and internal links, 10 December 2026

The financial umbrella is titled around IBM Planning Analytics and enterprise budget planning in both languages. Its buyer section explains scope, data readiness, acceptance, cost factors and project duration without making fixed commitments; it links directly to relevant existing guides. Obserian explains observability versus quality and governance, provides evaluation questions and links to its official product source. Both sections use the same paired EN/TR content model and preserve existing URLs.

Article bodies, publication dates, anonymity, metrics and case taxonomies remain intact. `expertise-links.ts` chooses article sidebar links from the actual title subject. Case detail links use the user-reviewed solution-area map rather than inferring finance from a few title words. The case collection's structured ItemList contains the same 33 public cases as its visible list and includes their real detail URLs. No fake ratings, reviewers, FAQ-rich-result promises, new keyword landing pages, paid links or monitoring dashboard are introduced.

Search Console baseline was read on 10 December: 9 September–8 December 2026, Web, corporate URL regex `^https?://(www\.)?ereteam\.com/`, Turkey. Totals displayed: 145 clicks, 1.72K impressions, 8.4% CTR, average position 2.9. The visible branded rows account for those clicks, so the low average position is not proof of ranking for generic budgeting or planning queries. Filters can make chart/table results partial. This baseline predates today's releases; it does not measure their effect.

Both finance language URLs passed Google's live mobile inspection and their indexing requests were confirmed in the priority queue. Avoid repeatedly resubmitting the same URL. Assess later crawl/index state and non-branded topic performance under the same host/country/date filters; do not infer a ranking improvement from deployment or sitemap acceptance alone.

## Indexing follow-up, 11 December 2026

Search Console URL inspection now shows EN/TR Financial Performance indexed, with 11 December mobile crawls; Turkish Obserian and the Turkish guide collection are indexed too. The workforce and cash-flow guide details are indexed. Excel transition, rolling forecast and scenario planning Turkish details were unknown to Google when inspected, although all six Turkish guides returned HTTP 200 with self-canonicals, index allowed and sitemap inclusion. The daily feed now yields 95 canonical articles and the sitemap 213 URLs. These are time-specific observations.

A new indexing request for English Obserian hit Google's daily URL-request quota. The interface explicitly said to try again tomorrow. Do not report this as a successful request, repeatedly retry it, change accounts to evade the quota or confuse sitemap acceptance with completed URL indexing. Use the current sitemap for discovery and report actual request confirmations separately.

The three pending guides have paired EN/TR worked examples and acceptance checklists. The examples are explicitly illustrative, with consistent arithmetic and no client names or claimed project results. Primary IBM sources support the product/process explanations; the example values are authored teaching assumptions. Guide publication dates remain 10 December; substantive updates are dated 11 December. Visible dates, Article datePublished/dateModified and sitemap lastmod agree.

## Consulting-query visibility check, 11 December 2026

- Direct Google results for Turkey, Turkish, with personalisation disabled (`pws=0`) did not show Ereteam on the first result page for “IBM Planning Analytics danışmanlığı” or “bütçe planlama danışmanlığı”. This is a point-in-time observation, not an exhaustive rank report.
- Search Console Web, corporate-host regex `^https?://(www\.)?ereteam\.com/`, Turkey, 10 September–9 December: 145 clicks and 1.72K impressions. The planning/topic regex `planning|planlama|bütçe|butce|tm1|analutics` showed 0 clicks and 1 impression for an unrelated long English software-selection query. The two target consulting queries were not reported in that view. Privacy-filtered queries may be omitted. This date range predates the 10–11 December releases; it cannot measure their effect.
- The live finance page and relevant guide return 200 and self-canonical HTML; robots.txt explicitly allows OAI-SearchBot on public pages. This does not prove successful requests from actual OpenAI IPs or inclusion in generated answers. No independent ChatGPT answer matrix was run in this check.
- The existing ChatGPT Business Hub profile displayed verification review in progress. That profile review is a separate process from organic ChatGPT search citations; do not treat its approval as a ranking guarantee.
- IBM's Turkey entry `https://www.ibm.com/partnerplus/directory/company/10080` names Ereteam, Istanbul, budget planning/scenario/forecasting, and Planning Analytics. Turkish finance-page navigation and sources now point to this local entry; English keeps the established US entry `9601`. No new certification claim or external account edit is introduced.
- Next work should use demonstrated consulting intent and first-party project detail; preserve anonymous cases and the existing consolidated Financial Performance page. Daily English article volume alone is not proof of Turkish consulting visibility. Do not create keyword-variant pages or promise top positions.

## Obserian product discovery, 14 December 2026

Keep the paired product pages at `/products/obserian` and `/tr/products/obserian`.
The product introduction and visible features also supply the SoftwareApplication
description and feature list. Use the [product site](https://www.obserian.com/),
[validation](https://www.obserian.com/platform/data-validation/),
[monitoring](https://www.obserian.com/platform/data-monitoring/),
[quality coverage](https://www.obserian.com/platform/quality-and-reliability/)
and [integrations](https://www.obserian.com/integrations/) to verify claims.
Connector capabilities depend on configuration. BI lineage does not establish
direct validation of report contents.

The Discover data-quality link opens `/insights/data-quality-tools` or
`/tr/insights/veri-kalitesi-araclari`. These are paired editorial resources,
separate from the six planning guides and original Soro posts. The exercise
follows slides 5 and 8 of the supplied Obserian presentation and the
[reconciliation workflow](https://www.obserian.com/solutions/data-reconciliation/).
The six Oracle rows, five PostgreSQL rows and three differences are illustrative.
Keep status strings and decimal precision in both CSVs. The numeric column has
no stated unit. Do not attach a customer, currency or outcome to it.

Search Console baseline before publication, Web, Turkey, URLs containing
`/products/obserian`, 13 September–12 December 2026. All 41 reported impressions
and seven clicks were on the English page. The Obserian brand query accounted
for 39 impressions and all seven clicks. The Turkish product URL was indexed
when inspected on 14 December. These observations predate this release.
