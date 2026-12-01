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
  /**
   * Collapses to the answer, with Change to reopen it.
 *
 * Three buttons on every row was tried and reverted: on a list of saves it put
 * three controls on every card for a question most of them have already been
 * asked, and the answer stopped standing out from the alternatives. Collapsed,
 * a glance down the list reads as answers rather than as a column of choices.
 *
 * Three states, three explicit answers. No toggles.
   *
   * Pressing "Not for me" when it was already "not for me" used to withdraw
   * the verdict and put the recipe back to untried. Nothing said so, nothing
   * looked different, and pressing an answer twice is what somebody does when
   * they are not sure the first press registered. The punishment for checking
   * was losing the answer -- and on a list where the filter row only exists
   * while a verdict does, the whole row of chips vanished with it.
   *
   * So setting is setting: a press writes the value on the button, every time.
   * Going back to untried has its own button, in the menu you reach through
   * Change, because "I have not baked this" is a real answer and not the
   * absence of one. It is the only route back, which is the answer to "when
   * does something go back to Not tried".
   */
  const choosing = verdict === null || editing;

  const choice = (
    value: boolean | null,
    label: string,
    selected: boolean,
    tone: string,
  ) => (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={() => {
        onSet(value);
        setEditing(false);
      }}
      className={[
        "rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition",
        "disabled:opacity-50",
        // The current answer is filled, in the same colour its resting chip
        // uses. Before this it carried aria-pressed and nothing else, so a
        // screen reader knew which one was chosen and a sighted reader did
        // not: two identical buttons, one of them already true.
        selected ? tone : "border-line bg-paper hover:bg-cream-deep",
      ].join(" ")}
    >
      {label}
    </button>
  );

  if (choosing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Baked it?
        </span>
        {choice(true, "Liked it", verdict === true, "border-sage-deep bg-sage-deep text-paper")}
        {choice(false, "Not for me", verdict === false, "border-line bg-cream-deep text-ink")}
        {/* "Clear", not "Haven't tried".
 
            Same action, and the word is the whole difference. "Haven't tried"
            names a state, so choosing it sets up an expectation that the
            button stays selected -- and in a control that collapses, it cannot:
            the answer goes back to none, the row goes back to asking, and the
            button you just pressed is gone. That reads as the button vanishing
            rather than as the answer clearing. "Clear" describes the act
            instead of the destination, so landing back on the question is
            exactly what it led you to expect.

            Quiet, and last, because withdrawing an answer is the rarest of the
            three things to do here. */}
        {editing && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onSet(null);
              setEditing(false);
            }}
            className="rounded-full px-2 py-1.5 text-xs font-semibold text-clay-deep
                       transition hover:bg-cream-deep disabled:opacity-50"
          >
            Clear
          </button>
        )}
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
