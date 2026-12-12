import Link from "next/link";
import { Suspense } from "react";
import { signInWithGoogle } from "@/app/auth/actions";

const ERROR_MESSAGES: Record<string, string> = {
  "start-failed": "We couldn't reach Google to start sign-in. Please try again.",
  "callback-failed":
    "Sign-in didn't finish. Please try again, and make sure you approve access on Google's page.",
};

async function SignInError({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  const errorMessage =
    typeof error === "string" ? ERROR_MESSAGES[error] : undefined;
  if (!errorMessage) return null;

  return (
    <p role="alert" className="mt-6 text-base text-(--pixel-error)">
      {errorMessage}
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="pixel-page flex flex-1 items-center justify-center px-4">
      <div className="pixel-dialogue w-full max-w-md">
        <h1 className="text-3xl">Study Battle</h1>
        <p className="mt-2">Turn your study notes into a monster battle.</p>

        <Suspense>
          <SignInError searchParams={searchParams} />
        </Suspense>

        <form action={signInWithGoogle} className="mt-6">
          <button type="submit" className="pixel-button w-full">
            Sign in with Google
          </button>
        </form>

        <p className="mt-4 text-center text-base">
          <Link href="/privacy" className="underline">
            Privacy
          </Link>
        </p>
      </div>
    </main>
  );
}
