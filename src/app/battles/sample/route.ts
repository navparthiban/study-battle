import { NextResponse } from "next/server";
import { findSampleSetId } from "@/lib/questions/sampleSetStore";
import { createClient } from "@/lib/supabase/server";

/** A fixed address for "play the sample dungeon", so pages need not know its id. */
export async function GET(request: Request) {
  const sampleSetId = await findSampleSetId(await createClient());
  const { origin } = new URL(request.url);
  return NextResponse.redirect(new URL(sampleSetId ? `/battles/${sampleSetId}` : "/", origin));
}
