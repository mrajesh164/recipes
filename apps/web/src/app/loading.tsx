/**
 * The front door, while the corpus is on its way.
 *
 * /find and /recipes each had a loading state and this page did not, which was
 * backwards: page.tsx awaits getRecipes() for all 1,385 recipes, so this is
 * the slowest cold load in the app and the first thing a visitor opens. With
 * no boundary here, navigating home from anywhere held the previous page with
 * nothing to say it had been asked to leave.
 *
 * Drawn to the real proportions -- band, rule, three cards -- for the same
 * reason /find's is: a skeleton that misrepresents the layout is worse than
 * none, because the reader starts reading a shape that is about to move. The
 * title itself is not skeletoned; it is the one thing on this page that does
 * not depend on the data, and a grey bar where a reader expects the name is a
 * worse first impression than the name.
 */
export default function Loading() {
  return (
    <>
      <div className="sprinkled-field">
        <div className="mx-auto w-full max-w-5xl px-6 pb-12 pt-10">
          <h1 className="font-script text-hero font-bold text-clay-deep">
            The Perfect Batch
          </h1>
          <p className="mt-6 inline-block max-w-3xl rounded-2xl border-2 border-line bg-paper px-6 py-5 text-lg text-ink">
            Find a recipe you&rsquo;ll love! Say how you want it to turn out,
            see why it fits, and save the ones worth baking again.
          </p>
        </div>
      </div>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24">
        <div className="dotted-rule" aria-hidden />
        <ul className="mt-10 grid animate-pulse gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((n) => (
            <li key={n} className="overflow-hidden rounded-2xl border-2 border-line bg-paper">
              <div className="aspect-[3/1] w-full bg-cream-deep" />
              <div className="p-5">
                <div className="h-4 w-32 rounded-full bg-cream-deep" />
                <div className="mt-3 h-3 w-full rounded-full bg-cream-deep" />
              </div>
            </li>
          ))}
        </ul>
        <span className="sr-only">Loading</span>
      </main>
    </>
  );
}
