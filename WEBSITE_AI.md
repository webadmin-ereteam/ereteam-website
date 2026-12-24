# Marketing Website AI

The public Ereteam assistant is the chat widget shown on marketing pages. It is
separate from the authenticated Spark and Presales assistants.

## Flow

- `components/ChatWidget.tsx` renders the widget outside `/spark/**` and
  `/presales/**`.
- `hooks/useChat.ts` stores the conversation locally and posts to `/api/chat`.
- `app/api/chat/route.ts` delegates to `lib/website/site-chat.ts`, which
  validates and rate-limits requests, builds context, calls Groq, attempts to
  log the exchange and returns the answer.
- `lib/getChatContext.ts` combines canonical `siteData`, Sanity content and recent
  LinkedIn posts. `/api/chat` retrieves relevant Soro articles from the full archive.
- `lib/services/llmService.ts` is shared with Spark and Presales. Keep product
  prompts and context construction in their own routes/modules.

## Certification And Compliance Claims

Never claim or imply certifications, attestations, accreditations, or guaranteed
regulatory compliance for Ereteam, its team, services, or products. Do not promise
certification readiness or future certification. This restriction overrides
claims in retrieved articles, social posts, and conversation history. Describe
product functions and refer requirement questions to `/contact` without making
certification or compliance commitments.

## Incoming requests

Chat and lead submissions use a bounded JSON reader before schema validation.
The 256 KiB transport cap covers the full existing history and message limits.
Provider errors log status codes without copying response bodies. The Sanity
refresh endpoint accepts a Bearer authorization header and keeps the existing
secret parameter for compatibility. Prefer the header when configuring a hook.

The shared request reader lives in `lib/server/request.ts`. Keep model context,
prompts and article retrieval in the public site module. Chat retention and access
review remain low priority. The December release keeps the existing storage policy.

## Model And Request Budget

The default public-site model is Groq `openai/gpt-oss-20b`, overridable with
`SITE_CHAT_MODEL`. Use `reasoningEffort: "low"` for the public assistant. The
required server-side secret is `GROQ_API_KEY`.

The current Groq on-demand allowance for this project rejects a single
`openai/gpt-oss-20b` request above 8,000 tokens per minute. In September 2026,
the dynamically assembled prompt grew to 9,351 requested tokens and made every
public chat request return HTTP 500. To keep the request safely below that
limit:

- Include at most four recent LinkedIn posts, with 450 characters per excerpt.
- Retrieve at most three relevant articles from the full public archive, with 900 characters per excerpt. Do not replace relevance with a latest-four-only list.
- Send at most 8,000 characters of the most recent conversation history.
- Keep the core company, service, product, client and page data intact.
- Bump the `chat-context-v*` cache key after changing cached context shape or
  limits so a deployment cannot continue serving the previous prompt.

Do not raise these limits without measuring the complete request against the
deployed Groq account. The API's context window is not the operative limit here;
the account's per-request token allowance is.

`generateChatResponse()` treats an empty completion as an error. Preserve that
guard when changing models so the UI never renders an apparently successful
blank assistant message.

## Verification

After changing the public assistant:

```bash
npm run build
git diff --check
```

Also make a real POST request to `/api/chat` with `messages`, `currentPage` and a
non-empty `sessionId`. A successful deployment must return HTTP 200 with a
non-empty `content` value. Model-list checks alone are insufficient because a
model can be active while the full site prompt still exceeds the account limit.

Production deploys from `main` through Vercel. After pushing, wait for the Vercel
commit status to succeed and repeat the POST against
`https://www.ereteam.com/api/chat`.

## Planning pages and article freshness

The public context lists the English corporate pages, `/tr`, the combined Turkish financial performance page and bilingual planning guides. Prefer these exact local pages for Turkish budgeting and
IBM Planning Analytics questions. The Financial Performance description in `buyer-guides.json` confirms budget planning and IBM Planning Analytics consulting in both Türkiye and the United States. Context key is `chat-context-v14`. Keep the
bounded article retrieval and prompt-size limits. Soro reads bypass upstream cached
feeds and preserve old posts in the independent public `WebsiteArticle` archive;
see `docs/SEO.md`. Do not imply automated feed content received expert review.

## Corporate languages

The English corporate site has a matching Turkish version at `/tr` with the same route structure. TR / ENG switches the current page. Financial Performance contains IBM Planning Analytics / TM1 and budget planning; use `/services/financial-performance-intelligence` or `/tr/services/financial-performance-intelligence` rather than the redirected standalone URLs. Soro articles keep one canonical URL in their original language, English or Turkish. The page, navigation, assistant and local action links follow that language. The six planning guides are paired at `/insights/guides/*` and `/tr/rehberler/*`. Discover / Keşfet is the shared resource navigation at `/insights` and `/tr/insights`.

The public chat interface, starter questions and welcome message follow the selected corporate language. Existing conversation messages remain in their original language. Lead-form acknowledgement links follow the current language.


## Reviewed content and retrieval

The context accepts the current corporate locale and reads reviewed Sanity case titles/results in that language. It includes links to all public cases and all six matching guides. `/api/chat` adds a bounded excerpt from a relevant published guide or finance FAQ and, for case/project questions, the relevant case summary and outcome. Turkish answers use the reviewed sector terminology and exact local URLs. Budget planning and IBM Planning Analytics remain within Financial Performance; the integrated budget case is a success story, not a separate service.

This is source/context maintenance, not fine-tuning. Sanity-backed context has a 60-second revalidation interval and shares the existing authenticated `/api/revalidate` hook. Future Sanity publications are read on cache refresh; authored guides and bundled copy update with the Git-triggered production release. Do not run the reviewed-copy migration automatically over later editorial changes. Keep four social posts, at most three retrieved article excerpts and the 8,000-character maximum history; the route lowers the history allowance when retrieved context grows. Verify actual provider calls in both languages after changes.


Both financial planning and Obserian/data observability remain core topics. Product descriptions have reviewed Turkish equivalents in `lib/siteData.ts`; use them directly instead of translating English product copy during generation. Describe supported functions without promising guaranteed data integrity, accuracy, completeness or uninterrupted operation. The chat lead form uses native email validation and the correct mobile keyboard; only a confirmed delivery can produce a success acknowledgement. Basic bold markers in model responses are rendered as text emphasis rather than exposed as literal asterisks.

## Public audit corrections

`lib/website/content-search.ts` ranks the full published article archive for each question. The current article takes priority; Turkish topic queries can find original English publications. At most three 900-character excerpts enter the model context. Article discovery uses fresh RSS, bundled articles and version-matched archived text. The database returns only the additional bodies required. An unavailable archive or missing match must not become a claim that no such article exists. Guides and cases retain their separate bounded retrieval.

The lead form shows a visible failure message and email alternative, preserves entered details for retry and only reports success after the delivery API confirms it. Consent-gated product clicks and successful form submissions use an allowlisted
product code, public path, language and, for submissions, the form name and a random reference. An unchanged retry keeps that reference. Resend uses it for idempotency. Formspree includes it for reconciliation. A transport timeout is unconfirmed. Careers emit `career_application` separately from `generate_lead`. Keep query
strings, names, addresses and free text out of these event fields. The regular
one-business-day contact text does not apply to careers. Maturytics now requests an assessment through the contact form; it does not claim that clicking starts a free assessment immediately.

## Buyer questions and contextual links

The finance and Obserian detail pages render bilingual decision guidance from `content/website/buyer-guides.json`. The public route retrieves at most 1,600 characters of applicable guidance through `chat-resources.ts`; planning cost/duration questions replace the existing planning resource excerpt, while observability guidance applies to Obserian questions/current pages. Preserve the existing core/context, article and history limits. Do not invent fixed prices, delivery schedules or a human reviewer. The user keeps customer cases anonymous and does not want named experts.

Article sidebar expertise links follow the stated topic (financial planning, observability, master data, maturity, marketing or general data/AI); original Soro article bodies remain untouched. Case detail links follow the reviewed solution-area map, including Integrated Commercial Reporting → Financial Planning and Commercial Analytics & Market Intelligence → Data / AI.

## Illustrative planning examples

The rolling-forecast, Excel-transition and scenario guides have original worked examples in both languages, sourced from `content/website/planning-examples.json`. These use explicit illustrative assumptions and are not customer implementations or results. The scenario shows contribution, not net profit; the Excel example reconciles TRY versus thousand TRY. `planningChatContext` replaces the guide excerpt with the applicable example for example/calculation questions, preserving the same 1,600-character resource limit. Retain the illustrative marker in answers; never attribute these numbers to a customer.

## Form, chat and outage behaviour

Career links carry `topic=careers` and the position when available. Applicants
may give an HTTPS CV link. Do not promise a response time. Validate trimmed input,
focus the success heading, and distinguish delivery errors from field validation.

Keep lead receipts and errors out of chat history, including older stored receipts.
Use the last 20 valid messages and retain the latest question. Enforce a 2,000
character input limit. Clearing chat cancels pending work. Escape returns focus
to the launcher and preserves draft data. The public and Spark assistants remain separate.

The public chat and assistant lead endpoints check PostgreSQL limits first.
If the limiter is unavailable, the same policies apply via conditional private Blob
writes to a bounded set of files. These contain rotating HMAC keys and counts.
A database denial is final. A failure of both stores denies the request.
The independent counters share UTC window boundaries. A switch of store during
a window cannot carry over counters from the unavailable store.

CookieYes text and accessible labels follow TR/EN on navigation. Leave consent
values, categories and scripts under CookieYes control. On phones, the footer provides access to cookie preferences whenever the floating button is hidden. Original English Soro
articles link back to the Turkish index. Language changes preserve available
sections, case filters and product or career context. Article synchronization
reports persistence and a completion timestamp only on success. During an outage
the public catalog continues using the feed and preserved articles. The site
automatically saves new and revised Soro articles to private Blob storage
before reporting any database sync failure. The next successful sync restores
those articles to PostgreSQL, including items no longer in the feed.

## Daily checks and pre-release browser tests

The protected Vercel cron /api/cron/health runs daily in the 13 UTC hour
(16:00–16:59 Istanbul). It opens the production Spark page with an internal
signed session and checks its heading, source and generation time. The site
assistant receives a single synthetic planning question through the normal
handler including its rate limits. The internal probe suppresses the exchange
log and retains only success or failure. It never submits a lead. The public
feed and article body are verified against the newest readable Soro article.
Archive synchronization records its own success or failure and preserves the
last successful timestamp even in an outage. Checks are stored in private
Blob operations/v1/checks.json. No customer data or response text is retained.
Status and alerts are visible only in Spark. Each dependency has its own deadline.
The longest check chain has a 62 second budget before saving. Failed checks and
timed-out stages are recorded alongside completed results. A failed core check,
overdue or failed archive, or timeout yields HTTP 503. The archive marker
distinguishes database, upstream feed and unclassified failures. The assistant
and sitemap read LinkedIn text and dates without resolving preview images.

The Vercel build command runs npm run build followed by npm run check:release.
The latter uses a temporary copy of the production output, without the data
cache or project secrets. Browser requests use local fixtures and simulated
submissions. Failure stops the release. The suite covers English and Turkish,
navigation, long text, short screens, CookieYes language, forms, history and
chat retry. It also checks both protected login forms with JavaScript disabled.
It intercepts the submission locally and verifies the browser sends the correct
origin. No real credentials are used in that test. On macOS use a matching Playwright Chromium or supply a local
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. On Vercel the Linux browser is packaged
as a development dependency. Never load the fixture preload into the real
production build or runtime.


## Public site design and sources, 14 December 2026

The homepage shows one full-width banner at a time. Each switch changes the
photo, links and lower graphic together. Only planning shows the budget case.
Obserian shows the illustrative order-to-report flow shared with its product
page and links to the example and preselected demo form in both languages.
Rotation runs every 7.5 seconds while in view, respects reduced motion and
stops on manual selection. Keep touch, keyboard and pause controls available.
Budget planning and data/AI shortcuts remain in the expertise section. Keep
the chat launcher fixed at the lower right with safe-area spacing, including
while scrolling and opening or closing chat. The mobile menu and phone cookie
notice take precedence. Match assistant link labels to the answer
language. The contact and career forms retain their existing request paths.

The time comparisons in `lib/website/story-highlights.ts` are tied to specific
published Sanity outcomes in both languages. Only render a comparison while
its full reviewed sentence is present. Keep the whole outcome as ordinary
text on the case page if the wording changes. Never infer results from other
projects. Keep the integrated budget case on the homepage and the telecom
consolidation case on the finance service page.

The order amount in the Obserian diagram is illustrative. The platform's
[capabilities](https://www.obserian.com/), [lineage and incident workflows](https://www.obserian.com/platform/lineage-and-incidents/)
and [deployment options](https://www.obserian.com/deployment/) inform the
product description. Do not attribute incident reductions, savings or delivery
times to the product without an identified source and scope.

## Obserian reconciliation exercise

For data quality examples, use the localized published guide from
`lib/website/data-quality-guide.ts`. The data comes from slide 8 of the supplied
Obserian presentation. Order 10497 has a numeric difference, 10517 has a status
difference and 10533 is absent from the target. The figures are illustrative
and have no specified unit. Keep the localized resource within 1,600 characters.
The product FAQs remain the source for capabilities and deployment questions.
