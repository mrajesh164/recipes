import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthCardSkeleton } from "@/components/AuthCardSkeleton";

/**
 * Clerk's <SignIn /> reads the URL via usePathname() internally. Under Cache
 * Components that counts as runtime data, so without a boundary the route
 * cannot be prerendered and the build fails.
 *
 * px-0 below sm, and the reason is measured: Clerk sizes its own card to
 * vw - 40px, so a 24px wrapper padding on each side put the page 8px wider
 * than the viewport at both 320 and 390, and this is the page a signed-out
 * visitor lands on from /find. The card already insets itself on a phone; the
 * padding is only needed once the card stops growing with the viewport.
 *
 * The title is the app's, not Clerk's. Clerk's own h1 is 17px, which is off
 * the scale and left these two the only pages with no title in the app's
 * voice.
 */
export default function Page() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center px-0 py-16 sm:px-6">
      <h1 className="px-6 font-script text-display font-bold text-clay-deep sm:px-0">
        Welcome back
      </h1>
      <p className="mt-2 px-6 text-sm text-ink-soft sm:px-0">
        Sign in to find a recipe and keep the ones worth baking again.
      </p>
      <div className="mt-8 w-full">
        <Suspense fallback={<AuthCardSkeleton label="Loading sign in" />}>
          <SignIn />
        </Suspense>
      </div>
    </main>
  );
}
