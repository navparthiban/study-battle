# Study Battle

<img src="docs/images/battle.png" alt="A battle in the sample dungeon: a pixel-art knight faces a green Slime, with health bars for both and a multiple-choice question below" width="480">

Study Battle is a web game that turns your own study notes into a turn-based monster battle. Upload a PDF or paste your notes, and an AI writes multiple-choice questions from them: right answers land hits and dodge attacks, wrong answers cost you health. It is for students who would rather fight a Dungeon Witch than reread their notes.

## Try it

1. Open https://study-battle-navin.vercel.app and sign in with Google.
2. Press **Play the sample** to start right away with ready-made logic and math puzzles.
3. To use your own material, press **New dungeon**, add a PDF or paste notes, and pick a difficulty.

You fight through three rooms and then a boss, who brings back the questions you missed. Your dungeons are saved to your account so you can replay them.

Your notes are sent to outside AI services to write the questions, so don't upload anything private. AI-written questions can also be wrong. The app's [privacy page](https://study-battle-navin.vercel.app/privacy) has the details.

## Run it from the code

You need [Node.js](https://nodejs.org) 20.9 or newer, a [Supabase](https://supabase.com) project with Google sign-in turned on, and a Gemini API key. An OpenRouter key is optional, as a backup.

```bash
npm install
cp .env.example .env.local    # then fill in your own keys
npm run dev
```

Before the first run, set up the database by following [docs/setup.md](docs/setup.md), which also covers the sample dungeon and deploying. Then open http://localhost:3000.

```bash
npm test         # run the tests
npm run lint     # check code style and common mistakes
npm run build    # production build
```

## Built with

- Next.js, React and TypeScript, with Tailwind CSS
- Supabase for the database and Google sign-in
- Gemini to write the questions, with free OpenRouter models as a backup
- Vitest for tests, and Vercel for hosting

I built it by directing [Claude Code](https://claude.com/claude-code): I decided what to make and tried each feature, and Claude wrote the code. [PLAN.md](PLAN.md) records the decisions and problems along the way.

## License

You may run the code on your own computer for personal use. All other rights are reserved; see [LICENSE](LICENSE). The sprites and fonts come from other artists and keep their own licenses, listed in [CREDITS.md](CREDITS.md).
