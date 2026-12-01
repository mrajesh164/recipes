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
 * Three states, three explicit answers, and nothing else in the row.
 *
 * Clear and Cancel both went. Clear because it was a verb among nouns; Cancel
 * because the answer you already have is shown filled, so pressing it writes
 * the same value and closes the row -- backing out needs no button of its own.
 *
 * No toggles.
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
  // Only editing opens the row. Having no opinion collapses to a chip like
  // the other two, rather than leaving the question on screen.
  const choosing = editing;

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
        {/* The third answer, a peer of the other two rather than a verb.
 
            It was briefly "Clear", on the reasoning that a state name promises
            a selection a collapsing control cannot keep. True, and it cost more
            than it bought: "Clear" is a different kind of word from "Liked it"
            and "Not for me", so the row read as two answers and a command, and
            the filter above calls this same state "Not tried" with no verb
            anywhere near it. One vocabulary wins.

            Choosing it lands back on the question, because with no answer there
            is nothing to collapse to. That is the honest shape of having no
            opinion rather than a button disappearing. */}
        {editing && choice(null, "Haven\u2019t tried", false, "")}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* All three states look the same shape: a chip and a Change.
 
          Having no opinion used to be the one state with no chip, so choosing
          "Haven't tried" left the question on screen where the other two
          answers left a statement -- the same press landing somewhere that
          looked like nothing had happened. It is a state like the others and
          now reads like one.

          Outlined rather than filled, because there is nothing recorded to
          colour in: an empty chip for an empty answer. */}
      <span
        className={[
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
          verdict === true
            ? "bg-sage-deep text-paper"
            : verdict === false
              ? "bg-cream-deep text-ink-soft"
              : "border border-line text-ink-faint",
        ].join(" ")}
      >
        {verdict === true ? "You liked this" : verdict === false ? "Not for you" : "Not tried yet"}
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
