# Spark Revenue Dashboard

Spark is an internal, password-protected revenue dashboard mounted at `/spark`.
Its Turkish dashboard title is `Gelir ve Pipeline Raporu`.
It is intentionally separate from the Presales portal. Spark changes belong in
this file; do not use `PRESALES.md` as Spark documentation.

## Routes

- `/spark` — latest password-protected dashboard; `?year=YYYY` opens an available planning year or refreshed past year
- `/spark/login` — shared internal login
- `/api/cron/spark` — Vercel Cron endpoint
- `/api/spark/refresh` — Spark-session-protected manual refresh
- `/api/spark/temporary` — explicit Spark-session-protected, read-only HubSpot report during a database outage
- `/api/spark/hygiene` — Spark-session-protected CRM editors, active owners, native deal currencies and allowlisted record updates
- `/api/spark/chat` — Spark-session-protected, salt-okunur canlı HubSpot veri asistanı
- `/api/spark/amplemarket/webhook` — legacy authenticated Amplemarket meeting receiver; not used by the dashboard

## Schedule and reporting window

Vercel Cron calls the production endpoint every day at `06:00 UTC` and `11:00 UTC`,
which are `09:00` and `14:00 Europe/Istanbul`. Each report covers the current Istanbul calendar day
and the seven preceding calendar days through `generatedAt`. Annual dashboard populations use
the complete reporting-year date range; weekly movement uses the generation timestamp as its cutoff. Vercel Pro schedules invocations at minute precision.
If moving to an hourly scheduler, restore the 75-minute grace period in
`lib/operations/schedule.ts` and adjust the matching time boundary tests. Environment-variable changes only
reach a new deployment, so redeploy after changing a secret.
Two additional runs use the same protected endpoint. The 31 December 21:00 UTC
job is scheduled for midnight in Istanbul on 1 January. The first-of-month 00:00 UTC
job is scheduled for 03:00 Istanbul, allowing another sync after the monthly quota
reset. There is no exact-minute guarantee or final cut-off. Every run picks up
later HubSpot corrections for prior years. No separate year-end export is needed.

## Sources

- HubSpot API: deals, invoices, orders, associations, owners and drill-down links
- Vercel environment: reporting-year company annual target (explicit total, or legacy `Lisans + Servis` sum)

The executive overview omits the technical weighted-forecast and Invoice-status
explanation banner; the underlying financial rules remain documented below.

The management report includes guaranteed and weighted forecast target coverage,
current-month and current-quarter summaries, a visual 12-month operating view,
an active-pipeline stage funnel, country/vendor/revenue-type/domain composition
charts, a current-year versus carry-over New Business split, and an action-oriented
CRM-hygiene section. Every amount in these sections has a HubSpot record
drill-down. Activity, email and calendar metrics are intentionally excluded because
their integrations are not reliable enough to be management-report sources.
The executive overview has three combinable presentation-only filters: country
(`Tümü / TR / US`), Ereteam domain (`Tümü / DC&AI / EP / IM`), and revenue type
(`Tümü / Lisans / Servis`). Every dimension defaults to `Tümü`. Selections filter
only overview invoices, open orders, active and weighted pipeline, and weekly pipeline
movement; all sections below the overview remain unfiltered. `Lisans` contains
`License` and `SNS`; `Servis` contains every other revenue type. Because revenue type
is multi-select, a mixed record can match both groups. The annual target is company-wide,
so filtered views show the selected segment's contribution against that company target
and never invent a segment target. Active selections also show a persistent combined
scope badge beside the overview heading, so filtered values cannot be mistaken for the
default company-wide view. Persisted records carry country, domain, and all selected
revenue types; breakdown membership is retained as a fallback for older annual records.
Every executive metric card and the target-coverage card opens the shared record dialog
with the currently selected country/domain/revenue scope. These dialogs retain the global
search, sorting, country summary, HubSpot links, and Excel export behavior. Dialog
totals always match the headline formula: amount dialogs sum `amount`; weighted dialogs
sum `weightedAmount`; forecast dialogs (forecast coverage and target coverage) sum
invoice amounts + open-order amounts + deal weighted amounts, with the unweighted
pipeline total shown separately. Every dialog table adds a sortable contribution column
for weighted and forecast modes, and the Excel export includes the same contribution
column plus the calculation kind, with a scope-derived filename. The section navigation remains visible while scrolling and marks the currently active
report section.

### Stored reports and transfer costs

The year selector uses a small PostgreSQL projection of the record ID and report date.
Missing generation timestamps and mismatched annual aliases are excluded. The page reads the
selected report only. Snapshot upserts return IDs. A successful collector returns
the report it saved, while a superseded collector reads back the winning snapshot.
The transaction, lease, current and annual aliases remain in place.

Every successful refresh collects HubSpot once and derives the current Istanbul
year, the following planning year, and all prior reporting years from that same read.
Past years come from deal close dates, invoice dates, order processed dates and
previously known years, starting in 2000. A previously populated year can fall to
zero if its last record is moved. The transaction updates `current` and the
`year:YYYY` rows, with a newer-generation check on each. Reading a stored page
never triggers a HubSpot collection. An explicit refresh or scheduled run updates
the records. PostgreSQL reads use a tagged cache invalidated on refresh.

The following year is labeled `Planlama` and remains mutable:
its future-dated invoices, open orders, active deals, monthly plan, funnel, breakdowns,
and hygiene checks update on every normal refresh. If its target environment variables
are not defined yet, monetary plan values remain visible but target percentages and
progress bars are replaced with `Hedef henüz tanımlanmadı`. The live year is derived
from the actual Istanbul calendar year, not from the persisted snapshot: at the year
boundary the planning year becomes `Güncel` and the preceding year becomes
`Geçmiş`. Past years refresh automatically and support `Veriyi yenile`.
They have no CRM editing, live chat or scenario controls. Their report date is
31 December and the final month, quarter and eight-day movement window belong
to that reporting year. The update time remains the actual collection time.
Current HubSpot status, dates, amounts and associations govern historical results.
An opportunity that was later won leaves the open pipeline for the past year.
Deals without a close date cannot be assigned to a past year, so their undated
hygiene check appears only in current and planning views. Planning views support
editing but hide live chat because relative chat periods refer to the current year.
Source health is stored with each snapshot;
a budget-source failure or a not-yet-defined target is shown as a distinct amber banner
instead of being silently presented as target zero. The header also shows the exact Istanbul update time. Authenticated users can
request a quiet manual refresh at any time, including immediately after a successful
refresh. When PostgreSQL is available, a distributed refresh lease in the snapshot table ensures that only one
collection runs at a time across cron deliveries, manual requests, and separate
serverless instances; the lease is released when collection finishes and its ten-minute
expiry recovers abandoned runs. A concurrent attempt returns an explicit
"already running" error instead of duplicating HubSpot reads. A refresh superseded by
a newer concurrent run reports the newer stored snapshot, never its own older result.
The normal dashboard checks data age locally once a minute. After a 15-minute
delivery grace period, a stale warning appears if the latest successful snapshot
predates the most recently expected daily refresh. A manual refresh only displays
success when the selected report advances to the expected timestamp or a later one.
Budget warnings use the source state for the visible year. Distinguish a malformed
year, a missing report, and an unavailable store. Show a missing backup year separately
if the main archive cannot be queried. If the Spark session is no longer valid, the manual refresh sends the
user to the Spark login page instead of displaying a raw `Unauthorized` response.
Active Spark page requests renew the seven-day signed Spark session so an actively
used dashboard does not unexpectedly lose manual-refresh authorization. Spark session
tokens carry a `spark` audience claim and Spark routes reject tokens without it, so a
Presales session cookie replayed as `spark_session` never grants Spark access. The
Spark login preserves the full `?year=` return target across session expiry.

The shared Spark password stays in place. `lib/spark/session.ts` uses the
cookie and signature helpers in `lib/server` to enforce the Spark audience.
Keep `Referrer-Policy: same-origin` for login before JavaScript loads.
The dashboard checks its own session before accessing a report or backup.
Every private API uses the same Spark session guard. Browser writes from
other origins are rejected before processing. The CRM rules for interpreting
and verifying changes live in lib/spark/hygienePolicy.ts. The route retains
the HTTP contract and calls HubSpot only after validation.

Spark allows six failed attempts per shared ten-minute window. Production uses
the private `spark/v1/login-limit.json` counter throughout Neon outages and
recovery. Conditional writes reserve an attempt before password verification.
The file contains only the window start and random reservation IDs. A success
clears that attempt and earlier attempts. Environments without Blob use the
PostgreSQL bucket. If the configured counter cannot be verified, new logins
pause and existing signed sessions remain valid.

The header provides a temporary privacy view that masks every amount, percentage,
and business record count. While values are hidden, record drill-downs, Excel export,
manual refresh, and the live data assistant are disabled, and every data-derived
geometry (coverage progress bar, target scale, donut chart, monthly composition, and
funnel meters) is flattened so proportions cannot be inferred from shapes. A prominent red status
banner makes the active state clear. The setting survives year switches and browser history navigation. It resets on a page reload,
and it changes presentation only; normal-mode figures and persisted source data remain
unchanged.

### Automatic outage handling

The production Spark server maintains a single rolling copy in the private Vercel
Blob store under `spark/v1/latest.bin`. Each scheduled or authenticated refresh
compresses all years, encrypts them with AES-256-GCM and a fresh nonce, and verifies
the result by reading it back directly. The application key is independent from
Blob access. ETag checks and generation comparisons prevent stale overwrites.
The store holds no separate closing files. Never publish its credentials or data.
The snapshot is readable only through the authenticated Spark surface.

If PostgreSQL is unavailable the normal job can still collect, save and verify the
private copy. A held refresh lease still prevents a second collection. The cron
response exposes `database` and `backup` status separately and fails if neither
destination succeeds. The next successful job writes fresh reports to PostgreSQL
and checks the saved timestamps. When HubSpot is unavailable during recovery, it
tries the last verified copy without moving the live year backwards and reports
the failed source refresh. A later run retries. The backup does not cover other
tables, the public site or the CRM itself.

On a database read failure the server selects the requested year from the private
copy. The `Yedek rapor` view retains filters, report details, Excel, year selection
and manual refresh. Chat and CRM editors remain disabled. A visible tab retries the selected report at most once per due refresh
window when stale or showing the backup. It skips hidden values and active dialogs.
The once-per-minute clock check is local and never calls HubSpot.
The reporting year and timestamp remain visible. Normal database-backed viewing
resumes when the page can read PostgreSQL again.

If neither stored source is available, **HubSpot’tan raporu aç** is the last
fallback. The signed Spark session and explicit report header are required. It
rechecks database availability and fetches an in-memory, private, compressed set
of current, planning and historical reports. This temporary route never writes
to storage or CRM. Same-process cache lifetime is five minutes within one Istanbul
date, with one minute of backoff after failure. Selecting years reuses the set.
No report data is sent to Groq.

### Revenue data assistant

The dashboard includes a password-protected Revenue Data Assistant. Groq is used
only to translate the natural-language question into a constrained query plan.
The server then queries HubSpot live and renders the result deterministically:
single-value questions return a metric card, while record/detail questions return
a table with HubSpot links. Record-table answers can be exported as an Excel
workbook from the chat panel; the export contains the displayed rows (the
assistant response limit is 100 records), the shown column labels, a HubSpot URL
column, and a scope-derived `spark-chat-…` filename. The spreadsheet library loads
only when the export is requested, matching the record-dialog export behavior.
HubSpot result rows are not sent back to Groq for answer
generation. The last five questions and compact result metadata are sent as
conversation context so follow-up questions work. Both sides use the same bounded
context format. Keep record rows and group lists out of follow-ups.
The planner uses Groq strict JSON Schema output with automatic fallback
(`gpt-oss-120b`, then `gpt-oss-20b`) when a model is rate-limited or unavailable,
and receives only question-relevant property catalog entries. Strict constrained
output prevents malformed or schema-incomplete plans. A known Groq shape drift that
wraps the `properties` array in an `items` object is normalized only before the same
Zod, property-catalog and business guardrail validation; other unknown shapes remain
rejected. If a deterministic intent guardrail changes the planned HubSpot object,
fields from the superseded object are discarded and the approved core fields are used.
If both free-tier models are
rate-limited, the API returns an explicit `429` response telling the user to wait and
retry with one period and one metric. The assistant is
read-only, never exposes tokens to the browser, rate
limits requests, and only works with a valid `spark_session`. Calculations use the
approved USD fields. Common Turkish periods (`bu/geçen/gelecek ay`, named months,
`bu/gelecek çeyrek`, `bu/geçen/gelecek yıl`,
`ilk/ikinci/üçüncü/dördüncü çeyrek`, `Q1–Q4`, `yılın ilk/ikinci yarısı`, `H1/H2`,
`YTD/yılbaşından bugüne`, `MTD/aybaşından bugüne`, `bu/geçen/gelecek hafta`, `bugün`,
`dün`, `son N gün` up to 365 days), record type,
amount/count intent and the matching
HubSpot date/amount fields are enforced deterministically after planning. Invalid
or incomplete filters, properties, sorting and aggregations trigger model fallback
instead of returning an over-broad total. Each answer exposes a compact interpretation
of its object, period, measure and filters. Follow-ups also carry the previous validated
query context—not record data—so short period, country and dimension changes retain
the intended object, aggregate and composite/weighted metric. The most recent validated
data context is retained even if an explanatory text turn intervenes. Active pipeline, Won/Lost, open expected orders
and New Business-linked records use the same deterministic definitions as the dashboard.
Every order query is restricted to open pipeline stages, so closed/cancelled orders
are excluded even when the user does not explicitly say `açık`. Explicit
`Cancelled`/`Canceled`/`İptal` stage markers are excluded even if their HubSpot
pipeline metadata is accidentally configured as open.
`Garanti gelir` is a deterministic composite metric: invoiced revenue plus open
orders in the same requested period. The answer shows both components and their total.
`Beklenen fatura/gelir toplamı` uses the same period-based composite calculation:
invoices already issued plus open orders. A request to list or show expected invoice
details remains an open-order record query rather than a composite total. Current-month
expected-invoice detail requests cover the full calendar month, not only month-to-date.
For the current month, issued invoices use the month-to-date cutoff while open orders
use the full calendar month through month-end. Composite business intent is represented
explicitly in the LLM query plan (`metricKind`), so natural paraphrases are not limited
to a fixed phrase list; deterministic code validates and executes the calculation.
`Weighted pipeline`, `ağırlıklı pipeline` and `weighted forecast` sum the live
`hs_projected_amount_in_home_currency` field for active deals; the chatbot does not
recalculate HubSpot's projected amount. Country, owner, stage, vendor, revenue type,
domain and customer breakdown requests retain their validated `groupBy` dimension.
Current-month active and weighted pipeline use the full close-date calendar month,
matching the dashboard rather than stopping at today.

Invoice payment-date wording (`ödemesi/vadesi/due date` plus a period, for example
`ödemesi bu ay olan faturalar` or `vadesi bu hafta gelen faturalar`) targets the live
invoice `hs_due_date` property instead of the billing date `hs_invoice_date`.
Payment dates are forward-looking, so relative due-date periods cover the full
calendar period: `bu hafta` spans Monday through Sunday, `bu ay` the whole
calendar month and `bu yıl` the whole year, while named months, quarters,
half-years, `geçen ay/hafta`, `gelecek ay/hafta`, `gelecek çeyrek` and `gelecek yıl`
keep their standard full ranges. `Vadesi geçmiş/gecikmiş faturalar` returns invoices
whose valid due date is before today in Istanbul, including paid invoices.
Missing and invalid dates are excluded. This describes due dates and makes
no claim about outstanding debt. The condition can be combined with a period (`bu ay vadesi
geçmiş`). Invoice record answers and their Excel export include the `Ödeme tarihi`
column, and a planner-emitted due-date filter on ordinary invoice questions is
replaced by the invoice-date filter so `hs_due_date` is never applied without
payment-date wording.
Invoice queries first validate that the live catalog contains the custom `status`
enum with one option whose internal value case-insensitively equals `invoiced` and
one whose internal value case-insensitively equals `cancelled`. In this portal the
internal values are capitalized: `Invoiced` and `Cancelled`. Validation returns the
cancelled option's exact live internal value, and only records whose custom status
equals that exact value are excluded; blank, `Invoiced`, and any future
non-cancelled value remain included. This rule is shared by the dashboard and
assistant. Never hardcode a casing for the financial exclusion; always use the
live catalog value resolved at refresh or query time.
Deal Open/Won/Lost and order Open filters use virtual state fields derived from
HubSpot closed/won properties and live pipeline metadata. Stage labels are display
values only and are never parsed for state decisions.
Country intent uses the live `country` field on deals, invoices and orders.
`Türkiye`/`Turkiye`/`Turkey`/`TR` map to one canonical Türkiye group;
`Amerika`/`ABD`/`USA`/`US`/`United States` map to one canonical ABD group. The same
canonicalization is applied to user text, live catalog option labels and values, returned
HubSpot rows and grouped output, so object-specific enum spelling cannot produce a false
zero. Turkish suffixes such as `Türkiyedeki` are recognized. Country-only follow-ups
retain the prior validated object, measure and scope.
Customer/company intent such as `Migros'a kestiğimiz faturalar`, `Migros firmasının
siparişleri` or equivalent deal questions uses the virtual `_company_name` field on
all three objects. It is sourced from invoice latest company name, deal name, or an
order's associated deal names. When company-object access is available, the live HubSpot
company association is primary; those object-name fields remain controlled fallbacks for
records without an association. Vendor filtering is reserved for explicit
vendor/seller/producer/partner/business-partner wording and uses `vendor_name`;
for example, `vendorı IBM` or `partneri IBM olan` means vendor IBM. Revenue-type questions
use `revenue_type`; `License` and `SNS` together form license revenue, while the
remaining enum values form service/consulting revenue. Turkish questions such as
`ne kadarı lisanstı?` and `ne kadarı servisti?` use these grouped definitions. On deals, New Business and
Existing Business map to `dealtype = newbusiness|existingbusiness`; invoice and order
questions apply that classification through their associated deals. `vendor_name` and
`revenue_type` are multi-select fields, so a semicolon-separated value matches each of
its selected enums rather than behaving like one combined label.
The assistant receives live enum options for relevant catalog properties. Static
aliases recognize business language; execution resolves them to live enum values.
Service means every current `revenue_type` option except `License` and `SNS`, so a
new HubSpot service enum is not silently omitted. Mixed multi-select records such
as `License;Project` contribute to both license and service breakdown groups.
Ereteam expertise questions use `ereteam_domain` on all three objects: data work
maps to `Data, Cloud & AI (DC&AI)`, finance work to `Enterprise Planning (EP)`,
and marketing work to `Intelligent MarTech (IM)`.
Owner questions use the live HubSpot owner directory. A first name or minor typo is
matched to the nearest unambiguous active owner name before records are filtered;
ambiguous low-confidence names are not guessed.
Breakdowns retain missing classifications as `Belirtilmemiş`, so category totals do
not silently omit records with sparse country, domain or business-type data.
Annual target, remaining target, guaranteed coverage, forecast coverage and total
annual forecast questions are answered deterministically from the persisted Spark
dashboard snapshot of the requested year. Never substitute another year.
Assistant and dashboard use the same country, revenue type and domain filters.
Filtered coverage measures contribution to the company-wide target. Without a
successful budget source and a positive target, show monetary forecasts only.
Guaranteed and expected revenue combine the matching invoice and open-order
groups by key. Their total counts each record once even with multi-select groups.
Unsupported dimensions must be reported. Explicit won/lost takes precedence over
pipeline. Closed results for the current month stop at today. A malformed amount
stops the calculation and reports the affected count. Blank amounts count as zero.
Currency conversion, activity/calendar counts and historical stage
conversion questions return an explicit scope explanation instead of inventing data.

All chatbot business vocabulary is maintained centrally in
`lib/spark/chatKnowledge.ts`: HubSpot field contracts, enum values, Turkish/English
aliases, grouped revenue definitions, planner rules and regression examples. Update
that file first when a new interpretation gap is found; runtime guardrails and the
planner prompt both consume it. Run `npm run test:spark-chat` after every update;
its regression cases are maintained in the same knowledge file.
`lib/spark/hubspot.ts` is the single runtime source for invoice inclusion,
deal-state and open-order classification. Do not duplicate these decisions in the
dashboard or chatbot. The regression suite covers custom invoice status, blank
status inclusion, metadata-based state decisions, live country enum/row aliases,
multi-select revenue grouping, owner matching, date periods, follow-up metric retention,
intent guardrails and field selection.
Metric questions can also return a deterministic multi-value breakdown through a
validated `groupBy` property. For example, a Türkiye/USA country comparison returns
both values and a short calculated difference sentence. Explanation, interpretation,
methodology and conversational questions may return a concise `text` response; live
record rows are still never sent to the planner.
Calendar date boundaries are interpreted at midnight in `Europe/Istanbul`, including
explicit years. A HubSpot datetime at `21:00Z` on 31 December therefore belongs to
1 January in Istanbul and is excluded from the preceding year. First-half/H1 ranges
are 1 January inclusive through 1 July exclusive; second-half/H2 ranges are 1 July
inclusive through the following 1 January exclusive. Quarter ranges use calendar
boundaries: Q1 January–March, Q2 April–June, Q3 July–September and Q4 October–December.
Turkish half-year aliases also accept case suffixes and compact spelling, including
`ilk yarısının`, `ilkyarısının`, `birinci yarı`, and the equivalent second-half forms.

The former manually entered weekly focus/priorities section is intentionally
excluded. The executive summary is generated only from current numerical
metrics: target coverage, reporting-year invoicing, open orders, pipeline and the rolling
seven-day deal movement.

## Environment variables

```text
HUBSPOT_ACCESS_TOKEN=
SPARK_PASSWORD=
SPARK_LICENSE_TARGET_2026=1846145
SPARK_SERVICE_TARGET_2026=4029926
# Management-approved company total; no license/service split is implied:
SPARK_ANNUAL_TARGET_2027=5000000
CRON_SECRET=
AMPLEMARKET_WEBHOOK_SECRET=
```

The existing `DATABASE_URL` and `ADMIN_SESSION_SECRET` variables are reused.
The linked private store supplies `BLOB_READ_WRITE_TOKEN`. The production-only
sensitive `SPARK_BACKUP_KEY` is a 32-byte random key encoded as 64 hex characters.
Keep it stable while a backup may need recovery. Environments without the key
continue to use PostgreSQL and the temporary in-memory fallback.
`NODE_ENV` is supplied by Vercel.
Spark has its own `SPARK_PASSWORD` and `spark_session` cookie; Presales
credentials do not grant Spark access. Secrets must only be stored in Vercel.
`CRON_SECRET` is the standard name Vercel uses to attach the cron Authorization
header. `SPARK_CRON_SECRET` is legacy and can be removed.
`SPARK_ANNUAL_TARGET_<year>` is the preferred company-wide USD total and takes
precedence over the legacy license/service sum. Management approved 2027 at
5,000,000 USD. Production sets only `SPARK_ANNUAL_TARGET_2027=5000000`; no
license/service, country, or owner allocation is inferred. Other years retain their
existing configuration. Redeploy after changing a target. Current/planning snapshot
reads (including backup and chatbot reads) project an explicit total outside the
snapshot cache, updating only target and budget-source health, without refreshing
CRM data or changing snapshot timestamps. Historical archives remain frozen.
Normal collection persists the same configured total on its next scheduled/manual
refresh. Without an explicit total, both legacy component variables are required;
missing/invalid configuration remains a budget-source error, never a guessed target.

## HubSpot field contract

### API transport and credential migration

The 2026-11-12 validation adds fail-closed batch handling: an HTTP 2xx/207
response containing errors or missing updated IDs is not success. Hygiene writes
are read back from HubSpot before the API acknowledges them, including Invoice
`hs_invoice_status = paid`, multi-select enum sets and Invoice-to-Deal links.
Read live field values and state just before each correction. Skip conflicts.
Partial results identify verified changes and other outcomes separately (HTTP 207).
Remove only verified rows. HubSpot has no atomic lock across clients here.
An association batch must cover every requested ID. Resolve omissions with a
single-record read or stop the affected refresh or link action. Association reads follow per-record cursors
and reject repeated cursors rather than silently truncating or looping.
Pipeline questions use `closedate` unless creation-date wording is explicit;
both candidate date fields are cleared before the approved range is installed.
Plain active-pipeline questions cannot inherit a planner-selected weighted metric;
explicit weighted details remain record lists with the projected-amount field.
When expected-invoice intent corrects an invoice plan to orders, known date/amount
sort fields are remapped to the order contract and unsolicited invoice status
filters are removed. Explicit or unknown filters still require catalog validation.
See `docs/spark-validation-2026-11-12.md` for coverage and live-test limitations.

Spark's shared `lib/spark/hubspot.ts` transport pins HubSpot API version `2026-09`:
objects use `/crm/objects/2026-09`, properties `/crm/properties/2026-09`,
pipelines `/crm/pipelines/2026-09`, owners `/crm/owners/2026-09`, and batch
associations `/crm/associations/2026-09`. Deals use the documented canonical
object type ID `0-3` for object endpoints. Dashboard collection, live chat and
hygiene updates all share this transport. Financial fields and reporting rules
are unchanged. Do not automatically retry requests against legacy API versions.

`HUBSPOT_ACCESS_TOKEN` remains the server-only Bearer credential variable; it can
hold the replacement Service Key without introducing OAuth or a new environment
variable. Service Key creation and the production credential cutover must be
verified separately from the API code migration. Spark needs data read/write
access, but does not subscribe to HubSpot webhooks.

The production cutover was completed on 2026-11-12. The `Spark` Service Key
(`61485015`, portal `147286586`) is stored in Vercel under the existing variable.
After explicit user approval, its saved 22 scopes were compared with the legacy
`Spark Dashboard` app (`48480812`): zero missing and zero extra. The legacy app was
retained; the scope expansion did not rotate the new key. All 22 scopes are listed
in the validation report. Fresh production collection and live chatbot reads pass.
The chatbot remains read-only; authenticated hygiene routes perform allowlisted
HubSpot writes. No designated test Invoice/Deal exists, so actual Paid transitions
and association changes remain unverified live; mocked success/error tests and
server-side readback checks do not replace that verification.

Before cutover, check that the new key covers deals, invoices, orders and companies
reads, owners and the property/pipeline catalogs, plus deals/invoices/orders writes
and Invoice-to-Deal associations used by hygiene. Verify the actual available
scopes in the portal rather than copying unrelated historical migration scopes.
Keep the old credential available until live read comparisons and deployment
verification pass. Never paste credentials into chat, logs, source files or commits.

Transport regression tests: `npx vitest run --config vitest.config.mjs tests/unit/spark-hubspot.test.ts`.
They mock the API; passing them is not proof of live scope or record parity.
Before production cutover, compare read-only responses and resulting report totals,
and validate hygiene writes using designated test records in a test account.

References: [API migration](https://developers.hubspot.com/docs/api-reference/legacy/migration-guide),
[object APIs](https://developers.hubspot.com/docs/api-reference/latest/crm/using-object-apis),
[Service Keys](https://developers.hubspot.com/blog/hubspot-service-keys-the-right-api-credential-for-data-integrations).

### Financial fields

- Invoice amount/date: `hs_amount_billed_in_company_currency`, `hs_invoice_date`
- Invoice due/payment date: `hs_due_date`; payment-date intent (`ödemesi/vadesi/due date`)
  filters on it with full calendar periods, and `vadesi geçmiş` means before today.
  `hs_invoice_date` remains the billing date for ordinary invoice-date questions.
- Invoice status: custom enum `status`. The live catalog is validated case-insensitively
  for one `invoiced` and one `cancelled` option, and the cancelled option's exact
  internal value (currently `Cancelled` in this portal) is excluded from every
  financial population; blank, `Invoiced`, and any other non-cancelled value stay
  included. Standard `hs_invoice_status` never filters invoices
  or changes financial metrics; it is monitored only as a CRM-hygiene field and
  every invoice is expected to have exact internal value `paid`.
- Amount parsing: blank or missing amount fields count as `0`; any non-numeric or
  non-finite value (for example `1,000` or `Infinity`) fails the refresh loudly
  instead of silently becoming `0`, so no malformed HubSpot amount can distort totals.
- Order amount/date: `hs_homecurrency_amount`, `hs_processed_date` (internal only)
- Deal amount: `amount_in_home_currency`
- Guaranteed revenue: period invoices + period open orders
- Expected invoice/revenue total: period invoices + period open orders; detail questions list open orders
- Weighted pipeline: sum `hs_projected_amount_in_home_currency` over active deals
- Deal state: `hs_is_closed`, `hs_is_closed_won`, and pipeline stage metadata;
  labels are display-only and are never parsed to decide Open/Won/Lost state
- Order state: pipeline stage metadata; explicit `Cancelled`/`Canceled`/`İptal`
  stage markers are always excluded
- Country: `country` with enum values `Turkiye` and `USA` on deals, invoices and orders
- Vendor: `vendor_name` on deals, invoices and orders
- Customer/company: virtual `_company_name`; direct HubSpot company association first, then invoice latest company name, deal name, or an order's associated deal names
- Revenue classification: `revenue_type`; license revenue = `License` + `SNS`,
  service revenue = all other live enum options
- Multi-select matching: `vendor_name` and `revenue_type` split HubSpot `;` values and match individual selected enums
- Deal business type: `dealtype = newbusiness|existingbusiness`
- Ereteam expertise: `ereteam_domain` with `Data, Cloud & AI (DC&AI)`, `Enterprise Planning (EP)`, and `Intelligent MarTech (IM)`
- New Business: `dealtype = newbusiness` and Closed Won
- Annual target: explicit `SPARK_ANNUAL_TARGET_<year>`; otherwise `SPARK_LICENSE_TARGET_<year>` + `SPARK_SERVICE_TARGET_<year>`

The technical order-date property name is never rendered in the UI.

## Reporting rules

- The global report-year selector changes the entire dashboard dataset. The live year
  uses `current`, the following year uses the mutable `year:<nextYear>` planning snapshot,
  and a past year uses its refreshed `year:<year>` snapshot. Overview country, domain, and
  revenue-type filters remain presentation-only within the selected year's executive
  overview. Past years reflect corrections at each refresh.
  There is no separately frozen year-end version.
- Dashboard populations are canonical and must be reused by every headline metric,
  monthly/quarterly view, stage funnel, breakdown, hygiene classification, all-record
  list and drill-down: invoices require reporting-year `hs_invoice_date` and exclude
  only the exact live cancelled status value; orders require reporting-year
  `hs_processed_date` and Open stage metadata; pipeline deals require reporting-year
  `closedate` and Open state, excluding Won and Lost. Explicit Won/Lost and Closed Won
  New Business sections may use their named closed state. Live weekly movement is
  a separate event-date population as defined below; it must not inherit the annual
  pipeline's close-year filter. The missing-close-date CRM hygiene card also includes
  Open deals without a date to test. Do not recreate looser local variants of the
  annual populations.
- Target coverage is reporting-year non-cancelled invoices plus reporting-year open orders, divided by
  the annual `Lisans + Servis` target. Changing either target variable requires
  a redeploy before it affects Spark.
- Forecast coverage is reporting-year invoices plus reporting-year open orders
  plus weighted active deals whose `closedate` is in the reporting year, divided
  by the same annual target.
- Invoice, order and deal values must use the company/home-currency USD fields
  above. Never substitute example or remembered totals.
- New Business has two populations: all reporting-year invoices/open orders
  linked to any Closed Won New Business deal, and the subset linked to New
  Business deals closed in the reporting year. Carry-over rows are visually
  distinguishable in drill-downs.
- Monthly invoices/orders and weekly new/won/lost records have drill-down
  lists. Monthly invoice, open-order and pipeline detail dialogs show TR and ABD
  amount/count splits alongside the overall total. Older persisted snapshots that
  predate the row-level country field resolve it by record ID from the existing country
  revenue breakdown. Do not duplicate weekly deal movement elsewhere on the page.
- Every visible data column in record-detail tables is sortable in both directions
  from its column header. Text uses Turkish alphabetical ordering; dates, age and
  amounts use chronological or numeric ordering. The active direction is visible in
  the header, and Excel export preserves the filtered, sorted row order.
- Live weekly new deals have `dealtype = newbusiness`, are currently Open, and have
  `createdate` in the rolling window covering the current Istanbul day plus the seven
  preceding calendar days (`Bugün + son 7 gün`), through `generatedAt`. Their planned
  `closedate` may belong to any year or be missing. For example, a deal created in
  November 2026 with a February 2027 close date belongs in live weekly new pipeline,
  while its annual pipeline amount belongs only in the 2027 plan. Live weekly Won/Lost
  records use the same New Business filter, their explicit current state, and `closedate`
  in that same rolling window, including the previous December when the window crosses
  New Year. The planning-year view additionally restricts all weekly populations to
  that plan's close year. New snapshots persist `weeklyMovementScope`; only snapshots
  marked `all-close-years` show `tüm kapanış yılları` on the new-pipeline card, so older
  reports retain their original scope. Amounts, counts, and drill-downs use the same rows.
- The 12-month operating table shows all reporting-year non-cancelled invoices, reporting-year open orders, active
  close-date pipeline and HubSpot projected weighted pipeline for every month in
  the reporting year. The collapsed row identifies the actual completed months
  and keeps their totals and record links, including active and weighted pipeline. Users can expand the row to restore all 12 monthly rows;
  the current and future months always remain detailed.
- Revenue breakdowns use `country`, `vendor_name`, `revenue_type`, and
  `ereteam_domain`. Missing values remain visible as `Belirtilmemiş`. Vendor and
  revenue type are multi-select fields, so category totals may overlap. The chart
  legend amounts are invoice plus open-order totals and are explicitly labeled
  `Fatura + açık order`. Negative groups use a signed chart with a zero baseline
  and an explicit net total. The remaining-target dialog shows target less
  guaranteed revenue separately from the weighted forecast calculation.
- CRM hygiene shows overdue, missing-close-date, missing-owner and
  missing-amount active deals; the missing-amount check flags only blank or
  zero amounts, because negative amounts are legitimate adjustment values and
  stay in pipeline totals unflagged. Operational deal checks use reporting-year Open deals,
  except the missing-close-date check, which necessarily inspects Open deals without
  a date and is the only explicit reporting-year date exception. Separate classification cards check reporting-year
  invoices, reporting-year open orders, and reporting-year active deals for missing
  `country`, `vendor_name`, `revenue_type`, or `ereteam_domain` values; multi-select
  fields are flagged when no selected enum remains after splitting semicolon values,
  so a semicolon-only value cannot hide as classified. A separate
  reporting-year Invoice card tracks records whose `hs_invoice_status` is not exact
  `paid`; another reporting-year Invoice card tracks records with no associated Deal.
  These hygiene checks must never alter the canonical Invoice population. Detail rows
  identify whether the affected HubSpot record is an Invoice, Order, or Deal. A record
  may appear in more than one action group. By default the compact hygiene summary displays
  only checks with affected records and checks awaiting a data refresh. Known-zero checks
  are condensed into one `kontrol temiz` row and can be expanded without changing data;
  clicking a non-zero count opens its record details. Persisted snapshots
  created before either Invoice check show the relevant card as awaiting a data refresh rather
  than implying a zero result. Manual-refresh diagnostics stay on the server.
  Short screens retain the dialog heading and close button. Filters can collapse
  to leave room for vertically and horizontally scrollable records.
- All ten CRM-hygiene checks have correction controls in their record-detail dialog.
  In addition to `country`, `vendor_name`, `revenue_type`, `ereteam_domain`,
  Invoice-only `hs_invoice_status = paid`, and Invoice-to-Deal linking, Deal editors
  support `closedate`, `hubspot_owner_id`, and native `amount`. Overdue and missing
  close dates use a date picker restricted to today or later; the server validates
  real calendar dates and writes midnight in Europe/Istanbul, preserving the selected
  reporting year. Owner choices come from the live non-archived owner directory and
  are validated again before writing. Amount entry shows the deal's live
  `deal_currency_code`, accepts finite nonzero amounts (including negative adjustments),
  and writes only `amount`; never write the computed USD `amount_in_home_currency`.
  The server verifies each deal's currency before and after amount updates, and bulk
  amount updates require every selected record to have the same explicit currency.
  Invalid, mixed-currency, missing-record, and read-only-property writes fail closed.
  Classification values are validated against the live enum catalog before the
  HubSpot update. Users can update one record or select up to 50 records for one bulk
  update. Non-Paid Invoice rows expose direct `Paid yap` and `Seçilenleri Paid yap`
  actions rather than a general status selector. Invoice rows with no Deal association
  expose a Deal selector; the server verifies that both records still exist and that the
  Invoice is still unassociated before creating the HubSpot association. Checkbox properties support multiple values, and mixed object selections use
  only enum options common to every selected object type. Successful writes immediately
  remove the corrected records from the current browser's hygiene card and dialog; the
  shared dashboard snapshot is fully reconciled by the next manual or scheduled refresh.
  Correcting a close date clears that record from both date-issue groups. Owner and
  amount updates clear their respective checks; unrelated issues remain. A success
  notice tells the user to refresh the report totals. Archived views expose no editor
  or association action. Every write is verified by reading the property or association
  back before the client removes the issue. No live CRM record is modified merely to
  test these editors; mocked route tests and browser tests with fixtures do not prove
  a production write. Existing Deal write and owner read scopes cover the new controls;
  no broader CRM access is needed.
  The HubSpot private app therefore
  requires `crm.objects.deals.write`, `crm.objects.invoices.write`, and
  `crm.objects.orders.write` in addition to the existing read scopes.
- On 2026-09-23, all 1,830 existing HubSpot Invoice records were normalized to
  `hs_invoice_status = paid`; the hygiene card continuously catches future drift.
- Current-month open deals use `closedate` and exclude Closed Won and Closed Lost.
- Monthly, breakdown, funnel, New Business and hygiene values expose record-count
  drill-downs in one shared modal; only one record detail modal is open at a time.
  Every record detail modal closes from its close button, backdrop, or the Escape key.
  The stage-funnel header also provides one deduplicated list of all active deals
  represented across the reporting-year funnel stages. The monthly-operation header
  provides equivalent complete reporting-year lists for non-cancelled invoices and
  Open orders.
  Every record-detail modal can export its current rows to an Excel workbook with
  record metadata and HubSpot URLs. Deal rows show a sortable `Deal type` column with
  `New Business` or `Existing Business`; the value is searchable and included in Excel.
  Text, object-type, stage, owner, and country
  filters apply to the displayed count, amount, table, and Excel export. The
  modal summary cards update with those filters and show record count, total amount,
  weighted amount when available, and TR/US amount-count splits when country data is
  available. The spreadsheet library loads only when export is requested.
  Record-detail tables do not show a separate company column because company data is
  not reliably populated by HubSpot and the record names already contain the useful
  company context.
- Do not show Pipeline Health Score, external meetings, manually entered focus
  items, Business Development or automatically invented action priorities.
- The executive summary is numeric and source-derived.

## Pipeline win scenarios

The current/planning report includes a collapsible `Bu işler kazanılırsa?`
workspace immediately after the executive overview and before the monthly operating
view. The collapsed entry remains visible without navigating to the funnel.
It is a presentation-only, page-session scenario;
no HubSpot write, shared scenario storage, automatic save, or change to canonical
report metrics occurs. Reloading or changing report year clears the draft. Closing
and reopening the workspace preserves it within that page. Quick allocations and
reset support one-step undo. The split button identifies the two affected years. Archives omit it, and
privacy mode hides all scenario values, records, inputs, and data-derived geometry.
The user can switch between independent A and B drafts and copy one into
an empty draft. Both recalculate against the same data. Comparison uses B minus
A for revenue, annual contributions, target metrics (when available) and
unallocated amounts. Invalid allocations do not contribute. Switching drafts
clears the undo buffer. Privacy mode hides comparison as well as both drafts.
The workspace always uses the complete company scope and the selected report year,
independently of executive-overview filters; its scope is explicitly labeled.

`scenarioDeals` is optional for backwards-compatible persisted snapshots. A refresh
adds all metadata-derived Open deals, spanning close years and missing close dates,
without widening annual pipeline/funnel/month populations. It reuses the same
HubSpot collection and association reads. Every candidate includes USD deal amount,
all-year linked non-cancelled Invoice + Open Order amount (`committedAmount`), and
whether any nonzero financial row links multiple distinct deals (`sharedCommitment`).
Shared financial records are not allocated speculatively; affected deals are blocked
until their association/allocation is resolved. Missing or nonpositive deal amounts
and deals with no remaining balance cannot be selected. Only linked records can be
reconciled; unassociated invoices/orders cannot be matched automatically.

The deal picker defaults to the selected report close year and ascending close date.
A close-year selector offers every observed year, the report/next year, all years,
and undated records. Date sorting supports both directions; missing/invalid dates
always sort last. Dates and year boundaries use Europe/Istanbul, and each row shows
its full close date. Search combines with these list controls. Changing the list
filter/sort never removes selected deals or changes scenario totals; hidden selected
rows remain editable below and a notice explains that they are outside the list.

Users select multiple deals and explicitly enter additional invoice amounts in the
report year and up to ten following years. Blank entries never default to full deal
value. Available additional value is `max(0, deal USD amount - linked all-year
non-cancelled invoices - linked all-year open orders)`, calculated in cents.
Year allocations must be unique, finite, nonnegative USD amounts with at most two
decimal places, and their total must not exceed available additional value. Invalid
or disappeared/closed candidates contribute nothing and show a correction notice;
partly allocated candidates contribute only entered amounts, with the unallocated
balance explicitly shown. Refreshes revalidate drafts against the new source amounts.

Scenario total = selected-year canonical Invoice + Open Order total + valid selected
additional invoice allocations for that year. Selected deals are assumed won at 100%;
weighted pipeline is never added. The panel shows baseline, incremental contribution,
scenario total, target coverage, change in percentage points, remaining target or
surplus, and additional contributions per year. Future-year contributions do not
pretend to be full future-year totals. Missing targets suppress percentages and
remaining-target calculations while keeping monetary effects visible. Mobile users
have a sticky compact total and a link to full results. Search, selection, removal,
add-year, full-report-year allocation, two-year split, and reset controls are keyboard
accessible. No additional API, credentials, or CRM permissions are required.

Validation: `tests/unit/spark-scenario.test.ts` covers cross-year math, unknown/partial
allocations, over-allocation, malformed inputs, shared links, duplicate years/records,
refresh reconciliation, cents, and missing targets. Collector tests verify scenario
population separation and all-year linked financial deductions. Browser checks use
synthetic records only; they do not create or modify HubSpot records.

## Legacy Invoice exchange-rate recovery

- HubSpot's standard Invoice `hs_exchange_rate` is a read-only system value.
  Direct CRM PATCH and both CREATE/UPDATE imports reject it with
  `READ_ONLY_VALUE`; never delete records merely to map that field in an import.
- The legacy migration populated the system value indirectly: set the portal's
  live currency conversion rate, create the Invoice as Draft with its line item
  and associations, finalize it as Open, then set it to Paid. A Paid Invoice
  retains the rate captured at creation when the live portal rate later changes.
- For a repair, first match source rows deterministically by normalized Invoice
  name, `hs_invoice_date`, `hs_currency`, and `hs_subtotal`. Restrict the source
  population to the requested historical date range and do not use
  `hs_exchange_rate` as a reporting-population filter.
- Before any write, back up every source Invoice property, company/deal/contact
  association, line item and the full currency-rate history. Keep a per-source
  checkpoint containing replacement Invoice and line-item IDs.
- For each affected non-USD Invoice, temporarily set the portal currency rate to
  the desired final `hs_exchange_rate`, wait for HubSpot's rate cache, create a
  Draft replacement, recreate its line items and exact associations, then move it
  through Open to Paid. Verify rate (six-decimal tolerance), date, currency,
  subtotal, status, name, line items and associations before archiving the source
  Invoice and its old migration line item.
- HubSpot currency propagation is eventually consistent. If a replacement sees
  the previous rate, archive only that unverified replacement and its new line
  item, keep the source, wait 10 then 20 seconds, and retry without reposting the
  same rate. Retry transient `408`, `429` and `5xx` responses. Always restore each
  currency's original live rate in a `finally` path.
- After a rebuild, verify that every checkpoint is complete, every replacement
  matches its source row, all source IDs are inactive, no untracked replacement
  remains, all relationships match, and the portal rates equal their initial
  values. Inspect `hs_exchange_rate` and `hs_invoice_status` property history for
  every protected reporting-year Invoice and require zero migration-time changes.
- On 2026-09-23 this procedure rebuilt 505 pre-2026 Invoices (55 EUR, 447 TRY,
  3 GBP), while 1,180 already-correct historical Invoices remained untouched.
  Three spreadsheet rows with no HubSpot record were excluded. One additional
  Gilead row was matched safely by date, currency and subtotal despite its Excel
  name ending in `1/2` and HubSpot `invoice_name` ending in `1/3`. Final verification found 1,830
  active Paid Invoices, 505 valid replacements with 505 line items and all original
  company/deal associations, no orphan replacements, and zero migration-time
  changes across all 145 Invoices dated 2026 or later. Portal rates were restored
  to GBP `1.336`, EUR `1.146`, and TRY `0.0205`.
- The recovery requires Invoice and line-item read/write plus
  `settings.currencies.read` and `settings.currencies.write`. `crm.import` is useful
  only to prove the read-only import failure and is not part of the rebuild.

## Legacy Amplemarket webhook

The receiver and stored `SparkAmplemarketEvent` records remain available for
legacy integrations, but Spark no longer reads or reports Amplemarket data.

The live dashboard uses a minimal management-report hierarchy: branded dark
header, target/revenue/pipeline summary, compact weekly pipeline movement, month
and quarter cards, visual 12-month composition, color-separated stage flow, split
New Business cohorts, revenue charts, and CRM hygiene. Record
details open in one shared modal rather than expanding the page. Million-scale
compact values always show two decimal places. Responsive behavior is verified at
320px, 375px, 390px, and 768px widths for the dashboard, CRM detail editor, and chat;
the page must not introduce root-level horizontal overflow, while wide data tables
remain horizontally scrollable inside their own containers.
On phones, executive filters start collapsed with the active scope visible.
The first two cards show guaranteed revenue and forecast, including the weighted
amount and the remaining company target when available and unfiltered. Source,
freshness and warning indicators stay above the cards.
The report supports light and dark themes on desktop and mobile across the dashboard,
detail dialogs, and data assistant. The explicit browser choice is persisted locally;
without a saved choice, Spark follows the operating-system color preference. The
resolved theme is applied before the first paint by a small inline script on `/spark`
that resolves the persisted choice or the system preference onto the root element's
`data-spark-theme` attribute; dark CSS overrides key off that root attribute, and the
theme toggle and system-theme sync keep it current, so a reload or a report-year
navigation never flashes the light theme before the dark theme.
On phones the report header, footer, viewport theme color and overscroll
background use the same navy. Keep controls, dialogs and the assistant clear
of the safe area in both orientations. The document background is scoped to
the mounted report so it cannot affect the public site.

## Commands

```bash
npm run check
npm run build
npm run check:release
```

Follow the full release checklist in `README.md`. After release, verify
`/spark/login`, `/spark`, `/api/spark/status` and one authorized
`/api/cron/spark` refresh. Inspect the database and private backup flags
separately. Confirm the report timestamp and source before reporting success.

## Calculation details and bulk correction results

“Nasıl hesaplanır?” explains the reporting period and filters of the executive
overview. Record dialogs and the second Excel sheet (“Kapsam”) carry the
applicable calculation, reporting period, source, Istanbul timestamp, filters
and counts. The first worksheet (“Kayıtlar”) preserves the displayed data and
sort order. Company targets stay company-wide. Monthly, weekly and historical
calculations have their own date boundaries. Spark assistant explanations use
the resolved query or snapshot scope independently of overview controls.
These explanations and rows stay out of Groq follow-up context.

Bulk hygiene responses distinguish verified, conflicting and failed records
with bounded reasons. Only failed records still present can be selected for
an explicit retry. A lost response never starts another write. Users can
refresh without closing the dialog. Only a later, confirmed report of the
same year and check can report how many issues remain. Missing groups and
stale timestamps do not constitute success.

## Spark-only operational status

The signed Spark session authorizes GET /api/spark/status. The “Sistem durumu”
panel hides in privacy mode. No messages or email are sent. The panel polls
while visible every 15 minutes. The server reuses a result for up to five minutes.
A missing or overdue daily run is displayed even if the scheduler stopped.
Reports, article availability, assistant replies and archive synchronization
are checked independently. See WEBSITE_AI.md for the daily service checks.

The monthly limit is 5 GB. Alert levels are 70%, 90% and exhausted. When configured,
the server reads the current project transfer estimate using only GET on the
fixed Neon project endpoint with NEON_USAGE_PROJECT_ID and NEON_USAGE_API_KEY.
The production deployment uses a project-scoped key provisioned on 14 December
2026. Keep the key sensitive and both variables restricted to production.
The project key has Editor permissions in Neon. Never use it for mutations.
After rotation, verify that the authenticated status response reports
`quota.source` as `neon` and compare its value with the project dashboard.
If the provider reading is unavailable,
the most recent reading can be shown with its timestamp for up to 26 hours
within the same UTC month. Otherwise the panel explicitly labels the sum of
measured result sizes as an estimate. A provider quota denial takes priority.
No provider response, API key, CRM content or SQL text is stored in telemetry.

SiteTransferDaily contains UTC date, area, query count and approximate bytes
of serialized results. Only successful calls count. Cached responses, writes
to the monitoring table, protocol overhead and unrelated applications are
excluded. The data starts at installation. The migration is additive and
idempotent. On recovery the application can create the same table if absent.
Portal reads and writes continue independently of telemetry availability.
Daily maintenance retains the current day and up to 62 earlier days.
