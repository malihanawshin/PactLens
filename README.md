# PactLens

Track contract notice deadlines and annual costs in one place. Try the fictional portfolio or add a contract in your own browser. The demo recalculates its sample dates relative to today.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm test` to check the date rules and `npm run build` for a production build.

## How it works

The Next.js and TypeScript app subtracts whole calendar days from each term end date. It compares dates with the browser's local day using UTC date arithmetic to avoid daylight saving offsets. It assumes contracts are active through their end date. The annual total sums entered annual amounts in euros for those contracts.

Use sample data for the demo. By default personal entries live in local storage on one browser and origin. Anyone using that browser profile can see them. Clearing site data removes them. There is no account, cloud database or email delivery yet.

## Neon and Drizzle

1. Create a dedicated PactLens development project in Neon. In Connect, copy the pooled and direct PostgreSQL connection strings with SSL enabled.
2. Copy `.env.example` to `.env.local` if missing. Set `DATABASE_URL` to the pooled URL and `DATABASE_URL_UNPOOLED` to the direct URL and keep this file private.
3. Run `npm run db:migrate` once against this development database and restart the app. After schema changes run `npm run db:generate`, review the SQL, then migrate.
4. Save a fictional contract, refresh and remove it. The tests use isolated PGlite and never connect to Neon.

A configured URL switches the app to Neon. Browser-only records stay in place and are hidden while Neon is active. Each browser gets a random HTTP-only cookie on first save. Only its hash is stored with records. Losing the cookie loses access, while records stay in Neon. This is a development setup without sign-in or abuse protection. Keep cloud writes off public deployments until authentication is ready.

## Deploy

Import only this repository into Vercel with the Next.js preset and default settings. Leave DATABASE_URL unset for the browser-only public demo. Keep private documents outside this repository.

## Roadmap

1. Add month-based notice rules and an explanation of how each deadline was calculated.
2. Add authentication and PostgreSQL for private, cross-device records.
3. Use a protected Vercel Cron route to check daily for upcoming deadlines. Track deliveries to avoid duplicate reminders.
4. Extract terms from synthetic PDFs and require review against quoted source passages before saving.
