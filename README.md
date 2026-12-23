# Pocket — personal money tracker

Pocket tracks income and expenses, monthly budgets, custom categories, and recurring entries. It supports offline entry capture and syncs signed-in devices through Supabase Realtime.

## Database setup

For an existing Pocket project, apply [`supabase-upgrade.sql`](./supabase-upgrade.sql) once in the Supabase SQL Editor. It preserves the existing `entries` rows and adds the owner-scoped categories, budgets, and recurring rules tables. For a new project, run `supabase-schema.sql` first, then `supabase-upgrade.sql`.

## Run locally

Open `index.html` in a browser. For account sync, create `config.js` from `config.example.js` and add the Supabase project URL and publishable key. Never use a service-role or secret key in browser code.

## Deployment

GitHub Actions deploys this repository to GitHub Pages. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as repository Actions secrets. The workflow creates `config.js` during deployment, so it is never committed.

Sign into the same account on each device. Row Level Security limits each account to its own data. Entries, budgets, categories, and recurring rules sync when devices are online. When offline, edits are stored in that browser and queued until it reconnects.

## Goals, check-ins, and backups

Create savings goals with target dates and add money toward quarter, half, three-quarter, and completion milestones. Weekly check-ins summarize income and spending and offer one gentle prompt. A daily logging streak can be paused for seven days. Pocket remembers the last category and offers quick presets from recent entries. Save and delete actions offer a brief undo.

Download a full JSON backup and restore it later; restore merges into the current account and skips transactions already present. CSV imports also skip duplicate transactions.

## Features

- Add income and expenses with dates, categories, and notes.
- Review monthly totals, savings rate, entry count, and six-month trends.
- Set category budgets and view spending progress.
- Add custom income or expense categories.
- Schedule weekly, monthly, or yearly recurring entries.
- Import and export CSV. Imports require `date,type,description,category,amount` columns; `note` is optional. Dates use `YYYY-MM-DD` and types are `income` or `expense`.
- Install the HTTPS site on iOS or Android from the browser. The app shell remains available offline.
