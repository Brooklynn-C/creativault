# CreatiVaulty

A Next.js app for card makers to organize their supply libraries and keep track of upcoming and finished card projects.

- **Catalog**: 3,455 products from Gina K Designs and Concord & 9th, with search, category and color filters, and sorting.
- **Library**: supplies you own, with quantities, a Favorites folder and your own folders.
- **Projects**: upcoming, in-progress and finished cards with photos, tags, notes and the supplies used.
- **Calendar**: holidays, birthdays, occasions with finish-by dates, and the card you made for each one.

Built with Next.js, Supabase (email + password login, database and photo storage) and Vercel.

## Setup

1. Create a Supabase project. In **SQL Editor**, run `supabase/schema.sql`.
2. In Supabase, go to **Authentication > Sign In / Providers > Email** and turn off **Confirm email**.
3. Copy `.env.example` to `.env.local` and fill in the URL and anon (publishable) key from **Project Settings > API**.
4. `npm install` then `npm run dev`.

## Deploy on Vercel

Import the GitHub repo in Vercel and add the two `NEXT_PUBLIC_SUPABASE_*` environment variables.

## Catalog data

`data/catalog.json` was generated from the original Flask app's product database and color scan.
