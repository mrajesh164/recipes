"use client";

import { useState } from "react";

/**
 * The twelve most common ingredients in the corpus, as buttons.
 *
 * Measured rather than guessed: these are the canonical names the parser sees
 * most often, with salt and water dropped because they are assumed anyway.
 * Adding all twelve puts 72 recipes within reach and 229 within one
 * ingredient, which is the point -- a pantry is tedious to type and almost
 * everybody's starts with the same handful.
 *
 * Oats is here in place of "nuts", which the frequencies put twelfth. Nuts are
 * a garnish; oats are the difference between having oatmeal cookies available
 * and not, and a whole dish category is worth more than a topping.
 */
const COMMON = [
  "flour",
  "butter",
  "sugar",
  "brown sugar",
  "egg",
  "vanilla extract",
  "baking powder",
  "baking soda",
  "chocolate chips",
  "milk",
  "cinnamon",
  "oats",
];

/**
 * What you have in, as a list you keep rather than a query you retype.
 *
 * The collapsing lives in Picker, next to the section heading, because hiding
 * this should hide the whole section rather than the input while leaving the
 * list behind. Half-hidden is worse than either: the heading promises a thing
 * and a row of chips is what arrives.
 */
/**
 * What the cupboard is doing to the results, in one sentence.
 *
 * It has to say two different things, because the pantry does two different
 * things. On its own it *orders* the list: makeable first, then one-short. With
 * something typed in the box above, the texture match decides the order and the
 * pantry only nudges -- 0.15 if you can make it, 0.08 one short -- so it breaks
 * ties among the matches rather than leading.
 *
 * "Recipes you can make come first" was on screen in both cases, which was a
 * plain untruth in the second: a reader who typed "chewy brownie" and added
 * five staples was told the makeable ones came first when they did not, and
 * the only way to find out was to count.
 *
 * Both are short because this sits under a heading that already says what the
 * section is. The long versions spelled out the whole bargain, which is worth
 * saying once in a commit message and not on every render.
 *
 * Exported so the collapsed heading and the open card say the same thing.
 */
export function pantrySummary(count: number, asked: boolean): string {
  if (count === 0) return "Add any ingredients you have.";
  // "Using 7" on its own made the reader supply the noun from the heading two
  // lines up. Shortening the sentence was the point; dropping what the number
  // counts was overshooting it.
  const using = `Using ${count} ingredient${count === 1 ? "" : "s"}.`;
  return asked
    ? `${using} The ones you can make are preferred.`
    : `${using} Recipes you can make come first.`;
}

export function PantryBox({
  items,
  ready,
  onAdd,
  onRemove,
  onClearAll,
  changed,
  asked,
}: {
  items: string[] | null;
  ready: boolean;
  onAdd: (item: string) => void;
  onRemove: (item: string) => void;
  onClearAll: () => void;
  /** True when the list has been edited since the ranking last used it. */
  changed: boolean;
  /** True when something has been typed in the box above, which changes what
   *  the pantry is doing and therefore what this says it is doing. */
  asked: boolean;
}) {
  const [draft, setDraft] = useState("");
  const have = items ?? [];
  const suggestions = COMMON.filter((c) => !have.includes(c));

  return (
    <div className="mt-3 rounded-2xl border-2 border-line bg-paper">
      {/* Clearing lives up here, beside the count it undoes, and not in the
          footer with Apply.
 
          The footer only exists while the list differs from what is applied, so
          a reader who had finished adding -- the one most likely to want a
          clean slate next time -- had nothing to clear with. Quiet styling
          because emptying the list is the rarer intent of the two, and it is
          one click from the thing it undoes either way. */}
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <p className="text-sm text-ink-soft">
          {pantrySummary(have.length, asked)}
          {have.length === 0 && " Water and salt are assumed."}
        </p>
        {have.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="-mt-1 flex-none rounded-full px-3 py-1.5 text-xs font-semibold
                       text-clay-deep transition hover:bg-cream-deep"
          >
            Clear all
          </button>
        )}
      </div>

      {/* What you said you have, each removing itself. */}
      {have.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-5 pt-4">
          {have.map((item) => (
            <li key={item}>
              <button
                type="button"
                onClick={() => onRemove(item)}
                aria-label={`Remove ${item}`}
                className="group inline-flex items-center gap-1.5 rounded-full bg-cream-deep
                           px-3 py-1.5 text-sm text-ink transition hover:brightness-95"
              >
                {item}
                <span aria-hidden className="text-ink-faint group-hover:text-clay-deep">
                  ×
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="px-5 pb-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAdd(draft);
              setDraft("");
            }}
            className="mt-4 flex gap-2"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="tahini, bananas, cream cheese…"
              aria-label="Add ingredients you have, separated by commas"
              className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-paper px-4 py-3 text-base
                         placeholder:text-ink-faint focus:border-clay-deep focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="flex-none rounded-2xl bg-clay-deep px-5 font-semibold text-paper
                         transition hover:brightness-90 disabled:opacity-40"
            >
              Add
            </button>
          </form>

          {/* The staples as buttons, because almost every pantry starts with
              the same handful and typing them is the dullest part of this. */}
          {suggestions.length > 0 && (
            <>
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Common
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => onAdd(item)}
                      className="rounded-full border-2 border-line bg-paper px-3 py-1.5 text-sm
                                 text-ink-soft transition hover:border-clay-deep hover:text-ink"
                    >
                      + {item}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {ready && have.length === 0 && (
            <p className="mt-4 text-xs text-ink-faint">
              Type several at once if you like, separated by commas.
            </p>
          )}
      </div>

      {/* A note, not a second button.
 
          This used to be "Use these 5 ingredients", a filled clay button, and
          the box above had "Find a recipe", another filled clay button. One
          question, two submits: nothing told a reader whether both had to be
          pressed, in which order, or what pressing only one would do.

          There is one submit now and it is the one at the top, so this says
          where it is rather than offering a rival. The promise it was there to
          keep is unchanged -- the answer still moves only when the reader says
          so, and adding four things one at a time still does not re-rank the
          page four times. The list itself still saves as it is edited, because
          it is the reader's own data and losing an edit would be worse than
          staleness. */}
      {changed && (
        <div className="border-t-2 border-line px-5 py-4">
          <p className="text-sm text-ink-soft">
            {have.length === 0
              ? "Your cupboard is empty."
              : `${have.length} ingredient${have.length === 1 ? "" : "s"} ready.`}{" "}
            <span className="font-semibold text-ink">
              Not in the results yet. Press Find a recipe.
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
