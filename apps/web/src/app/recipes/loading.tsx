/**
 * Browse, while the corpus is on its way.
 *
 * Both pages that await getRecipes() used to render nothing until it resolved,
 * so navigating to them was a dead pause on whatever you were looking at
 * before. Saved and the home page already had skeletons; these two did not,
 * which made the wait feel like a broken link on exactly the two routes that
 * carry the most data.
 *
 * Same vocabulary as SavedSkeleton: cream blocks on paper, one pulse, aria
 * hidden. A skeleton that invents its own shapes teaches the reader a layout
 * the real page then contradicts, so the tile grid here is the tile grid
 * below, at every breakpoint.
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-6" aria-hidden>
      <div className="animate-pulse">
        <div className="h-10 w-64 rounded-2xl bg-cream-deep" />
        <div className="mt-4 h-3 w-full max-w-prose rounded-full bg-cream-deep" />
        <div className="mt-2 h-3 w-2/3 max-w-prose rounded-full bg-cream-deep" />

        {/* The filter box and the sort buttons, in their real places. */}
        <div className="mt-8 h-12 w-full max-w-md rounded-2xl bg-cream-deep" />
        <div className="mt-3 flex gap-2">
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-9 w-28 rounded-full bg-cream-deep" />
          ))}
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, n) => (
            <li key={n} className="overflow-hidden rounded-2xl border-2 border-line bg-paper">
              <div className="aspect-square w-full bg-cream-deep" />
              <div className="p-3">
                <div className="h-3 w-5/6 rounded-full bg-cream-deep" />
                <div className="mt-2 h-3 w-1/2 rounded-full bg-cream-deep" />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <span className="sr-only">Loading recipes</span>
    </main>
  );
}
