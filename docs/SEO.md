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

## Soro freshness and durable archive

`lib/soro.ts` fetches the source RSS at request time with `cache: no-store`, a
15-second timeout, and a minute `ereteam_refresh` upstream query key. That query
key never enters canonical page URLs. Do not wrap this reader in persistent
Next.js caching. Concurrent requests may share only their in-flight operation.

All source articles are preserved in PostgreSQL `WebsiteArticle` through an
additive migration. Identity derives from RSS GUID (or source URL/title fallback).
Existing slugs are immutable; aliases preserve source paths and title changes.
Missing feed items are never deleted. `content/soro/archive.json` is a bundled
96-article recovery snapshot from 10 December 2026. Database outages fall back to
this snapshot plus any currently readable feed; source outages fall back to the
stored archive. Such fallbacks log a generic warning without credentials.

Daily Vercel cron `/api/cron/articles` at 03:00 UTC (06:00 Istanbul) synchronizes
the feed even without a page visit. `CRON_SECRET` must exist; the route requires
its bearer token. The existing production variable was verified present without
reading its value. Inspect runtime warnings and verify table counts after release.

`/insights/feed.xml` is the public RSS with canonical website article URLs. Soro's
source RSS uses older root-level URL paths; the legacy resolver redirects only
recognized first-party aliases. Unknown paths return 404. Foreign source URLs
cannot become redirects. `/blog/[slug]` uses the same resolver.

Two overlapping English article pairs are consolidated with permanent redirects
in `lib/website/planning.ts`. Their originals stay archived. The primary pages
retain the published content and add implementation considerations, service
links and vendor sources. A 96-record archive currently produces 94 canonical
public articles; this is intentional, not a publication delay.

The article index has 12 server-rendered cards per page. Pagination has its own
canonical; topic filters are noindex/follow. All canonical article URLs remain in
the sitemap. Article descriptions use meaningful summary/body text, not a short
RSS image caption. Article OG metadata uses type `article`.

## Editorial brief for future Soro work

Before a new article, define its market/language, buyer question, parent service,
existing competing article and first-party source. Soro remains English by the user's explicit choice. Maintain Turkish planning guides separately; do not
change the automatic publishing language to Turkish. Update an
existing guide if the question is already answered; do not create a new page for
each keyword variant. Include a relevant contextual service link, a published
case where it supports the point, and current official product sources. Keep
budget, rolling forecasts and scenarios distinct. Never claim an expert reviewed
an automated article unless that review actually happened. The website discloses
its automated article feed. On 10 December 2026, Brand Voice & Tone was updated with concrete editorial
and linking rules. The user explicitly chose to keep Soro in English, with
Turkish guides maintained separately on the website. Brand Voice & Tone
(1,813 characters) and Business Type (1,674 characters) were saved with English
publishing instructions and only then-live English finance/use-case/article
URLs; unpublished Turkish URLs were removed. The scheduled 17 December
"IBM TM1 vs Anaplan" repeat was removed; published source articles were retained.
Existing scheduled topics are not claimed to have been regenerated. Any Turkish
feed articles are supported with language-aware metadata and service context.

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

Check mobile layout, Turkish content language, canonical/hreflang, pagination,
legacy aliases, feed, stored-record counts, unauthorized cron rejection, public
assistant response and the live deployment commit. Stop temporary local servers
and the isolated test database after verification.

## Bilingual corporate site and consolidated finance page

English URLs are unchanged. Their Turkish counterparts use `/tr` plus the same path and the same components, sections, images and forms. The TR / ENG control switches corresponding pages; it does not always send visitors to the homepage. `lib/website/locales.ts` owns route correspondence, `content/website/tr.json` owns translated interface copy. The server HTML sets the document language before hydration. Both variants have self-canonicals and reciprocal language alternates.

IBM Planning Analytics / TM1 and enterprise budget planning are sections of `/services/financial-performance-intelligence` and `/tr/services/financial-performance-intelligence`. Earlier standalone service URLs permanently redirect to the appropriate combined page and are excluded from the sitemap. Turkish planning guides remain under `/tr/rehberler`.

Soro continues publishing in English. Blog content, article canonical URLs and source language are preserved; the Turkish article index explicitly identifies the English publications. No automatic duplicate Turkish blog pages are created.

Sanity public content uses ENG (existing fields), TR (`tr` object) and shared fields. Shared images, identifiers, taxonomy keys and order remain intact. Public queries select TR fields when present and use the bundled translation of existing published copy as a fallback. Empty translated fields do not erase English content. Success-story URL slugs are shared and kept stable across translations.

Partners Board visibility is controlled by the shared Sanity `isVisible` field. Hidden members are excluded from both language versions and the public assistant context. Records remain in the CMS for editorial history.


## Reviewed bilingual content, 10 December 2026

The Discover / Keşfet menu links to articles, planning guides, success stories and LinkedIn updates in both languages. The six authored guides and the two finance implementation sections have equal English/Turkish coverage (five sections per area and three FAQs per area). Guide language switches use explicit route pairs because their slugs differ. Soro article bodies are unchanged.

All 34 Sanity success-story records (33 public; the existing Government exclusion is unchanged) were compared with their English sources and their Turkish titles, summaries and outcomes reviewed. Preserve published figures, technologies, IDs and stable shared slugs. The integrated budget planning case stays public in both languages; only its direct link from the finance service navigation was removed. The older duplicate Turkish summaries resolve to the existing bilingual case pages and do not appear separately in the sitemap.

General Turkish copy was reviewed across corporate pages, service examples, products, contact, careers, partner areas and navigation. Sanity partner translations were updated as well, since stored TR fields take precedence over the bundled dictionary. `scripts/update-success-story-translations.ts` applies these reviewed case/partner translations with revision guards, a required local backup, shared/English-field verification and a dry-run default. It is an explicit editorial migration, not a background process that overwrites future CMS edits.
