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

The Next.js and TypeScript app subtracts whole calendar days from each term end date. It compares dates with the browser's local day using UTC date arithmetic to avoid daylight saving offsets. It assumes contracts are active through their end date. The annual total sums entered annual amounts in euros for those contracts.

Without `DATABASE_URL`, personal entries stay in local storage for the current browser and origin. Anyone using that browser profile can see them. Clearing site data removes them.

## Phase 2 — PostgreSQL storage

PactLens can now save contracts to Neon through Drizzle ORM. We verified the migration against a live development database by saving and retrieving a fictional contract, checking that a second workspace could neither read nor delete it, and removing the test record.

## Phase 3 — Neon Auth and personal workspaces

With Neon configured, open `/auth/sign-in` to register with email and password or continue with Google. The public `/demo` route shows fictional records without opening a personal workspace.

Each account has one personal workspace. Every contract action checks the Neon session and derives the workspace from the authenticated user ID. Signing back in restores access. Browser-only and legacy anonymous records are never automatically assigned to an account.

## Neon and Drizzle

1. Create a dedicated PactLens development project in Neon. In Connect, copy the pooled and direct PostgreSQL connection strings with SSL enabled.
2. Copy `.env.example` to `.env.local` if missing. Set `DATABASE_URL` to the pooled URL and `DATABASE_URL_UNPOOLED` to the direct URL and keep this file private.
3. Run `npm run db:migrate` once against this development database and restart the app. After schema changes run `npm run db:generate`, review the SQL, then migrate.
4. Enable Neon Auth on the same development branch. Set `NEON_AUTH_BASE_URL` to its Auth URL, including the path. Generate a private `NEON_AUTH_COOKIE_SECRET` with `openssl rand -hex 32`. Put both values in `.env.local` and restart the app. Use localhost with email/password and Google enabled.
5. Sign in, save a fictional contract, refresh and sign out. Check that the signed-out browser cannot open the workspace. Sign in again to check persistence, then remove the record. The automated tests use isolated PGlite and never connect to Neon.

If the database is configured but the Auth settings are missing, cloud access stays disabled.

## Deploy

Import only this repository into Vercel with the Next.js preset and default settings. Leave DATABASE_URL unset for the browser-only public demo. For a hosted workspace, configure the database and Auth variables in Vercel, use a unique production cookie secret, and add the exact deployment origin to Neon Auth. Follow the [Neon production checklist](https://neon.com/docs/auth/production-checklist) for email verification, SMTP and Google credentials. Keep private documents outside this repository.

## Roadmap

1. Add password recovery and email verification screens.
2. Add month-based notice rules and an explanation of how each deadline was calculated.
3. Use a protected Vercel Cron route to check daily for upcoming deadlines. Track deliveries to avoid duplicate reminders.
4. Extract terms from synthetic PDFs and require review against quoted source passages before saving.
