# PactLens

PactLens tracks contract deadlines and subscription costs so you can decide what to renew, renegotiate, or cancel before the deadline to give notice.

[Try the live demo](https://pactlens.vercel.app/demo) · [Sign in](https://pactlens.vercel.app/) · [Download a sample contract](public/pactlens-sample.pdf)

## How it works

Import a text-based PDF or enter the contract details manually. Review the terms, then save them to your workspace. PactLens calculates the last day to give notice and shows how much you spend each year.

For example, a contract ending on **31 January** with **30 days’ notice** has a cancellation deadline of **1 January**. A seven-day reminder is due on **25 December**.

## Features

- **Contract import** - Extract dates, costs, and renewal terms from English and German PDFs. Review each suggestion against the source before saving.
- **Notice deadlines** - Calculate notice periods in days or calendar months, inspect the calculation, and see projected automatic renewals.
- **Subscription analytics** - Compare monthly and annual costs, track unused seats, and estimate potential savings at renewal.
- **Contract assistant** - Ask about saved records or search PDFs with page citations. PDF text stays in your browser, and local AI is optional.
- **Email reminders** - Set reminders for 90 days, 30 days, 7 days, or 1 day in advance, or for the deadline itself. Verified users who opt in receive one digest on matching days.
- **Private workspaces** - Sign in with Google or email and password to manage your own contracts and reminder preferences.

## Tech stack

| Area | Technologies |
| --- | --- |
| Web app | Next.js, React, TypeScript, CSS |
| Database and authentication | Neon PostgreSQL, Drizzle ORM, Neon Auth |
| PDF extraction | PDF.js, TF-IDF, cosine similarity |
| Contract assistant | BM25 search, Wllama, Qwen2.5 running in the browser |
| Hosting and reminders | Vercel, Vercel Cron, Nodemailer with Gmail SMTP, optional Resend |
| Testing | Node.js test runner, PGlite |

## Screenshot

![PactLens demo dashboard showing annual spend, five active contracts, and upcoming notice deadlines](docs/images/pactlens-dashboard.png)


## Upcoming features

- Check for reminders immediately when a contract or reminder setting changes after the daily check.
- Support business-day and quarter-end notice rules.
- Read scanned contracts with OCR and improve extraction from multi-column PDFs.

## Run locally

With Node.js 22 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Without database credentials, entries stay in the current browser. Run `npm test` to execute the test suite. See the [deployment guide](DEPLOYMENT.md) for cloud workspaces and scheduled email delivery.
