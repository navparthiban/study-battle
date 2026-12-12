import Link from "next/link";
import { NewBattleForm } from "./NewBattleForm";

export const metadata = { title: "New battle · Study Battle" };

export default function NewBattlePage() {
  return (
    <div className="pixel-page flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10">
        <Link href="/" className="text-base underline">
          ← Back
        </Link>
        <h1 className="mt-4 text-2xl leading-tight font-semibold">New battle</h1>
        <p className="mt-1">
          Give us your notes and we&apos;ll turn them into questions for your opponent.
        </p>
        <NewBattleForm />
      </main>
    </div>
  );
}
