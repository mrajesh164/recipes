"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { refusesOptimiser } from "@/lib/image-hosts";
import { Recommendation } from "./Recommendation";
import { asRankable } from "@/lib/rankable";
import {
  interpret, matchScore, dominantTexture, candidatesFor, pantryFit, mentions, type PantryFit,
  type Texture, type Interpretation, type Rankable,
} from "@recipes/core";
import type { ScoredRecipe } from "@/lib/recipes";
import { RecipeActions } from "./RecipeActions";
import { WhyThisOne } from "./WhyThisOne";
import { PantryBox, pantrySummary } from "./PantryBox";
import { usePantry } from "@/lib/pantry-store";
import { ratioDistribution, type RatioDistribution } from "@/lib/ratios";
import { readUnknownWords, type Guess, type Inference } from "@/lib/semantic";
import { dishLabel } from "@/lib/dish-label";

/**
 * Pick a texture, get one recipe, then browse the rest if you want to.
 *
 * The one recommendation comes first and the wall of cookies comes after,
 * deliberately in that order. Landing on thirteen recipes with conflicting
 * numbers is the overwhelm this project exists to remove; landing on an answer
 * and then choosing to look further is not the same thing.
 *
 * Ranking happens in the browser because the whole corpus arrives with the
 * page, so changing texture is instant with no second request.
 */

/**
 * Clicking one fills the box, so the vocabulary is discoverable.
 *
 * Fills it and stops there. These used to submit as well, which made them the
 * one route to an answer that skipped the Find button -- so the first thing a
 * new reader clicked taught them that recipes appear on their own, and the
 * button beside the box looked decorative. Now every answer on this page comes
 * from the same deliberate press.
 */
const EXAMPLES = [
  "chewy",
  "crispy edges, soft middle",
  "extra thick oatmeal",
  "peanut butter, no mixer",
  "best snickerdoodle",
];

export function Picker({ recipes }: { recipes: ScoredRecipe[] }) {
  // `draft` is what is in the box; `query` is what has been submitted.
  // Interpreting every keystroke meant "very cri" flashed "I couldn't read
  // anything in that" mid-word and the whole page rearranged under the
  // cursor. Nothing happens now until you finish and press Enter.
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const box = useRef<HTMLInputElement>(null);
  /**
   * Pressed with nothing to go on.
   *
   * The button used to be disabled when both sections were empty, which is
   * accurate and says nothing: a faded control gives no reason and no next
   * step, and both sections really are optional, so "empty" is a state a
   * reader can reach by just arriving. Enabled with an answer is better than
   * disabled with none.
   */
  const [askedNothing, setAskedNothing] = useState(false);

  /**
   * Words the vocabulary did not know, read as the nearest thing it does.
   *
   * Only runs when the keyword and misspelling tiers both came up empty, so a
   * query made of words the box already knows never loads the model and never
   * waits. See lib/semantic.ts for why the result is shown rather than applied
   * silently.
   */
  const [inferences, setInferences] = useState<Inference[]>([]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    setInferences([]);
    setGuesses([]);
    const first = interpret(query);
    if (query.trim() === "" || first.unrecognised.length === 0) return;

    let cancelled = false;
    setReading(true);
    readUnknownWords(first.unrecognised)
      .then((found) => {
        if (cancelled) return;
        setInferences(found.inferences);
        setGuesses(found.guesses);
      })
      // A failed model load must not break the search. The keyword tiers have
      // already produced an answer; this one only ever adds to it.
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  // Substituting and re-interpreting, rather than scoring the inference
  // separately. An inferred word takes the weights its match already carries,
  // so there is one scoring path and the rest of the app cannot tell which
  // tier answered.
  const resolved = inferences.reduce(
    (q, i) => q.replace(new RegExp(`\\b${i.typed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), i.meant),
    query,
  );
  const interpretation = interpret(resolved);
  const { items: pantryItems, add, remove, clearAll, ready } = usePantry();
  /**
   * Shut on arrival.
   *
   * Open, it was the largest thing on the page: a card with the chips, a text
   * field, a row of ten staples and an apply button, all before anything had
   * been asked. Somebody landing here met two full-size forms and had to work
   * out which one was the point. Shut, the page opens as one question with a
   * quieter second way underneath it, which is the order they actually rank
   * in -- the box is the front door and the cupboard is the alternative.
   *
   * The button says "Show 5" when there is a pantry to show, and the line
   * under the heading says what it is doing to the results, so a collapsed
   * section that is still affecting the ranking says so rather than hiding it.
   */
  const [pantryOpen, setPantryOpen] = useState(false);

  /**
   * What the ranking is using, as against what is being edited.
   *
   * The pantry saves every change immediately -- it is the reader's own list
   * and losing an edit would be worse than any staleness. But the *answer* only
   * moves when they say so. Adding four things one at a time re-ranked the page
   * four times, so the recommendation kept changing under someone who had not
   * finished describing their cupboard yet.
   *
   * Starts empty, applied to nothing.
   *
   * It used to start in step with the saved list, on the reasoning that a
   * returning reader should not have to re-confirm their own cupboard. That
   * was defensible when the pantry was an equal half of the page, and it is
   * not any more: reloading produced a full recommendation with an empty box
   * and an untouched button, so the page answered a question nobody had asked
   * on this visit, and the one control that is supposed to produce answers had
   * nothing to do with it.
   *
   * Nothing is lost. The list is still loaded and still on screen, the heading
   * still counts it, and the card says it is ready and waiting on the button,
   * so a returning reader is one press from where they used to land. What has
   * gone is the page deciding for them.
   */
  const [applied, setApplied] = useState<string[]>([]);

  const pantryChanged =
    pantryItems !== null &&
    (applied.length !== pantryItems.length ||
      applied.some((item, n) => item !== pantryItems[n]));
  const asked = query.trim().length > 0 && !interpretation.empty;

  // Naming a dish removes candidates rather than reordering them, so the
  // filter happens before the ranking and the filtered pool is what every
  // comparison below is made against. Asking for oatmeal and then being shown
  // where the pick sits among 325 cookies of five different kinds would be
  // answering a wider question than the one asked.
  const named = candidatesFor(recipes, interpretation);

  /**
   * An ingredient ruled out is removed; one asked for is preferred.
   *
   * Asymmetric on purpose. "no nuts" is the one request on this page where
   * being approximately right is worse than being unhelpful -- a reader
   * avoiding an ingredient wants it gone, not ranked lower. Asking *for*
   * something is the ordinary kind of preference, so it nudges like the rest.
   *
   * Still guarded against emptying the pool, and the page says when the guard
   * fired rather than quietly serving what was ruled out.
   */
  const ruledOut = interpretation.excludedIngredients;
  const withoutRuledOut =
    ruledOut.length > 0
      ? named.filter(
          (r) =>
            !ruledOut.some((w) =>
              mentions(
                r.ingredients.map((i) => ({ raw: i.raw_text, canonicalName: i.canonical_name })),
                w,
              ),
            ),
        )
      : named;
  const couldNotRuleOut = ruledOut.length > 0 && withoutRuledOut.length === 0;
  const pool = couldNotRuleOut ? named : withoutRuledOut;

  const wants = interpretation.wantedIngredients;
  const ingredientNudge = (r: ScoredRecipe) => {
    if (wants.length === 0) return 0;
    const has = wants.filter((w) =>
      mentions(
        r.ingredients.map((i) => ({ raw: i.raw_text, canonicalName: i.canonical_name })),
        w,
      ),
    ).length;
    return (has / wants.length) * 0.2;
  };

  // Once per render, not once per row. Every WhyThisOne below plots against
  // the same pool, so deriving the arrays inside each of them repeated the
  // same pass over ~1,400 recipes for every result on screen -- five passes
  // where one does.
  //
  // Not memoised: pool is a new array on every render, so a useMemo keyed on
  // it would recompute every time anyway and only look like it cached.
  const distribution = ratioDistribution(pool);

  /**
   * The pantry orders the answer when it is the question, and nudges it when
   * it is not.
   *
   * Typing "chewy brownie" asks about texture, so texture decides and the
   * pantry only breaks ties -- a nudge in the same range as quick and easy,
   * which are also preferences rather than filters. Typing nothing while
   * holding a pantry asks a different question entirely: not "what should I
   * make" but "what can I make", and there the shortfall *is* the ranking.
   *
   * Never a filter. Filtering to what you can make exactly leaves ten recipes
   * out of 1,385, and combined with a dish it would often leave none -- a dead
   * end rather than an answer. candidatesFor stays the only hard filter.
   */
  const pantryOn = (applied?.length ?? 0) > 0;
  const fitOf = (r: ScoredRecipe) =>
    pantryFit(
      applied,
      r.ingredients.map((i) => ({ raw: i.raw_text, canonicalName: i.canonical_name })),
    );
  const shortfallOf = (r: ScoredRecipe) =>
    pantryOn ? fitOf(r).missing.length : 0;

  // 0 short is worth about what melted butter is worth to "easy": enough to
  // win a close call, not enough to beat a texture the reader asked for.
  const pantryNudge = (r: ScoredRecipe) => {
    if (!pantryOn) return 0;
    const n = shortfallOf(r);
    return n === 0 ? 0.15 : n === 1 ? 0.08 : n === 2 ? 0.03 : 0;
  };

  const ranked = asked
    ? [...pool].sort(
        (a, b) =>
          matchScore(asRankable(b), interpretation) + pantryNudge(b) + ingredientNudge(b) -
          (matchScore(asRankable(a), interpretation) + pantryNudge(a) + ingredientNudge(a)),
      )
    : pantryOn
      ? [...pool]
          .map((r) => ({ r, short: shortfallOf(r) }))
          .sort((a, b) => a.short - b.short || (b.r.rating ?? 0) - (a.r.rating ?? 0))
          .map((x) => x.r)
      : [];

  const best = ranked[0];
  const want = dominantTexture(interpretation);

  return (
    <div>
      {/* The h1 asks the question; the two sections under it are the two ways
          to answer it.
 
          It used to be the field label as well, on the reasoning that this
          page *is* the search so labelling the box twice was redundant. That
          held while there was one way in. There are two now, and leaving the
          pantry as a line of small print under the box said it was an
          afterthought rather than the other half -- so each way gets a heading
          and they carry the same weight. */}
      <h1 className="font-script text-display font-bold text-clay-deep">
        What are you after?
      </h1>

      {/* The instruction, above the field rather than below it.
 
          This sentence used to live under the examples, which meant the page
          read: a question, a label, an empty box, five chips, and only then
          what any of it was for. The one line telling you what happens when
          you type was the sixth thing you came to. */}
      <p className="mt-3 text-base text-ink">
        <span className="font-bold">{recipes.length}</span> recipes in the jar.
        Add what you have if you like, describe what you want, and find a
        recipe!
      </p>

      <section className="mt-6">
        <div className="flex items-baseline justify-between gap-4">
          {/* "And", not "Or". They combine, and the code has always combined
              them: a query filters the pool and sets the order, and the pantry
              adds a nudge on top of that score. "Or" told the reader they had
              to choose, which is both wrong and the more confusing of the two
              readings -- it makes the second section look like a different
              tool rather than more of the same question. */}
          {/* The word "optional", on the heading, in lower case beside it.
 
              Two headings in the same uppercase treatment said these were two
              things to fill in. Collapsing the section and saying "And" fixed
              the order and the relationship but not the obligation: a reader
              could still think the box above was half a form. The marker is
              the cheapest possible answer and the only one that cannot be
              misread -- it is the word itself, next to the thing it applies
              to, rather than a visual hint the reader has to interpret.

              Lower case and ink-faint so it reads as an aside on the heading
              and not as a second heading of its own. */}
          {/* The number becomes a mark rather than a character.
 
              As "1." in the same faint small caps as the words, it was part of
              the sentence and the whole line floated on the cream with nothing
              to anchor it. A filled circle gives the step a place to start and
              makes two sections read as two steps at a glance, before anything
              is read. The words go from ink-faint to ink for the same reason:
              these are the only headings on the page and they were the
              quietest text on it.

              "optional" is gone from the heading by request. Nothing states
              the step is skippable now; what implies it is that the section
              arrives collapsed and Find a recipe works without it. */}
          <h2 className="flex items-center gap-2.5">
            <span className="inline-grid h-6 w-6 flex-none place-items-center rounded-full bg-clay-deep text-xs font-bold text-paper">1</span>
            <span className="text-sm font-bold uppercase tracking-[0.14em] text-ink">Add what you have</span>
          </h2>
          <button
            type="button"
            onClick={() => setPantryOpen((o) => !o)}
            aria-expanded={pantryOpen}
            // An outline pill, not a text link. Until the card is open this is
            // the only control in the section, and a quiet word at the far
            // right of a heading reads as a label rather than as the way in.
            className="flex-none rounded-full border-2 border-clay-deep bg-paper px-3 py-1.5
                       text-xs font-semibold text-clay-deep transition hover:bg-cream-deep"
          >
            {pantryOpen
              ? "Hide"
              : (pantryItems?.length ?? 0) > 0
                ? `Show ${pantryItems!.length}`
                /* "Show" names the mechanism. With an empty cupboard there is
                   nothing to show and no reason for a reader to guess this is
                   where ingredients go, so it names the action instead. Once
                   there is a list, "Show 5" is accurate and says how much is
                   behind it. */
                : "Add ingredients"}
          </button>
        </div>

        {/* What the closed section is doing, said rather than implied.
 
            A collapsed pantry still orders the results, so leaving nothing but
            a heading and a "Show 5" would mean the ranking was being moved by
            something the reader cannot see -- the same fault as a scoring
            bonus with no visible reason behind it. With nothing in it, the line
            is the invitation instead. */}
        {!pantryOpen && (
          <p className="mt-2 text-sm text-ink-soft">
            {/* Counted off the list, not off what the ranking last used.
 
                Reading it from `applied` meant Clear all emptied the chips and
                left the line saying "Using 5 ingredients" -- defensible, since
                the ranking really was still using five, and useless, because
                the five it named were no longer on screen to point at. A line
                under a list should describe that list. */}
            {pantrySummary(pantryItems?.length ?? 0, asked)}
          </p>
        )}

        {pantryOpen && (
          <PantryBox
            asked={asked}
            items={pantryItems}
            ready={ready}
            onAdd={add}
            onRemove={remove}
            onClearAll={clearAll}
          />
        )}
      </section>

      {/* Not a disclosure any more. The dotted rule is the same device the
          home page uses to say "a different thing starts here". */}
      <div className="dotted-rule mt-10" aria-hidden />

      {/* The toggle sits on the heading, not inside the card, so hiding this
          hides the section. It used to collapse the card's body and leave the
          list of ingredients behind, which is the worst of both: the heading
          promises a thing and a row of chips is what arrives. */}
      <section className="mt-6">
        {/* Numbered, because two headings in the same treatment are a pair of
            labels and a reader has to work out for themselves whether they are
            alternatives, a sequence, or both halves of one form. "1" and "2"
            answer that before the words do, and "optional" on the second says
            the sequence can stop after the first. */}
        <h2 className="flex items-center gap-2.5">
          <span className="inline-grid h-6 w-6 flex-none place-items-center rounded-full bg-clay-deep text-xs font-bold text-paper" aria-hidden>2</span>
          <label htmlFor="q" className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
            Describe what you want
          </label>
        </h2>
      {/* One submit for the whole page.
 
          The box had "Find a recipe" and the pantry card had "Use these 5
          ingredients", both filled clay buttons, for one question. Nothing
          said whether both needed pressing, in what order, or what happened if
          you pressed only one -- and the two sections combine, so there was
          never a reason for two commits.

          This one takes both: what is typed and whatever the cupboard says
          right now. */}
      {/* The form holds the field; its submit sits at the foot of the page.
 
          A button outside its own form, reaching it by id. That is deliberate
          rather than clever: the submit now commits both sections, so it
          belongs after both of them, and it cannot simply be moved inside a
          form wrapping the pair because PantryBox has a form of its own for
          adding an ingredient. Nested forms are invalid and browsers discard
          the inner one, which would have quietly broken Add. The form
          attribute is the thing HTML provides for exactly this. */}
      <form
        id="find"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim() === "" && (pantryItems?.length ?? 0) === 0) {
            setAskedNothing(true);
            return;
          }
          setAskedNothing(false);
          setQuery(draft);
          setApplied(pantryItems ?? []);
        }}
        className="mt-3"
      >
        <input
          id="q"
          ref={box}
          type="search"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            // Clearing the box (the native ×, or select-all-delete) should
            // clear the answer too, rather than leaving a stale one behind.
            if (e.target.value === "") setQuery("");
          }}
          placeholder="extra chewy oatmeal, crispy edges, quick…"
          autoComplete="off"
          className="w-full rounded-2xl border-2 border-line bg-paper px-5 py-4 text-lg
                     placeholder:text-ink-faint focus:border-clay-deep focus:outline-none"
        />
      </form>

      <ul className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <li key={e}>
            <button
              type="button"
              onClick={() => {
                setDraft(e);
                // Focus moves to the box so the next step is where the cursor
                // is: an example that fills a field you are not in reads as
                // nothing having happened.
                box.current?.focus();
              }}
              className="rounded-full border border-line bg-paper px-3 py-2 text-xs text-ink-soft
                         hover:border-pink-deep hover:text-ink"
            >
              {e}
            </button>
          </li>
        ))}
      </ul>

      <Reading
        query={query}
        interpretation={interpretation}
        count={recipes.length}
        poolCount={pool.length}
        couldNotRuleOut={couldNotRuleOut}
        inferences={inferences}
        guesses={guesses}
        reading={reading}
        onTry={(phrase) => {
          setDraft(phrase);
          setQuery(phrase);
        }}
      />

      </section>

      {/* The submit, after both sections, because it commits both.
 
          Beside the field it looked like the field's button, which was true
          when it only took what was typed and stopped being true when it
          started taking the cupboard too. At the foot of the inputs it reads
          as what it is: the one thing you press when you have finished saying
          what you want. */}
      <div className="mt-8">
        <button
          type="submit"
          form="find"
          className="w-full rounded-2xl bg-clay-deep px-6 py-4 text-lg font-semibold
                     text-paper transition hover:brightness-90 sm:w-auto"
        >
          Find a recipe
        </button>
      </div>

      {/* Said at the moment of the press, not before it. */}
      {askedNothing && (
        <p className="mt-3 text-sm font-semibold text-clay-deep">
          Nothing to go on yet. Add ingredients above, or describe what you
          want.
        </p>
      )}

      {best && (
        <Recommendation
          recipe={best}
          want={want}
          distribution={distribution}
          fit={pantryOn ? fitOf(best) : undefined}
          query={query}
          interpretation={interpretation}
        />
      )}

      {(asked || pantryOn) && ranked.length > 1 && (
        <CloseMatches
          matches={ranked.slice(1, 5)}
          distribution={distribution}
          fitOf={(r) => (pantryOn ? fitOf(r) : undefined)}
          interpretation={interpretation}
          want={want}
        />
      )}
    </div>
  );
}

/**
 * The next few matches, as rows rather than a wall.
 *
 * A grid of every recipe stopped making sense the moment the corpus passed a
 * couple of dozen: scrolling two hundred photographs to find a cookie is the
 * overwhelm this project exists to remove, just with better pictures. So only
 * the near misses are shown.
 *
 * Each row used to end with the one ratio it differed most on -- "-84 g
 * sugar", "-62% brown sugar". It was precise and nobody asked for it: a list
 * of runners-up is scanned, not studied, and four rows of signed arithmetic
 * read as noise. The same numbers are a click away, in context, as plots.
 *
 * Fixed at four, so the page is the same height whether the corpus holds
 * thirteen recipes or a thousand.
 */
function CloseMatches({
  matches,
  distribution,
  fitOf,
  interpretation,
  want,
}: {
  matches: ScoredRecipe[];
  /** Computed once by the caller, not per row -- see lib/ratios.ts. */
  distribution: RatioDistribution;
  /** Pantry coverage for a row, or undefined where no pantry is in play. */
  fitOf: (r: ScoredRecipe) => PantryFit | undefined;
  /** The same query the pick was judged on, so a runner-up answers it too. */
  interpretation: Interpretation;
  want: Texture | null;
}) {
  return (
    <section className="mt-10">
      {/* Darker and a size up than the labels inside the cards. Those sit on
          opaque paper; this one sits directly on the sprinkles, and faint
          grey small-caps over a field of coloured dots is the one place on
          the page where the background wins. */}
      <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
        Close behind
      </h2>
      {/* On paper, like everything else that carries detail. These rows used
          to sit straight on the sprinkles, with thumbnails and small grey
          type competing against a field of coloured dots. */}
      <ul className="mt-3 divide-y divide-line-soft overflow-hidden rounded-2xl border-2 border-line bg-paper">
        {matches.map((r) => (
          <li key={r.id}>
            {/* Native <details> rather than a dialog: several can be open at
                once, which is the point -- you are comparing. It also brings
                keyboard support and independent toggling with no state. */}
            <details className="group">
              <summary
                className="flex cursor-pointer list-none items-center gap-4 px-4 py-3
                           hover:bg-cream-deep [&::-webkit-details-marker]:hidden"
              >
                {r.image_url && (
                  <span className="relative block h-14 w-14 flex-none overflow-hidden rounded-xl">
                    <Image
                      src={r.image_url}
                      unoptimized={refusesOptimiser(r.image_url)}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold group-open:text-clay-deep">
                    {r.title}
                  </span>
                  <span className="block text-xs text-ink-faint">
                    {r.dish_type ? `${dishLabel(r.dish_type)} · ` : ""}
                    {r.source_name}
                    {r.rating !== null && ` · ${r.rating}★`}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="flex-none text-ink-faint transition-transform group-open:rotate-90"
                >
                  ›
                </span>
              </summary>

              {/* No card of its own any more: the list around it is already
                  paper, so a second bordered box inside it was a box in a
                  box. */}
              <div className="ml-[4.5rem] mr-4 pb-5">
                {/* The real interpretation, not null. These rows used to show
                    ratio plots whatever was asked, so someone who typed
                    "quick, no mixer" got butter-per-flour four times over and
                    never found out that two of the runners-up also skip the
                    chilling. A runner-up has to answer the question the pick
                    was answering, or there is no comparing them. */}
                <div className="mb-5">
                  <RecipeActions recipe={r} />
                </div>

                {/* No heading. The row above already names the recipe and
                    the plot labels say what they are, so a small-caps "Why
                    it's close" over the top was a label on labelled things. */}
                <WhyThisOne
                  recipe={r}
                  distribution={distribution}
                  interpretation={interpretation}
                  want={want}
                        />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * What the box understood, said out loud.
 *
 * This is the whole reason a search box is allowed to replace three buttons.
 * Presets can't be misread; free text can, and silently. Showing the reading
 * back -- including the words that meant nothing -- is what keeps it honest,
 * and it teaches the vocabulary without a help page.
 */
function Reading({
  query,
  interpretation: i,
  count,
  poolCount,
  couldNotRuleOut,
  inferences,
  guesses,
  reading,
  onTry,
}: {
  query: string;
  interpretation: Interpretation;
  /** Corpus size, shown in the empty state. */
  count: number;
  /** How many recipes survived the dish filter. */
  poolCount: number;
  /**
   * Set when every recipe uses something the reader ruled out, so the filter
   * could not be honoured. Said out loud rather than passed over: a reader who
   * asked for no nuts and is shown nuts needs to know the page failed to do it.
   */
  couldNotRuleOut: boolean;
  /** Words read as something else, shown so a wrong read is correctable. */
  inferences: Inference[];
  /** Words too uncertain to read, offered as a question instead. */
  guesses: Guess[];
  /** The model is still loading or still thinking. */
  reading: boolean;
  /** Search one of the offered words instead. */
  onTry: (phrase: string) => void;
}) {
  // Nothing to report until something has been typed. The invitation and the
  // corpus size now sit above the field, where they are read before the box
  // rather than after the examples.
  if (query.trim().length === 0) return null;

  if (i.empty && reading) {
    return (
      <p className="mt-6 text-sm text-ink-soft">
        Reading that&hellip;{" "}
        <span className="text-ink-faint">
          working out what those words mean, the first time takes a moment
        </span>
      </p>
    );
  }

  if (i.empty) {
    return (
      <div className="mt-6 rounded-2xl border-2 border-pink bg-paper px-5 py-4">
        {guesses.length > 0 ? (
          <>
            {/* Not a dead end. The words that were too uncertain to act on are
                still the best lead available, so they are offered as a
                question rather than thrown away. */}
            <p className="text-sm font-semibold">
              I&apos;m not sure about{" "}
              {guesses.map((g, n) => (
                <span key={g.typed}>
                  {n > 0 && (n === guesses.length - 1 ? " or " : ", ")}
                  <span className="italic">{g.typed}</span>
                </span>
              ))}
              . Did you mean one of these?
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {[...new Set(guesses.flatMap((g) => g.options))].map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => onTry(option)}
                    className="rounded-full border border-line bg-paper px-3 py-2 text-xs
                               font-semibold text-ink-soft transition-colors
                               hover:border-pink-deep hover:text-ink"
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            {/* Nobody can predict what people will type, so this case is
                permanent and worth designing rather than apologising for.
 
                It used to be "I couldn't read anything in that", followed by
                three categories and ten examples in parentheses -- a paragraph
                to read when the reader has just learned that reading did not
                work. It names what it could not place, says the two things you
                can do, and makes the second one pressable. */}
            <p className="text-sm font-semibold">
              I&apos;m not sure about{" "}
              <span className="italic">{query.trim()}</span>.
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              Try a different word, or pick one of these:
            </p>
            {/* One from each kind of thing the box understands: how it turns
                out, what it is, and how much work it is. Pressable, because a
                word you can click is a shorter route than a word you have to
                copy. */}
            <ul className="mt-2 flex flex-wrap gap-2">
              {["chewy", "fudgy", "cakey", "oatmeal", "quick", "no mixer"].map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => onTry(option)}
                    className="rounded-full border border-line bg-paper px-3 py-2 text-xs
                               font-semibold text-ink-soft transition-colors
                               hover:border-pink-deep hover:text-ink"
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 text-sm">
      {/* Only when there is something after the colon.
 
          A query that is all exclusions -- "no cookie, no brownie, no muffin"
          -- parses fine and understands nothing, because every word it
          recognised was spent on a negation. The paragraph rendered anyway,
          so the page read "Reading that as:" followed by white space, and the
          sentence that said what had actually happened was the line below. */}
      {i.understood.length > 0 && (
        <p>
          <span className="text-ink-soft">Reading that as: </span>
          {i.understood.map((u, n) => (
            <span key={u}>
              {n > 0 && <span className="text-ink-faint">, </span>}
              <span className="font-semibold">{u}</span>
            </span>
          ))}
        </p>
      )}
      {inferences.length > 0 && (
        <p className="mt-1 text-ink-soft">
          {inferences.map((inf, n) => (
            <span key={inf.typed}>
              {n > 0 && ", "}
              read <span className="italic">{inf.typed}</span> as{" "}
              <span className="font-semibold text-ink">{inf.meant}</span>
            </span>
          ))}
          .
        </p>
      )}

      {i.dishes.length > 0 && (
        <p className="mt-1 text-ink-soft">
          Looking at <span className="font-semibold text-ink">{poolCount}</span>{" "}
          {i.dishes.join(" and ")} recipes.
        </p>
      )}

      {/* A negation is acted on now, so it is reported as an action rather
          than as an apology. It used to say "I can rank toward a texture but
          not away from one", which was true when the word was being dropped
          and became a lie the moment it was not. */}
      {i.refused.length > 0 && (
        <p className="mt-1 text-ink-soft">
          Left out the ones that are mainly{" "}
          {i.refused.map((w, n) => (
            <span key={w}>
              {n > 0 && (n === i.refused.length - 1 ? " or " : ", ")}
              <span className="font-semibold text-ink">{w}</span>
            </span>
          ))}
          .
        </p>
      )}

      {/* A dish is removed, not demoted, so it does not get the texture
          wording. "The ones that are mainly peanut butter" is a sentence about
          a texture; a peanut butter cookie either is one or is not. */}
      {i.excludedDishes.length > 0 && (
        <p className="mt-1 text-ink-soft">
          Leaving out{" "}
          {i.excludedDishes.map((d, n) => (
            <span key={d}>
              {n > 0 && (n === i.excludedDishes.length - 1 ? " and " : ", ")}
              <span className="font-semibold text-ink">{d}</span>
            </span>
          ))}
          {" "}altogether.
        </p>
      )}

      {/* A substitution is shown, not made quietly. Reading "cocnut" as
          coconut is helpful; doing it without saying so is the page deciding
          what you meant. */}
      {i.readIngredientsAs.length > 0 && (
        <p className="mt-1 text-ink-faint">
          {i.readIngredientsAs.map((r, n) => (
            <span key={r.typed}>
              {n > 0 && ", "}
              Read <span className="italic">{r.typed}</span> as{" "}
              <span className="font-semibold text-ink-soft">{r.meant}</span>
            </span>
          ))}
          .
        </p>
      )}

      {i.excludedIngredients.length > 0 && !couldNotRuleOut && (
        <p className="mt-1 text-ink-soft">
          Without{" "}
          {i.excludedIngredients.map((w, n) => (
            <span key={w}>
              {n > 0 && (n === i.excludedIngredients.length - 1 ? " or " : ", ")}
              <span className="font-semibold text-ink">{w}</span>
            </span>
          ))}
          .
        </p>
      )}

      {/* Said out loud rather than silently ignored. A reader who asked for no
          nuts and is shown nuts needs to know the filter could not be honoured,
          because the alternative is trusting a page that quietly failed. */}
      {couldNotRuleOut && (
        <p className="mt-1 text-pink-deep">
          Every recipe here uses{" "}
          <span className="font-semibold">{i.excludedIngredients.join(" or ")}</span>, so
          these are not filtered.
        </p>
      )}

      {i.wantedIngredients.length > 0 && (
        <p className="mt-1 text-ink-soft">
          Preferring the ones with{" "}
          {i.wantedIngredients.map((w, n) => (
            <span key={w}>
              {n > 0 && (n === i.wantedIngredients.length - 1 ? " and " : ", ")}
              <span className="font-semibold text-ink">{w}</span>
            </span>
          ))}
          .
        </p>
      )}

      {/* "No recipe here uses X" rather than "I don't know what X means".
 
          The second was the old wording and it claimed too much: an
          unrecognised word now means the corpus's own ingredient lines do not
          contain it, which is a fact about this collection of recipes and not
          about the word. A reader who asks for quinoa has not been
          misunderstood; they have been told, correctly, that there is nothing
          here with quinoa in it. */}
      {i.unrecognised.length > 0 && (
        <p className="mt-1 text-ink-faint">
          {/* "I'm not sure about X" rather than "No recipe here uses X".
 
              The old line claimed more than the app knows. Unrecognised means
              the word matched nothing in the vocabulary, which for "quinoa" does
              imply no recipe uses it and for "hello" implies nothing at all --
              and it was the sentence a reader got after typing a greeting. This
              one is true of both, and unlike the old one it ends with somewhere
              to go rather than with the word "ignored". */}
          I&apos;m not sure about{" "}
          {i.unrecognised.map((w, n) => (
            <span key={w}>
              {/* Oxford-less list: "a", "a and b", "a, b and c". */}
              {n > 0 && (n === i.unrecognised.length - 1 ? " and " : ", ")}
              <span className="italic">{w}</span>
            </span>
          ))}
          . Try a different word, or pick one of the examples above.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ the answer -- */

/* -------------------------------------------------------------- the wall -- */
