"use client";

/**
 * Did it work, once you actually made it.
 *
 * Every other control in this app is about choosing a recipe. This one is the
 * only one that reports back on one, which is why it gets its own row rather
 * than a place in the action bar: Open and Remove are things you do to a saved
 * recipe, and this is an answer to a question the app is asking you.
 *
 * It only appears on the saved list. A recommendation you are looking at for
 * the first time has not been baked, so asking there would collect answers
 * about recipes nobody made, which is worse than collecting none.
 *
 * Nothing in the ranking reads this. The copy does not imply it does.
 *
 * Three buttons, always all three, with the current answer filled -- the same
 * shape as the filter above, which also shows every state at once and fills
 * the one you are on. It went through two worse versions first. The answer
 * used to collapse to a chip with a Change beside it, which hid the other two
 * answers behind a second press; then Change opened a menu where "Haven't
 * tried" existed only while the menu was open, so choosing it made the button
 * that chose it vanish while the question it answered stayed on screen. Both
 * were modes, and a three-state answer does not need a mode: it needs three
 * buttons.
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
  const choices: { value: boolean | null; label: string }[] = [
    { value: true, label: "Liked it" },
    { value: false, label: "Not for me" },
    { value: null, label: "Haven’t tried" },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
        Baked it?
      </span>
      {choices.map((c) => {
        const selected = verdict === c.value;
        return (
          <button
            key={c.label}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            // A press writes the value on the button, every time. No toggling:
            // pressing the answer you are already on used to withdraw it, which
            // punished anybody who pressed twice to check the first one took.
            onClick={() => onSet(c.value)}
            className={[
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              "disabled:opacity-50",
              // The filter's own selected style, because this is the same kind
              // of statement about the same three states and a second
              // treatment would be a second thing to learn.
              selected
                ? "border-clay-deep bg-clay-deep text-paper"
                : "border-line bg-paper text-ink-soft hover:border-pink-deep hover:text-ink",
            ].join(" ")}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
