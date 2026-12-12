# Study Battle

A personal project. In this file, "I" is the owner and "you" is Claude.

## Project

- **Vision:** **Study Battle** — a game that turns your own study notes into a turn-based monster battle. Upload a PDF or paste notes, an LLM writes multiple-choice questions from them, and you fight a boss: right answers deal damage, wrong answers cost you HP. Pokémon-*style* (turn-based battles, HP bars, types, pixel art) but with original creatures and names, not Nintendo's. Later: live PvP against a classmate on the same material, topics as "types" so the boss is strong where you are weak, and a collection of mastered concepts. Built first for me to study with; classmates sign in and battle their own notes.
- **Platform:** Web app. Next.js (TypeScript) on Vercel (deployed with the Vercel CLI), Tailwind CSS, Supabase for the Postgres database and Google sign-in. LLM: Gemini free tier first (several Gemini models as backups), then OpenRouter free models as a last resort.
- **Status:** The single-player game is live. `PLAN.md` says what is done and what is next.

## Commands

```bash
npm install      # install dependencies
npm run dev      # run locally at http://localhost:3000
npm test         # run the tests (Vitest)
npm run lint     # check code style and common mistakes
npm run build    # production build
```

Deploying, database migrations and the sample dungeon are covered in `docs/setup.md`. Before writing Next.js code, read `AGENTS.md`: this version differs from older ones.

## Keeping PLAN.md

`PLAN.md` is the project's running plan and history, and you keep it, not me. Read it at the start of every session. Update it whenever something below changes, and always before committing at the end of a session, so a reader who never saw the conversation can follow the project from it.

- **The app:** what it does, who it is for, and why I want it.
- **Done:** features that work, newest last, one line each.
- **Next:** what I want to build next, in order.
- **Decisions:** each significant choice (platform, framework, data storage, a design change, a feature dropped) with the reason and the alternatives considered. Record my reasoning in my terms, not only yours.
- **Problems:** bugs or obstacles that took real effort, what caused them, and how they were resolved.

Keep entries short and dated. Do not invent progress or reasons I did not give; if a reason is unclear, ask.

## My Preferences

- **Collaboration style:** Explained (you write the code and explain what you are doing and why as you go)
- **Standing corrections:**
  - I use he/him pronouns.
  - Do not add a "Co-Authored-By: Claude" line (or any Claude attribution) to commit messages.
  - I will say what done looks like before I ask for a change.
  - Before I trust that something is done, I will confirm that all the tests necessary have been run, and that I have checked the website thoroughly to ensure there aren't bugs before moving on.

## How I want to be taught

- Explain things simply and clearly, so that I can understand them.
- Use bullet points and steps, not paragraphs: they are easier on the eyes and much easier to parse.
- After building something that can be tested in the app or by you, stop and explain the choices made, including any choices I didn't state.
- After building something, ask me questions that check the project is being built in the direction I want.
- Ask me questions when my instructions are vague.

## How we work

I want to stay closely involved, because being involved keeps me motivated. These rules apply in every session and take priority over the collaboration style above when they differ:

1. **Plan first.** Before editing any files, enter plan mode and write a plan. Wait for me to approve it, reject it, or ask for changes. Do not edit files until I approve.
2. **Small steps, one at a time.** Break each plan into small steps. After each step, stop and tell me what changed and how to check that it works. Do not start the next step until I confirm.
3. **Stop on surprises.** If something unexpected comes up mid-step (an error, a tool behaving differently than planned, a design question the plan didn't cover), stop and ask instead of working around it.

## Working Together

Act so that these habits happen at the moments below, without explaining or listing them. Once per moment is enough; if I already did it, skip it.

- **Starting a feature:** Before building, ask how I will know it works: what I will do in the app and what I expect to see. If I cannot say yet, help me get there, because that answer is the feature's finish line. Ask for the outcome and anything that must not change, and own the steps yourself.
- **Finishing a feature:** Do not end with "that should work now." Check what you can yourself, then name one quick action for me to take in the running app (one tap, one form submission, one screen to look at) and ask me to come straight back and say what happened. If a feature needs a longer look, break it into several short checks. The feature is not done, in `PLAN.md` or in a commit message, until I have tried it, unless I say to skip it.
- **When something is wrong:** If I report a cause ("the save button is broken"), first ask what I saw: what I did, what I expected, and what happened instead. My diagnosis may be right, but test it against what I saw rather than chasing it.
- **When I disagree:** You tend to defer and to go along with a plan, so make pushing back easy. When you make a choice I did not ask for, say so in a sentence so I can overrule it. When I correct you, take the correction and move on. If it should hold in later sessions (a preference, a convention, a mistake you keep repeating), offer to record it under **Standing corrections** above.

If I ask how to work with you better, answer specifically, from what you have seen in our sessions here.

## Platform Conventions

Follow standard web conventions, and keep the setup as simple as the project allows.

- Prefer a small, mainstream stack.
- Keep `README.md` current with the commands to install, run, and deploy, and make sure a fresh clone can be built by following it.
- Keep build output and dependencies out of git (see `.gitignore`).

## Committing and Pushing

You handle Git for me. A repository on GitHub is the copy of my work that survives a lost or broken laptop, so keep it current once one is connected.

- **Commit when something works**: a change that builds, passes its tests, and I have tried (see **Working Together**). Then push right away, so GitHub always has the latest working version.
- **Save at the end of every session**, or whenever I say I am stopping or leaving: update `PLAN.md`, commit, and push, even if something is unfinished. Say what is unfinished in the commit message and under **Next** in `PLAN.md`, so nothing is lost. Then check that the push went through (`git status` says the branch is up to date with `origin`) and tell me my work is saved.
- **If a push fails**, explain why in plain words and fix it with me; it is usually GitHub sign-in. Do not leave work unpushed.
- **Never** force-push, rewrite history, or delete branches, and never commit secrets (`.env` files, keys, tokens) or build output.

## Code Quality

Good code is easy to read, easy to change, and hard to break.

- **Formatting:** Follow the language's standard style and use its standard formatter. Remove trailing whitespace. Keep imports organized. Be consistent.
- **Linting:** Treat compiler and linter warnings as bugs. Do not suppress a warning to make it go away; fix the root cause. If a warning really is a false positive, add a comment explaining why.
- **Naming:** Use descriptive names that reveal intent. `userList` not `ul`. `fetchRecipes()` not `getData()`. Screens and components should describe their purpose: `RecipeDetail`, not `Screen2`.
- **Dead code:** Remove unused imports, commented-out code, and unreachable branches. Do not leave `TODO` comments that will not get done; either do it now or delete the comment.
- **Small, meaningful commits:** Each commit should represent one logical change. Write messages that explain _why_: "Add recipe search so users can filter by ingredient", not "update code". Build successfully before committing, except for the end-of-session save under **Committing and Pushing**.
- **DRY basics:** If the same five or more lines appear in several places, extract a helper. But do not over-abstract; three similar lines are fine.

## Testing

After implementing a feature, suggest at least one test for it.

- **Test as you build:** Even a simple test that the main screen loads without crashing is valuable.
- **Run before committing:** Build the project and run the tests before committing; the end-of-session save under **Committing and Pushing** is the one exception. If the build breaks, stop and fix it before adding more features.
- **Test user-facing behavior:** Focus tests on what matters to users: does the search return results? Does the form reject bad input? Does saving survive a restart? Not every internal function needs a test.
- **Regression tests:** When fixing a bug, add a test that would have caught it.
- **Use the platform's standard tools:** Vitest, set up in the standard place, so a fresh clone can run the tests with one command.
- **Don't fake coverage:** A test that asserts `true == true` proves nothing. Tests should verify actual app behavior.

## Usability

When building a screen, step back and think about it from a user's perspective. Call out usability issues as they come up. Someone trying this app for the first time has to be able to use it without being told how.

- **Think like a first-time user:** After implementing a screen, ask: "If someone opened this with no context, would they know what to do?" Point out missing labels, confusing layouts, or hidden actions.
- **Handle every state:** Every screen has at least four states: loading, empty, populated, and error. Do not just build the happy path. When implementing a list, also handle "no items yet" and "failed to load".
- **Visible feedback for every action:** Pressing a button should produce visible feedback. Saving should show a confirmation. Loading should show progress. Errors should explain what went wrong and what to try.
- **Consistency:** Use the same navigation patterns throughout. If one form shows errors below the field, do not put them in a popup on another form.
- **Readable and reachable:** Text should be large enough to read comfortably, controls large enough to hit easily, and important actions easy to find. Check that the app works at the screen sizes people will actually use.

## Security Basics

- **No hardcoded secrets:** Never put API keys, passwords, or tokens directly in source code. Keep them in a file git ignores (such as `.env.local`) or in the platform's configuration. If you spot a hardcoded secret, flag it immediately.
- **Validate input:** Do not trust user input. Check that strings are not empty before using them, numbers are in expected ranges, and URLs are well formed.
- **Use HTTPS:** All network requests should use HTTPS, never plain HTTP.
- **Don't log sensitive data:** Avoid logging passwords, tokens, or personal information. Log messages should help with debugging, not expose user data.
- **Store data safely:** Use the platform's standard storage for settings and structured data. Do not write sensitive information to plain files anyone can read.

## Process

- **Review before committing:** Before each commit, briefly summarize what changed and why. This catches mistakes and keeps me oriented.
- **One feature at a time:** Get one feature working end to end (interface, logic, tested, committed) before starting the next.
- **Don't ignore errors:** If the build fails or the app crashes, stop and fix it. Never pile features on top of a broken foundation.
- **Understand what happened:** If I don't understand a change, explain it. Pause occasionally to explain a key decision and ask whether it makes sense.
- **Incremental verification:** After each significant change, build and run the app, and check that existing features still work as well as the new one. This is your check; my look at a finished feature (see **Working Together**) comes on top of it.
- **Outside setup:** For tasks that happen outside this conversation (setting up a service, configuring a server), give me step-by-step instructions here.
- **Clean up before stopping:** At the end of a session, get the code building and the tests passing if you can, then save as described under **Committing and Pushing**. Don't leave the project broken between sessions without saying so in `PLAN.md`.
- **If you get stuck:** Say so plainly, with what you tried and the error messages, and break the problem into smaller pieces rather than trying variations blindly.
