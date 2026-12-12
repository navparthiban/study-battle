import Link from "next/link";

export const metadata = { title: "Privacy · Study Battle" };

export default function PrivacyPage() {
  return (
    <div className="pixel-page flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <Link href="/" className="text-base underline">
          ← Back
        </Link>
        <h1 className="mt-4 text-2xl">Privacy</h1>
        <p className="mt-1 text-base">Last updated 12 December 2026</p>

        <div className="pixel-dialogue mt-6 space-y-4">
          <p>
            Study Battle is a personal project. This page explains what the app keeps about you and
            where it goes.
          </p>
          <p>
            <strong>What we collect.</strong> When you sign in with Google, we receive your email
            address and name. When you make a dungeon, we save the notes you paste or upload, the
            title you give it, and the questions written from your notes.
          </p>
          <p>
            <strong>Where it&apos;s stored.</strong> Everything is stored in a Supabase database.
            Other users can&apos;t see your dungeons, but the developer can access the database.
            Everyone can play the shared sample dungeon.
          </p>
          <p>
            <strong>Who else sees your notes.</strong> To write questions, your notes are sent to
            Google&apos;s Gemini AI. If Gemini is unavailable, they may be sent through OpenRouter to
            the AI providers it routes requests to. Free AI services may use what you send them to
            improve their products, so please don&apos;t upload private or sensitive material. The
            app runs on Vercel and Supabase, which keep normal server logs.
          </p>
          <p>
            <strong>What we don&apos;t do.</strong> We don&apos;t show ads, sell your data, or share
            it with anyone else, and the app has no analytics or tracking.
          </p>
          <p>
            <strong>Deleting your data.</strong> To have your dungeons or your account removed,
            email the address below.
          </p>
          <p>
            <strong>Contact.</strong>{" "}
            <a href="mailto:navparthiban@gmail.com" className="underline">
              navparthiban@gmail.com
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
