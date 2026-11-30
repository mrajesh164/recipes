"use client";

/**
 * When a page cannot load at all.
 *
 * There was no error boundary anywhere in this app, which meant one specific
 * and very likely failure had no design: getRecipes() throws on a Supabase
 * error, /find and /recipes both await it without catching, and PLAN.md
 * already records that Supabase pauses a free project after a week of
 * inactivity. So the most probable way for this app to break is also the one
 * that produced an unstyled stack-trace page, on the two routes that matter
 * most.
 *
 * Same treatment as the empty states rather than a new one: dashed border on
 * paper, centred, one sentence and one thing to do. An error state and an
 * empty state are the same design problem seen from two sides, and giving this
 * its own visual language would make a bad moment feel like a different app.
 *
 * reset() is offered first because the likely cause is transient. The link
 * home is there because the likely second cause is not, and a page whose only
 * control retries forever is a trap.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-10">
      <div className="rounded-2xl border-2 border-dashed border-line bg-paper px-6 py-12 text-center">
        <h1 className="font-script text-display font-bold text-clay-deep">
          Something went wrong
        </h1>
        <p className="mx-auto mt-3 max-w-prose text-sm text-ink-soft">
          This page could not load its recipes. It is usually the database
          waking up, so trying again often works.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full border-2 border-clay-deep bg-clay-deep px-5 py-3 text-sm
                       font-semibold text-paper transition hover:brightness-90"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-full border-2 border-line bg-paper px-5 py-3 text-sm font-semibold
                       transition hover:border-clay-deep hover:bg-cream-deep"
          >
            Back to the start
          </a>
        </div>

        {/* The digest and not the message. Next replaces server error messages
            with a generic string in production anyway, and the digest is the
            thing that matches this page to a line in the logs. */}
        {error.digest && (
          <p className="mt-8 text-xs text-ink-faint">Reference: {error.digest}</p>
        )}
      </div>
    </main>
  );
}
