/**
 * The wait on /sign-in and /sign-up.
 *
 * Both routes used to show a bare sentence while Clerk's bundle arrived, which
 * made them the only waits in the app that were not a shaped skeleton. Drawn
 * to the card Clerk actually renders: a heading, two fields, a button, and a
 * footer line, so nothing jumps when the real card lands.
 */
export function AuthCardSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto w-full max-w-sm animate-pulse rounded-2xl border-2 border-line bg-paper p-6">
      <div className="h-4 w-40 rounded-full bg-cream-deep" />
      <div className="mt-2 h-3 w-52 rounded-full bg-cream-deep" />
      <div className="mt-6 h-11 w-full rounded-xl bg-cream-deep" />
      <div className="mt-3 h-11 w-full rounded-xl bg-cream-deep" />
      <div className="mt-5 h-11 w-full rounded-xl bg-cream-deep" />
      <div className="mx-auto mt-6 h-3 w-36 rounded-full bg-cream-deep" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
