import Link from "next/link";
import { Suspense } from "react";
import { HomeIntro } from "@/app/HomeIntro";
import { DeleteDungeonButton } from "@/app/DeleteDungeonButton";
import { signOut } from "@/app/auth/actions";
import { BloodStreaks, DungeonDecor } from "@/components/DungeonDecor";
import { Sprite } from "@/components/Sprite";
import { SwordOverlay } from "@/components/SwordOverlay";
import { BANNER_BLOOD, BANNER_STREAKS } from "@/lib/battle/decor";
import { MODE_LABELS, parseMode } from "@/lib/questions/modes";
import { findSampleSetId } from "@/lib/questions/sampleSetStore";
import { parseStoredQuestions } from "@/lib/questions/sets";
import { createClient } from "@/lib/supabase/server";

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <>Signed in as {data?.claims?.email}.</>;
}

/** Links to the built-in sample dungeon. Shows nothing if there is no sample or it can't be loaded. */
async function SampleDungeonLink() {
  const sampleSetId = await findSampleSetId(await createClient());
  if (!sampleSetId) return null;

  return (
    <Link href={`/battles/${sampleSetId}`} className="pixel-button">
      Play the sample
    </Link>
  );
}

/** The mode's label with a trailing dot ("Easy · "), or nothing if the stored mode is not a known one. */
function difficultyLabel(rawMode: unknown): string {
  const mode = parseMode(rawMode);
  return mode === null ? "" : `${MODE_LABELS[mode]} · `;
}

async function YourDungeons() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("question_sets")
    .select("id, title, created_at, questions, mode")
    .eq("is_sample", false)
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <p role="alert" className="text-(--pixel-error)">
        Couldn&apos;t load your dungeons. Try refreshing the page.
      </p>
    );
  }
  if (data.length === 0) {
    return <p>No dungeons yet. Start a new dungeon and your questions will be saved here.</p>;
  }
  return (
    <ul className="space-y-2">
      {data.map((questionSet) => (
        <li key={questionSet.id} className="flex flex-wrap items-center gap-2">
          <Link
            href={`/battles/${questionSet.id}`}
            className="pixel-choice min-w-0 flex-1 flex-wrap justify-between"
          >
            <span className="min-w-0 truncate">{questionSet.title}</span>
            <span className="text-base">
              {difficultyLabel(questionSet.mode)}
              {parseStoredQuestions(questionSet.questions).length} questions ·{" "}
              {new Date(questionSet.created_at).toLocaleDateString()}
            </span>
          </Link>
          <DeleteDungeonButton setId={questionSet.id} title={questionSet.title} />
        </li>
      ))}
    </ul>
  );
}

/** The knight faces a Slime across two platforms, under the game's title. */
function TitleBanner() {
  return (
    <div
      aria-hidden="true"
      className="pixel-scene relative h-64 overflow-hidden [--px:3] sm:h-72 sm:[--px:4]"
    >
      <DungeonDecor pieces={BANNER_BLOOD} />
      <BloodStreaks streaks={BANNER_STREAKS} />
      <div className="pixel-box absolute top-3 left-1/2 -translate-x-1/2 font-pixel px-4 py-2 text-center text-2xl whitespace-nowrap sm:text-3xl">
        STUDY BATTLE
      </div>

      <div className="pixel-platform absolute right-[4%] bottom-[10%] h-[12%] w-[40%]" />
      <div className="absolute right-[4%] bottom-[13%] flex w-[40%] items-end justify-center">
        <Sprite character="slime" faces="left" />
      </div>

      <div className="pixel-platform absolute bottom-[10%] left-[4%] h-[12%] w-[40%]" />
      <div className="absolute bottom-[13%] left-[4%] flex w-[40%] items-end justify-center">
        <div className="relative">
          <Sprite character="hero" faces="right" />
          <SwordOverlay frame={0} />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="pixel-page flex flex-1 flex-col">
      <HomeIntro />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
        <h1 className="sr-only">Study Battle</h1>
        <TitleBanner />

        <section className="pixel-dialogue" aria-labelledby="quest-board-heading">
          <p>
            <Suspense fallback="Loading your account…">
              <SignedInAs />
            </Suspense>
          </p>
          <h2 id="quest-board-heading" className="mt-2 text-2xl">
            What will you do?
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href="/battles/new" className="pixel-button">
              New dungeon
            </Link>
            <Suspense fallback={null}>
              <SampleDungeonLink />
            </Suspense>
            <form action={signOut}>
              <button type="submit" className="pixel-button">
                Sign out
              </button>
            </form>
          </div>
          <p className="mt-3 text-base">
            No notes handy? The sample dungeon is made of everyday logic and math puzzles.
          </p>
        </section>

        <section className="pixel-dialogue" aria-labelledby="your-dungeons-heading">
          <h2 id="your-dungeons-heading" className="text-2xl">
            Your dungeons
          </h2>
          <div className="mt-3">
            <Suspense fallback={<p>Loading your dungeons…</p>}>
              <YourDungeons />
            </Suspense>
          </div>
        </section>
      </main>
    </div>
  );
}
