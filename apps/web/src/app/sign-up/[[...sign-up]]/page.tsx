import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthCardSkeleton } from "@/components/AuthCardSkeleton";

/** Same shape and the same reasons as /sign-in. */
export default function Page() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center px-0 py-16 sm:px-6">
      <h1 className="px-6 font-script text-display font-bold text-clay-deep sm:px-0">
        Pull up a stool
      </h1>
      <p className="mt-2 px-6 text-sm text-ink-soft sm:px-0">
        Make an account to save recipes and remember which ones you liked.
      </p>
      <div className="mt-8 w-full">
        <Suspense fallback={<AuthCardSkeleton label="Loading sign up" />}>
          <SignUp />
        </Suspense>
      </div>
    </main>
  );
}
