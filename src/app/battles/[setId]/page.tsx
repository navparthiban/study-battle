import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { isAlwaysSpecialsRequested } from "@/lib/battle/specialsSwitch";
import { startRoomFromQuery } from "@/lib/battle/startRoom";
import { MODE_DESCRIPTIONS, MODE_LABELS, parseMode } from "@/lib/questions/modes";
import { canAddQuestions, missingBatches, parseStoredQuestions } from "@/lib/questions/sets";
import { createClient } from "@/lib/supabase/server";
import { Dungeon } from "./Dungeon";

export const metadata = { title: "Battle · Study Battle" };

function NotFound() {
  return (
    <p role="alert">
      We couldn&apos;t find that dungeon. It may have been deleted, or it belongs to someone else.
    </p>
  );
}

async function SetSummary({
  params,
  searchParams,
}: {
  params: Promise<{ setId: string }>;
  searchParams: Promise<{ room?: string | string[]; special?: string | string[] }>;
}) {
  const { setId } = await params;
  const { room, special } = await searchParams;
  const isProduction = process.env.NODE_ENV === "production";
  if (!z.uuid().safeParse(setId).success) return <NotFound />;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const { data } = await supabase
    .from("question_sets")
    .select("title, questions, user_id, is_sample, mode")
    .eq("id", setId)
    .maybeSingle();
  if (!data) return <NotFound />;
  const mode = parseMode(data.mode);
  if (mode === null) return <NotFound />;

  const questions = parseStoredQuestions(data.questions);
  const canAdd = auth?.claims ? canAddQuestions(data, auth.claims.sub) : false;
  return (
    <>
      <h1 className="mt-4 text-2xl leading-tight font-semibold">{data.title}</h1>
      <p className="mt-1 text-base">
        Difficulty: {MODE_LABELS[mode]} · {MODE_DESCRIPTIONS[mode]}
      </p>
      <Dungeon
        setId={setId}
        mode={mode}
        initialQuestions={questions}
        batchesToWrite={canAdd ? missingBatches(questions, mode) : []}
        startRoomIndex={startRoomFromQuery(room, { isProduction })}
        alwaysSpecials={isAlwaysSpecialsRequested(special, { isProduction })}
      />
    </>
  );
}

export default function BattlePage({
  params,
  searchParams,
}: {
  params: Promise<{ setId: string }>;
  searchParams: Promise<{ room?: string | string[]; special?: string | string[] }>;
}) {
  return (
    <div className="pixel-page flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10">
        <Link href="/" className="text-base underline">
          ← Back
        </Link>
        <Suspense fallback={<p className="mt-4">Loading your dungeon…</p>}>
          <SetSummary params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
