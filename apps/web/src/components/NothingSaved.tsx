import Link from "next/link";

/**
 * The saved list with nothing in it.
 *
 * Shared, because two places need to say it and they used to say it at
 * different moments. The page renders it when the query comes back empty; the
 * grid renders it the instant the last row is removed, rather than waiting for
 * the server to agree.
 *
 * That wait is what produced a flash of the wrong card: removing the last
 * recipe emptied the list locally, which left the grid matching zero rows and
 * showing the "no recipes match this filter" card with its "Show all 0" button
 * -- an answer to a question nobody had asked -- until router.refresh()
 * returned and the real empty state replaced it. One component, rendered at
 * the first moment it is true, and the flash has nowhere to live.
 */
export function NothingSaved() {
  return (
    <div className="mt-8 rounded-2xl border-2 border-dashed border-line bg-paper px-6 py-10 text-center">
      <p className="font-semibold">Nothing saved yet.</p>
      <p className="mt-1 text-sm text-ink-soft">Find a recipe you like and hit Save.</p>
      <Link
        href="/find"
        className="mt-5 inline-block rounded-full bg-clay-deep px-5 py-3 text-sm font-semibold
                   text-paper transition hover:brightness-90"
      >
        Find a recipe
      </Link>
    </div>
  );
}
