import Link from "next/link";

/**
 * A URL that is not a page.
 *
 * Styled for the same reason as error.tsx: the default is an unbranded black
 * and white page, and the one time a reader is most likely to think they have
 * broken something is the worst time to show them a page that looks like a
 * different site.
 *
 * Three ways out rather than one, because a 404 gives no clue which of them
 * was wanted, and the three routes are the whole app.
 */
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-10">
      <div className="rounded-2xl border-2 border-dashed border-line bg-paper px-6 py-12 text-center">
        <h1 className="font-script text-display font-bold text-clay-deep">
          No such page
        </h1>
        <p className="mx-auto mt-3 max-w-prose text-sm text-ink-soft">
          That link does not go anywhere here. Everything in the app is one of
          these three.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/find"
            className="rounded-full border-2 border-clay-deep bg-clay-deep px-5 py-3 text-sm
                       font-semibold text-paper transition hover:brightness-90"
          >
            Find a recipe
          </Link>
          <Link
            href="/recipes"
            className="rounded-full border-2 border-line bg-paper px-5 py-3 text-sm font-semibold
                       transition hover:border-clay-deep hover:bg-cream-deep"
          >
            All recipes
          </Link>
          <Link
            href="/saved"
            className="rounded-full border-2 border-line bg-paper px-5 py-3 text-sm font-semibold
                       transition hover:border-clay-deep hover:bg-cream-deep"
          >
            Saved
          </Link>
        </div>
      </div>
    </main>
  );
}
