# Public site release review — 10 December 2026

## Scope and environment

English remains the default at `/`; explicit `/tr` URLs remain Turkish. Every language control places ENG left and TR right. Soro remains English, with Planning Analytics and Obserian/data observability retained as equally important priorities.

Mobile checks used Chrome device emulation at 393×852 (iPhone 16) and 375×667 (iPhone SE). These are browser emulation results, not physical iOS/Safari certification. Local production builds used an isolated PostgreSQL database; the live LinkedIn feed was checked on production because local LinkedIn credentials were expired.

## Observed mobile flows

| Area | Checked behavior |
| --- | --- |
| Homepage and navigation | English default, both locale controls, matching-page switches, hero/CTAs, hamburger open/close, all four menu accordions and their links |
| Finance | EN/TR page parity, IBM and budget sections, FAQ expansion, guide links |
| Other services | Turkish Data/Cloud/AI and Marketing hero/body layout, cards and CTA links |
| Products | All three product heroes and comparison regions; horizontal scrolling reveals readable columns; demo link leads to contact |
| Discover and guides | Six guide cards, English rolling-forecast guide, reciprocal Turkish guide switch |
| Articles | English-original notice on TR index, pagination to page 2, original English article detail |
| Success stories | Banking filter, retained integrated budget case, reviewed Turkish copy, equivalent EN detail |
| Company and partners | Nine visible board members, Demirhan excluded, careers link, partner logos/cards/native Turkish descriptions |
| Contact | EN/TR required-field errors, country picker and Türkiye selection; no outbound submission |
| Assistant | Mobile open/close, actual Turkish Obserian response with localized product link, readable response emphasis, expert form open/cancel, empty submit disabled, malformed email rejected by browser before submission |
| Social and legal | Live LinkedIn feed, full-post modal with scrollable content/source link, privacy page layout; all eight linked PDFs return HTTP 200 with PDF content type |

## Fixes made from observations

- Product comparison columns previously collided on narrow screens. Shared scrollable regions now retain a readable minimum width and show localized swipe hints.
- A long Turkish Maturytics hero word was clipped at 375 px. Product headings now use a smaller mobile minimum and safe wrapping.
- The assistant improvised awkward Turkish product wording. Its context now uses reviewed Turkish product descriptions, retains both planning and data observability, and explicitly prohibits guaranteed data outcomes.
- Assistant lead fields now use appropriate email semantics, native validation, autocomplete, length limits and accessible labels. Response bold markers render as emphasis.

## Technical checks

- 137 unit tests in 15 files pass; ESLint, TypeScript/build and whitespace checks pass.
- SEO checker: 53 checks, 212 sitemap URLs, 94 canonical archived articles.
- Additional HTTP/content scan: 67 pages, including all 33 public Turkish case pages, no reported errors.
- Real local `/api/chat` calls return HTTP 200 and non-empty responses in Turkish and English.
- No real Formspree/Resend delivery was triggered. Lead-route success/failure behavior is covered with mocked provider tests; live mailbox delivery is outside this check.

## Search Console observations

The domain property `sc-domain:ereteam.com` was inspected on 10 December 2026:

| URL | Observed Google state |
| --- | --- |
| `/` | On Google / indexed |
| `/tr` | On Google / indexed; smartphone crawl successful, index allowed, selected canonical is the inspected URL |
| `/products/obserian` | On Google / indexed |
| `/tr/products/obserian` | Not indexed / unknown; new indexing request accepted |
| `/services/financial-performance-intelligence` | Discovered, currently not indexed; earlier request already submitted |
| `/tr/services/financial-performance-intelligence` | Not indexed / unknown; earlier request already submitted |
| `/insights/guides` | Discovered, currently not indexed; earlier request already submitted |
| `/tr/rehberler` | Not indexed / unknown; new indexing request accepted |

Sitemap status is **Success**, with **212 discovered pages**. Discovered URLs and accepted requests do not establish that every URL is indexed or ranked. No removal requests were made.

Soro Brand DNA Business Type (1,805 characters) and Voice & Tone (1,842 characters) were saved and verified after reload. English and the existing Obserian theme remain selected. Existing scheduled article briefs were not regenerated in this change.

Production must be verified against the resulting GitHub `main` commit after Vercel reports READY; no preview or direct deployment is used.
