# Pocket — personal money tracker

Pocket tracks income and expenses and syncs signed-in devices through Supabase. The database schema and per-account RLS policies are in `supabase-schema.sql`.

## Run locally

Open `index.html` in a browser. For account sync, create `config.js` from `config.example.js` and add the Supabase project URL and publishable key. Never use a service-role or secret key in browser code.

## Deployment

GitHub Actions deploys this repository to GitHub Pages. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as repository Actions secrets. The workflow creates `config.js` during deployment, so it is never committed.

The deployed site uses Supabase Auth. Sign into the same account from each device. Row Level Security limits each account to its own entries; new transactions and deletions sync while devices are online.
