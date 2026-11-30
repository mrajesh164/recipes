"use client";

import { useState } from "react";

/**
 * Did it work, once you actually made it.
 *
 * Every other control in this app is about choosing a recipe. This one is the
 * only one that reports back on one, which is why it gets its own row rather
 * than a place in the action bar: Open and Remove are things you do to a
 * saved recipe, and this is an answer to a question the app is asking you.
 * Sitting it beside them would make it look like a third way to act on the
 * card.
 *
 * It only appears on the saved list. A recommendation you are looking at for
 * the first time has not been baked, so asking there would collect answers
 * about recipes nobody made, which is worse than collecting none.
 *
 * Nothing in the ranking reads this yet, and the copy does not imply it does.
 * Promising "we'll use this to pick better next time" before anything does
 * would be the one kind of dishonesty this app has otherwise avoided.
 */
export function BakedIt({
  verdict,
  onSet,
  disabled = false,
}: {
  /** true liked, false did not, null no opinion recorded. */
  verdict: boolean | null;
  onSet: (liked: boolean | null) => void;
  /** While the verdicts are still loading. */
  disabled?: boolean;
}) {
  // Answered rows collapse to the answer, with a way back. Leaving both
  // buttons up after a choice made the card look like it was still asking,
  // and on a list of twenty that is twenty open questions.
  const [editing, setEditing] = useState(false);
  const asking = verdict === null || editing;

  if (asking) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Baked it?
        </span>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={verdict === true}
          onClick={() => {
            onSet(verdict === true ? null : true);
            setEditing(false);
          }}
          className="rounded-full border-2 border-line bg-paper px-3 py-1.5 text-xs font-semibold
                     transition hover:border-sage-deep hover:bg-cream-deep
                     disabled:opacity-50"
        >
          Liked it
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={verdict === false}
          onClick={() => {
            onSet(verdict === false ? null : false);
            setEditing(false);
          }}
          className="rounded-full border-2 border-line bg-paper px-3 py-1.5 text-xs font-semibold
                     transition hover:border-clay-deep hover:bg-cream-deep
                     disabled:opacity-50"
        >
          Not for me
        </button>
        {editing && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-full px-2 py-1.5 text-xs text-ink-faint hover:text-ink"
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={[
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
          verdict ? "bg-sage-deep text-paper" : "bg-cream-deep text-ink-soft",
        ].join(" ")}
      >
        {verdict ? "You liked this" : "Not for you"}
      </span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="rounded-full px-2 py-1.5 text-xs font-semibold text-clay-deep
                   transition hover:bg-cream-deep"
      >
        Change
      </button>
    </div>
  );
}
