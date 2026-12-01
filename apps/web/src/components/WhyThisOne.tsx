"use client";

import { effortFor, type Interpretation, type PantryFit, type Texture } from "@recipes/core";
import type { ScoredRecipe } from "@/lib/recipes";
import type { RatioDistribution } from "@/lib/ratios";
import { useState } from "react";
import { RangePlot } from "./RangePlot";

/**
 * The evidence behind a recommendation, matched to what was actually asked.
 *
 * This used to always show ingredient ratios. But someone who types "quick, no
 * mixer" is not asking about butter-per-flour -- they are asking about effort,
 * and answering with a ratio plot answers a question they did not ask. So the
 * reasons shown follow the query: effort first when effort was asked about,
 * ratios when texture was, both when both.
 *
 * Shared by the recommendation, the signed-out example, and the compare dialog,
 * so all three explain themselves the same way and cannot drift apart.
 */

export function WhyThisOne({
  recipe,
  distribution,
  fit,
  interpretation,
  want,
  ratiosOpen = false,
}: {
  recipe: ScoredRecipe;
  /**
   * Three arrays of numbers, not the corpus. This is a client component, so
   * anything here is serialised into the page; the plots never needed more
   * than the ratios, and the corpus is 1,385 rows of everything else.
   */
  distribution: RatioDistribution;
  /** How the reader's pantry covers it. Absent where no pantry is in play. */
  fit?: PantryFit;
  /** Null in the dialog, where nothing was asked -- then ratios are the default. */
  interpretation: Interpretation | null;
  want: Texture | null;
  /** True when the reader opened this panel in order to see the ratios. */
  ratiosOpen?: boolean;
}) {
  const [ratiosShown, setRatiosShown] = useState(ratiosOpen);
  const prefs = interpretation?.prefs;
  const askedEffort = Boolean(prefs?.quick || prefs?.easy || prefs?.popular);
  const askedTexture = want !== null;
  // With no query at all (the dialog), the ratios are the interesting thing.
  const showRatios = askedTexture || !askedEffort;

  const mine = recipe.scores.ratios;

  // Empty in the detail panel, where nothing was asked, so there is no word to
  // look for and nothing to quote.
  const grams = (n: number) => `${Math.round(n * 100)} g`;

  /**
   * Kept for the degenerate case, where a bar cannot say anything and the
   * figure is all there is.
   *
   * The denominator is in the string, not assumed.
   *
   * "79%" on its own left the obvious question unanswered, 79% of what. It is
   * 79% of the sugar in the recipe, and when a figure is shown at all the only
   * place that fact can live is next to it.
   */
  const shareOfSugar = (n: number) => `${Math.round(n * 100)}% of the sugar`;

  /**
   * One ratio, not three.
   *
   * Three stacked plots asked a reader to compare three things before learning
   * anything, and two of them are usually beside the point: a cookie that won
   * "chewy" won it on butter, and its sugar ratio sitting mid-range is not the
   * reason. The lead is whichever ratio this recipe is furthest from the
   * middle on, because that is the one with something to say. The other two
   * are a click away rather than gone, which is the same bargain the effort
   * reasons already strike.
   */
  const plots = mine
    ? [
        {
          label: "Butter",
          hint: "more = chewier",
          values: distribution.fatPerFlour,
          picked: mine.fatPerFlour,
          format: grams,
        },
        {
          label: "Brown sugar",
          hint: "more = chewier, softer",
          values: distribution.brownShare,
          picked: mine.brownShare,
          format: shareOfSugar,
        },
        {
          label: "Sugar",
          hint: "more = crispier",
          values: distribution.sugarPerFlour,
          picked: mine.sugarPerFlour,
          format: grams,
        },
      ]
    : [];

  return (
    <div>


      {/* All three behind one control, rather than one shown and two hidden.
 
          The lead-plus-two arrangement was there because three stacked plots
          asked a reader to compare three things before learning anything. That
          reasoning holds, and the answer to it turns out to be fewer numbers
          per plot rather than fewer plots -- each one now says where the recipe
          sits in words, so three of them read as a list instead of as
          arithmetic. Behind a button because the ratios are the evidence, and
          evidence is what you go and look at when you want it. */}
      {/* Opened from a button that already said "Show ingredient ratios", the
          plots go straight in. A disclosure inside a panel opened to show them
          is the second door again: two controls, stacked, both reading "Hide
          ingredient ratios". */}
      {showRatios && ratiosOpen && plots.length > 0 && (
        /* No rule of its own here. Opened from a button in a ruled row, the
           panel is already separated from what is above it, and a second line
           -- inset by the panel's padding, so shorter than the first -- read as
           a stray mark rather than a division. */
        <div className={askedEffort ? "mt-3" : "mt-1"}>
          <div className="divide-y divide-line-soft">
            {plots.map((pl) => (
              <RangePlot key={pl.label} {...pl} />
            ))}
          </div>
        </div>
      )}

      {showRatios && !ratiosOpen && (
        /* open when the reader has already asked for exactly this.
 
           On the recommendation the ratios are evidence you go and look at, so
           a closed disclosure is right. Inside a panel opened by a button
           called "See the ratios" it is a second door in front of the thing
           just asked for: see, then show, for one intention. */
        <details
          open={ratiosShown}
          onToggle={(e) => setRatiosShown(e.currentTarget.open)}
          /* A named group, because this sits inside another one.
 
             Each runners-up row is its own <details className="group">, and
             group-open: matches any open ancestor carrying "group" -- so once
             a row was expanded, the label inside it read "Hide ingredient
             ratios" for ever, whatever its own disclosure was doing. Naming
             this one ties its labels to its own state.

             open is React state with onToggle rather than a bare prop, so a
             re-render of the card cannot snap the disclosure back open under
             somebody who has just closed it. */
          /* pt-3, because the summary is a pill now: with no padding its top
             edge sat on the rule the border-t draws, so the button looked
             stuck to the line rather than placed under it. */
          className={`group/ratios ${askedEffort ? "mt-3" : "mt-1"} border-t border-line-soft pt-3`}
        >
          {/* An outlined pill, not words on a surface.
 
              As bare text it read as a caption that happened to be clickable,
              which on a card of real buttons made it the one control you had to
              guess at. The border says it is pressable before the cursor does. */}
          <summary
            className="inline-flex w-fit cursor-pointer list-none items-center rounded-full border-2 border-clay-deep bg-paper px-3 py-2 text-xs font-semibold text-clay-deep transition hover:bg-cream-deep [&::-webkit-details-marker]:hidden focus-visible:bg-clay-deep focus-visible:text-paper focus-visible:outline-none"
          >
            <span className="group-open/ratios:hidden">Show ingredient ratios</span>
            <span className="hidden group-open/ratios:inline">Hide ingredient ratios</span>
          </summary>

          {plots.length > 0 ? (
            <div className="divide-y divide-line-soft">
              {plots.map((pl) => (
                <RangePlot key={pl.label} {...pl} />
              ))}
            </div>
          ) : (
            /* Said rather than left blank. A disclosure that opens onto
               nothing reads as broken; this reads as an answer. */
            <p className="px-0.5 pb-3 pt-1 text-xs text-ink-soft">
              Not enough of this ingredient list could be read to work out its
              ratios.
            </p>
          )}
        </details>
      )}

      {/* What the cupboard says, in the same shape as the effort reasons --
          it is the same kind of statement, and giving it its own treatment
          would make a reader weigh two things that answer one question. */}
      {fit && fit.required > 0 && (
        <ul className="mt-3 space-y-2">
          <Reason
            good={fit.missing.length === 0}
            label={
              fit.missing.length === 0
                ? `You have all ${fit.required} ingredients`
                : `You have ${fit.have} of ${fit.required} ingredients. Missing ${listed(fit.missing)}`
            }
          />
        </ul>
      )}

      {askedEffort && prefs && <EffortReasons recipe={recipe} prefs={prefs} />}
    </div>
  );
}

/**
 * Effort answers: tools, time and faff.
 *
 * Honest in both directions. If you asked for quick and the pick still needs
 * chilling, that is said plainly rather than omitted -- it was still the best
 * match overall, and hiding the one drawback is how a recommendation stops
 * being trustworthy.
 */
/**
 * One reason, ticked or flagged.
 *
 * Shared because the pantry and the effort preferences are the same kind of
 * statement -- something about this recipe that answers what was asked -- and
 * two copies of the row would drift the moment one of them changed.
 */
function Reason({ good, label }: { good: boolean; label: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <span
        aria-hidden
        className={[
          "mt-[3px] grid h-4 w-4 flex-none place-items-center rounded-full text-xs font-bold",
          // ink-soft, not ink-faint: faint on cream-deep is 4.11, under AA.
          good ? "bg-sage-deep text-paper" : "bg-cream-deep text-ink-soft",
        ].join(" ")}
      >
        {good ? "\u2713" : "!"}
      </span>
      <span className={good ? "" : "text-ink-soft"}>{label}</span>
    </li>
  );
}

/**
 * A shopping list in a sentence.
 *
 * Two read better joined than listed, and past three the names stop being the
 * point -- at that distance the useful fact is that it is a trip to the shop,
 * not which four items.
 */
function listed(items: string[]): string {
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  if (items.length === 3) return `${items[0]}, ${items[1]} and ${items[2]}`;
  return `${items[0]}, ${items[1]} and ${items.length - 2} more`;
}

function EffortReasons({
  recipe,
  prefs,
}: {
  recipe: ScoredRecipe;
  prefs: Interpretation["prefs"];
}) {
  const reasons: { good: boolean; label: string }[] = [];

  /**
   * Typical for this kind of thing, the same figures the ranking uses.
   *
   * These were two constants here, 12 ingredients and 18 minutes, measured
   * over the whole corpus. That was already better than the cookie-era bars
   * they replaced, but it still told a banana bread it took longer than most
   * when most banana breads take 55 minutes. The label and the ranking now
   * read the same per-dish medians, so they cannot disagree about what counts
   * as quick.
   */
  const typical = effortFor(recipe.dish_type);

  if (prefs.quick) {
    reasons.push(
      recipe.chills_dough
        ? { good: false, label: "Does need chilling" }
        : { good: true, label: "No chilling, straight in the oven" },
    );
    if (recipe.bake_minutes !== null) {
      const quick = recipe.bake_minutes <= typical.bakeMinutes;
      reasons.push({
        good: quick,
        label: quick
          ? `${recipe.bake_minutes} minutes to bake, on the quick side`
          : `${recipe.bake_minutes} minutes to bake, longer than most`,
      });
    }
  }

  if (prefs.easy) {
    if (recipe.method === "melted") {
      reasons.push({ good: true, label: "Melted butter, no mixer needed" });
    } else if (recipe.method === "creamed") {
      reasons.push({ good: false, label: "Creamed butter, you'll want a mixer" });
    }
    /**
     * A band around the median, because one ingredient is not a difference.
     *
     * This was a straight split on the median, so 12 ingredients against a
     * typical 11.35 came out as "more than most" -- a claim that sounds like a
     * warning and rests on two thirds of one ingredient. The medians per dish
     * are 10, 11, 11, 12, 12, 13 and 13 against an overall 12, so the variation
     * between whole dish types is about three; anything inside that is noise
     * and saying it out loud is the interface vouching for a difference it
     * cannot see.
     *
     * So the count is always stated and the comparison only when it earns its
     * place: two below to be short, three above to be long, and "about
     * average" in between, which is the same word the ratio bars use for the
     * same idea.
     */
    const n = recipe.ingredients.length;
    const slack = 2;
    const short = n <= typical.ingredients - slack;
    const long = n >= typical.ingredients + slack + 1;
    reasons.push({
      good: !long,
      label: short
        ? `${n} ingredients, a short list`
        : long
          ? `${n} ingredients, more than most`
          : `${n} ingredients, about average`,
    });
  }

  if (prefs.popular && recipe.rating !== null) {
    reasons.push({
      good: recipe.rating >= 4,
      label: `${recipe.rating} stars${recipe.rating_count !== null ? ` from ${recipe.rating_count}` : ""}`,
    });
  }

  if (reasons.length === 0) return null;

  return (
    <ul className="mt-3 space-y-2">
      {reasons.map((r) => (
        <Reason key={r.label} good={r.good} label={r.label} />
      ))}
    </ul>
  );
}
