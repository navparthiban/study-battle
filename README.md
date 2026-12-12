# Study Battle

A web game that turns your study notes into a turn-based monster battle: upload notes, get multiple-choice questions written by an LLM, and fight a boss with them. See `PLAN.md` for the roadmap.

Built with Next.js (TypeScript), Tailwind CSS, and Supabase.

## Running locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Other commands

```bash
npm run lint    # check code style and common mistakes
npm run build   # production build
```

## Deploying

Live at https://study-battle-navin.vercel.app, hosted on Vercel (project `study-battle`).

Vercel does not deploy on push. Deploy from this folder with the Vercel CLI:

```bash
npx vercel login                          # first time only
npx vercel link --project study-battle    # first time only: connect this folder to the Vercel project
npx vercel deploy                         # preview: try a branch live at a temporary address
npx vercel deploy --prod                  # production: only after merging into main
```

Every variable in `.env.example` must also be set in the Vercel project's
Environment Variables (Production and Preview), added with
`npx vercel env add NAME production`. `.vercelignore` keeps `.env.local` and
other local-only files from being uploaded.

Sign-in only works on addresses listed in Supabase's Authentication → URL
Configuration (the Site URL and the Redirect URLs). A stray character in
either, such as a trailing period, breaks sign-in.

## Database

Run the SQL files in `supabase/migrations/` in order in the Supabase SQL Editor.

### The sample dungeon

The questions for the "Play the sample dungeon" button live in
`src/lib/questions/sample-set.json` (6 easy, 6 medium, 18 hard). Save them to
Supabase, or update them after editing the file, with the email of the account
that should own the row:

```bash
npm run save-sample -- you@example.com
```

It needs `SUPABASE_SECRET_KEY` in `.env.local` and is safe to run again.
