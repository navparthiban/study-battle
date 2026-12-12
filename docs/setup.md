# Setup and deployment

The steps behind "Run it from the code" in the [README](../README.md).

## Environment variables

Copy `.env.example` to `.env.local` and fill in your own values. If you have no OpenRouter key, delete that line. Git ignores `.env.local`; never commit it.

## Database and sign-in

1. Run the SQL files in `supabase/migrations/` in order in the Supabase SQL Editor.
2. In Supabase, turn on Google under Authentication → Providers.
3. Under Authentication → URL Configuration, list every address the app runs on (the Site URL and the Redirect URLs). For running locally, add `http://localhost:3000/auth/callback`. A stray character in either, such as a trailing period, breaks sign-in.

## The sample dungeon

The questions for the "Play the sample" button live in `src/lib/questions/sample-set.json` (6 easy, 6 medium, 18 hard). Sign in to the app once so your account exists, then save them to Supabase with your account's email:

```bash
npm run save-sample -- you@example.com
```

It needs `SUPABASE_SECRET_KEY` in `.env.local`. Run it again after editing the file; it updates the existing sample. Until it has been run, the app hides the sample button.

## Deploying

The app is hosted on Vercel (project `study-battle`). Vercel does not deploy on push, so deploy from this folder with the Vercel CLI:

```bash
npx vercel login                          # first time only
npx vercel link --project study-battle    # first time only: connect this folder to the Vercel project
npx vercel deploy                         # preview: try a branch live at a temporary address
npx vercel deploy --prod                  # production: only after merging into main
```

Every variable in `.env.example` must also be set in the Vercel project's Environment Variables (Production and Preview), added with `npx vercel env add NAME production`. `.vercelignore` keeps `.env.local` and other local-only files from being uploaded.
