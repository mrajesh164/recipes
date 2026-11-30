/**
 * The core task, while the corpus is on its way.
 *
 * The two sections are drawn in the order and the proportions they really
 * have, because this is the page a new person lands on from the header and a
 * skeleton that misrepresents the layout is worse than none: they start
 * reading a shape that is about to move.
 *
 * No recommendation block is drawn. Nothing is recommended until the reader
 * presses Find, so a card-shaped placeholder here would promise an answer that
 * is not coming.
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-10" aria-hidden>
      <div className="animate-pulse">
        <div className="h-12 w-80 max-w-full rounded-2xl bg-cream-deep" />

        <div className="mt-8 h-3 w-48 rounded-full bg-cream-deep" />
        <div className="mt-3 flex gap-2">
          <div className="h-[60px] flex-1 rounded-2xl bg-cream-deep" />
          <div className="h-[60px] w-36 flex-none rounded-2xl bg-cream-deep" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[24, 40, 36, 32, 28].map((w, n) => (
            <div key={n} className="h-9 rounded-full bg-cream-deep" style={{ width: `${w * 4}px` }} />
          ))}
        </div>

        <div className="mt-10 h-3 w-56 rounded-full bg-cream-deep" />
        <div className="mt-3 h-44 w-full rounded-2xl border-2 border-line bg-paper" />
      </div>
      <span className="sr-only">Loading</span>
    </main>
  );
}
