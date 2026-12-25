# PactLens

Track contract notice deadlines and annual costs in one place. Try the fictional portfolio or add a contract in your own browser. The demo recalculates its sample dates relative to today.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm test` to check the date rules, migration, input validation and workspace isolation. Run `npm run build` for a production build.

## How it works

The Next.js and TypeScript app subtracts whole calendar days or months from each term end date. It compares dates with the browser's local day using UTC date arithmetic to avoid daylight saving offsets. It assumes contracts are active through their end date. The annual total sums entered annual amounts in euros for those contracts.

Without `DATABASE_URL`, personal entries stay in local storage for the current browser and origin. Anyone using that browser profile can see them. Clearing site data removes them.

## Phase 2 — PostgreSQL storage

PactLens can now save contracts to Neon through Drizzle ORM. We verified the migration against a live development database by saving and retrieving a fictional contract, checking that a second workspace could neither read nor delete it, and removing the test record.

## Phase 3 — Neon Auth and personal workspaces

With Neon configured, open `/auth/sign-in` to register with email and password or continue with Google. The public `/demo` route shows fictional records without opening a personal workspace.

Each account has one personal workspace. Every contract action checks the Neon session and derives the workspace from the authenticated user ID. Signing back in restores access. Browser-only and legacy anonymous records are never automatically assigned to an account.

## Phase 4 — Review a PDF

Choose **Import PDF** on the dashboard or at `/demo`. Try the [two-page sample](public/pactlens-sample.pdf) or choose a text-based English or German PDF up to 10 MB, 50 pages and 300,000 text characters. The sample should suggest Willow Peak Systems GmbH, €2,400 per year, 31 December 2028, three months of notice and automatic renewal every 12 months.

PDF.js reads the document locally. A nearest-neighbor classifier compares lines with labeled English and German examples using TF-IDF and cosine similarity. Field-specific parsers normalize dates and amounts. Check the original document against the page excerpts, correct any fields and confirm before saving. Only the approved fields go to the account. The public demo never saves changes.

The classifier is experimental. It can miss line breaks, tables, unusual wording, and exceptions. Missing or conflicting values require manual review. Use OCR first for scans. Business-day calculations, per-seat prices and automatic currency conversion are outside this version. The worker is copied from the installed PDF.js package by `npm ci`. If install scripts are disabled, run `npm run postinstall`.

## Phase 5 — Notice deadlines and renewals

Select a date under **Give notice by** to see how it was calculated. Choose **Edit contract** in your personal workspace to change existing terms. Days include weekends and holidays. Months use the same day number in the target month, falling back to its last day when needed. For example, 31 December 2028 minus three months gives 30 September 2028. No holiday or delivery adjustments are applied.

English and German clause patterns suggest renewal status, interval and notice units for review. Unknown status is the default. For automatic renewals with a known interval, the next projected notice is calculated from the original end date. A projection does not confirm renewal, move a missed deadline or change spending. Update the term manually when confirmed. Check special conditions such as quarter-end cutoffs in the original document.

Existing installations should run `npm run db:migrate` before using this version. Old day-based notices are retained.

## Phase 6 — SaaS subscriptions and spend

Try the interactive simulator at `/demo#subscriptions`. In your workspace, choose **Subscriptions → Add subscription** or select an existing contract and choose **Add SaaS details**. You can also enable SaaS tracking when reviewing a PDF. Enter the product, category, billing cycle, price, seat counts and term details. Choose **Edit** to update a plan. Uncheck tracking and save to keep the contract without SaaS details.

Each plan belongs to one contract. Its cost is already included in the contract total. Annual spend uses the billing price multiplied by 12 for monthly billing and by purchased seats for per-seat plans. The monthly figure averages annual spend over 12 months. Ended plans remain in the inventory but are excluded from active totals.

Potential annual savings assume unchanged per-seat prices and keep the largest of the assigned count, minimum commitment and one seat. Flat-rate plans contribute no seat savings. For example, 10 seats at €12.50 monthly cost €1,500 annually. With six assigned and a minimum of eight, removing two at renewal could save €300 per year. The sliders only model scenarios. No vendor account is connected and no licenses are actually removed.

Run `npm run db:migrate` when upgrading a database from Phase 5. The migration adds an optional JSONB field. Existing contracts keep their annual costs until you explicitly opt into tracking.

## Phase 7 — Contract assistant

Open `/demo#assistant` for the public demo or choose **Assistant** in your workspace. No new environment variables are required.

- **Saved records** uses the visible workspace or selected contract. Ask about annual spending, SaaS seat savings, renewal status or upcoming deadlines. These answers use deterministic calculations and list the records used. This mode handles specific question patterns.
- **PDF search** supports up to five text PDFs per session. Choose **Try sample PDF** and ask “When are invoices payable?” to see the 14-day term on page 2. Use **Search in** to restrict retrieval to one document. Existing saved records do not include PDF content, so attach the original for questions about clauses.
- **Enable local AI** downloads [Qwen2.5 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) from Hugging Face (about 491 MB). Wllama loads the model in a browser worker and can cache the weights locally. Use a recent browser on localhost or HTTPS. Search works without the model.

Retrieval splits pages into overlapping excerpts, applies English and German synonym groups and ranks passages with BM25. Up to four excerpts go to the local model. A draft must match text in a source sentence. The assistant shows the complete sentence and its citation, or falls back to a search excerpt if the draft cannot be checked. Matching text alone does not establish that the clause applies. Read the source and verify any exceptions.

PDF text and questions stay in browser memory. Changing the source clears the conversation. Leaving the assistant, reloading or switching workspace clears the conversation and attachments. Questions are evaluated independently. The local model download may remain cached. No vector database, external inference API or change to Neon is needed.

## Neon and Drizzle

1. Create a dedicated PactLens development project in Neon. In Connect, copy the pooled and direct PostgreSQL connection strings with SSL enabled.
2. Copy `.env.example` to `.env.local` if missing. Set `DATABASE_URL` to the pooled URL and `DATABASE_URL_UNPOOLED` to the direct URL and keep this file private.
3. Run `npm run db:migrate` once against this development database and restart the app. After schema changes run `npm run db:generate`, review the SQL, then migrate.
4. Enable Neon Auth on the same development branch. Set `NEON_AUTH_BASE_URL` to its Auth URL, including the path. Generate a private `NEON_AUTH_COOKIE_SECRET` with `openssl rand -hex 32`. Put both values in `.env.local` and restart the app. Use localhost with email/password and Google enabled.
5. Sign in, save a fictional contract, refresh and sign out. Check that the signed-out browser cannot open the workspace. Sign in again to check persistence, then remove the record. The automated tests use isolated PGlite and never connect to Neon.

If the database is configured but the Auth settings are missing, cloud access stays disabled.

## Phase 8 · Deadline reminders

Open [/demo#reminders](http://localhost:3000/demo#reminders) to preview a dated email using fictional contracts. Select 90, 30, 7 or 1 day before the notice deadline, or the deadline itself. Defaults are 90, 30 and 7 days. The preview is temporary and works without credentials. Run `npm test` to exercise migrations, simulated delivery and overlapping runs with in-memory PostgreSQL and a mock sender.

The monitor uses UTC dates and the same calendar-month rules as the dashboard. Each verified, opted-in workspace gets at most one digest per matching day. A message contains vendor names, notice dates, term ends and automatic renewal flags. It excludes PDFs, prices and projected renewals. A check only covers that UTC day. Missed dates are not backfilled.

### Activate later

1. Configure the hosted workspace as described below. Check the target database and apply `npm run db:migrate` including `0003_reminders.sql`. The app needs read access to the Neon Auth user table on that branch.
2. In Vercel production settings, generate a fresh `CRON_SECRET` with `openssl rand -hex 32`. Keep `REMINDER_MODE=preview` initially. All reminder variables are server-only. Never commit secrets.
3. Deploy to production. [Vercel Cron](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) calls `GET /api/cron/reminders` daily on the 08:00 UTC schedule in `vercel.json`. Check the function logs. For a manual read-only check after migration, use the same path with `?preview=1` and an Authorization header containing Bearer followed by the cron secret. It returns aggregate counts without claiming or sending any emails.
4. Verify a sender domain in [Resend](https://resend.com/domains), create a sending-only key and set `RESEND_API_KEY` and `REMINDER_FROM` (an address on that domain). Set `REMINDER_MODE=live` and redeploy. Sign in with a verified email, open Reminders in My workspace, select email delivery and save. Uncheck and save to opt out.

A database claim per workspace and UTC date prevents overlapping sends. Transient errors get one immediate retry using the same [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Accepted means provider acceptance, not inbox delivery. For a failed run, invoke the authenticated route again the same UTC day. Interrupted claims become eligible after five minutes. This small-workspace implementation sends sequentially within a 60-second function budget. For larger volumes, queue deliveries and enforce provider rate limits.

## Deploy

Import only this repository into Vercel with the Next.js preset and default settings. Leave DATABASE_URL unset for the browser-only public demo. For a hosted workspace, configure the database and Auth variables in Vercel, use a unique production cookie secret, and add the exact deployment origin to Neon Auth. Follow the [Neon production checklist](https://neon.com/docs/auth/production-checklist) for email verification, SMTP and Google credentials. Keep private documents outside this repository.

## Roadmap

1. Add password recovery and email verification screens.
2. Support contract-specific quarter-end and business-day rules.
3. Expand extraction tests to cover multi-column layouts and scans.
