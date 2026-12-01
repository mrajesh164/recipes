import Image from "next/image";
import { refusesOptimiser } from "@/lib/image-hosts";
import type { Interpretation, Texture } from "@recipes/core";
import type { ScoredRecipe } from "@/lib/recipes";
import type { RatioDistribution } from "@/lib/ratios";
import type { PantryFit } from "@recipes/core";
import { WhyThisOne } from "./WhyThisOne";
import { RecipeActions } from "./RecipeActions";
import { dishLabel } from "@/lib/dish-label";

/**
 * The answer: one recipe, and the evidence for it.
 *
 * Deliberately NOT marked "use client", though it renders two components that
 * are. That lets the signed-out example render on the server -- where it is
 * the only thing a new visitor has to look at -- while the signed-in picker
 * still imports it into the browser bundle for instant re-ranking. A component
 * with no hooks and no event handlers of its own can live in both worlds, and
 * this one has neither.
 */
export function Recommendation({
  recipe,
  want,
  distribution,
  fit,
  query,
  interpretation,
  compact = false,
}: {
  recipe: ScoredRecipe;
  /** Null when the query was only about effort, e.g. "quick". */
  want: Texture | null;
  distribution: RatioDistribution;
  /** Pantry coverage, where a pantry is in play. */
  fit?: PantryFit;
  /** Stored with the save: a better reminder than the title alone. */
  query: string;
  /** Drives which evidence is shown. Null in the signed-out example. */
  interpretation: Interpretation | null;
  /** The signed-out example: a preview, not the real thing. */
  /**
   * No caller passes this any more.
   *
   * It existed for the worked example on the signed-out home page, which was
   * removed when the three feature cards took that slot: breadth over depth on
   * a front door. Picker is the only caller left and it renders the full card,
   * so every `compact ?` branch below is currently unreachable. Left in place
   * rather than torn out the night before a demo, and noted here so the next
   * reader does not spend time working out which of two layouts they are
   * looking at.
   */
  compact?: boolean;
}) {
  const mine = recipe.scores.ratios;

  const grams = (n: number) => `${Math.round(n * 100)} g`;
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <article className="mt-8 overflow-hidden rounded-2xl border-2 border-clay-deep bg-paper">
      <div
        className={
          compact
            ? "grid gap-0 md:grid-cols-[14rem_minmax(0,1fr)]"
            : "grid gap-0 md:grid-cols-[minmax(0,1fr)_1.15fr]"
        }
      >
        {recipe.image_url && (
          <div
            className={
              compact
                ? "relative aspect-[4/3] md:aspect-auto"
                : "relative aspect-[4/3] md:aspect-auto md:min-h-[22rem]"
            }
          >
            <Image
              src={recipe.image_url}
              unoptimized={refusesOptimiser(recipe.image_url)}
              alt=""
              fill
              // Must match what it actually renders at, or Next picks a file
              // too small and the browser upscales it. The compact preview is
              // a 14rem column; the full card is ~40% of a 64rem page.
              sizes={compact ? "(max-width: 768px) 100vw, 224px" : "(max-width: 768px) 100vw, 420px"}
              quality={90}
              className="object-cover"
              priority
            />
          </div>
        )}

        {/* A fixed viewport at md+, scrolling inside. Opening Ingredients used
            to add its height to the card -- capping it at 16rem only made the
            growth smaller, not absent. Now the card is always the height of
            its photograph and the content scrolls within. Stacked on mobile,
            where a fixed height would be wrong. */}
        <div
          className={
            compact
              ? "p-5"
              // 27rem, up from 22. At 22 the last control sat hard against
              // the bottom border with nothing under it, so the panel read as
              // cut off rather than as scrollable; 25 was still three pixels
              // short of fitting the closed card, which is the worst of both --
              // a scrollbar earned by three pixels. 27 leaves the closed state
              // finishing inside the box with room under it, and the open
              // ratios still scroll, which is what the fixed height is for.
              : "p-6 md:h-[27rem] md:overflow-y-auto md:p-8"
          }
        >
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay-deep">
            {compact ? "For example" : "Make this one"}
          </p>

          {/* Plain text, not a link. The action row below opens it, and a title
              that was also a link gave two ways to do one thing with two
              different affordances. */}
          <h2 className={compact ? "mt-2 text-lg font-bold leading-tight tracking-tight" : "mt-2 text-2xl font-bold leading-tight tracking-tight"}>
            {recipe.title}
          </h2>

          {recipe.dish_type && (
            <p className="mt-3 inline-block rounded-full bg-cream-deep px-3 py-1 text-xs font-medium text-ink-soft">
              {dishLabel(recipe.dish_type)}
            </p>
          )}

          <p className="mt-4 text-sm text-ink-soft">
            {recipe.source_name}
            {recipe.rating !== null && ` · ${recipe.rating}★`}
            {recipe.rating_count !== null && ` (${recipe.rating_count})`}
            {recipe.yield_count !== null && ` · Makes ${recipe.yield_count}`}
          </p>

          {/* Above the reasons, not below them. The content column scrolls at
              md and up, so anything placed under the plots can sit off the
              bottom of the card, which is the other half of how the action got
              lost. Identify, act, then justify. */}
          {!compact && (
            <div className="mt-5">
              <RecipeActions recipe={recipe} savedFor={query.trim() || undefined} />
            </div>
          )}

          <div className="mt-6">
            {/* The same evidence either way. The preview used to show one plot
                of the three, and it showed the first one -- butter -- rather
                than whichever best explained the pick. On a cookie that won
                "chewy" on melted butter and 79% brown sugar, butter per flour
                was its weakest reason and the only one a visitor could see.
                A demo that argues the case less well than the real thing is
                worse than no demo. */}
            <WhyThisOne
              recipe={recipe}
              distribution={distribution}
              fit={fit}
              interpretation={interpretation}
              want={want}
            />
          </div>

          {recipe.scores.confidence === "low" && (
            <p className="mt-4 text-xs text-ink-faint">
              Much of this ingredient list couldn&apos;t be read, so this is a
              weaker guess.
            </p>
          )}

          {/* The same row treatment as the ratios disclosure above it, and
              sitting right under it.
 
              It had mt-6, from when it was the only disclosure on the card.
              With a second one above it that gap read as a separation between
              two unrelated things, when they are two of the same thing: two
              ways to look further into this recipe. Ruled and stacked, they
              are a list. */}
          {!compact && (
          <details className="mt-1 border-t border-line-soft pt-2">
            {/* py-3 gets this to a 44px tap target. The proposal's own words:
                "That rules out small tap targets" -- and a 20px summary in a
                kitchen is exactly that. */}
            {/* Plain text with its native marker, unlike the ratios pill above
                it. They were briefly matched, on the reasoning that a ruled
                pair should look like a pair -- but the triangle already says
                this opens, and a reader asked for it back. The ratios control
                earns an outline because it is the one that looked like a
                caption; this one never did. */}
            {/* py-3 gets this to a 44px tap target. The proposal's own words:
                "That rules out small tap targets" -- and a 20px summary in a
                kitchen is exactly that. */}
            <summary className="-mx-2 cursor-pointer rounded-xl px-2 py-3 text-sm font-medium text-clay-deep hover:bg-cream-deep">
              Ingredients
            </summary>
            {/* Bounded, with its own scroll. Twenty ingredient rows used to
                grow the card by their full height. Top-aligning the columns
                stopped that but left dead space beside a taller content
                column, so the image stretches as before and the cap is what
                keeps the growth in hand. */}
            <div className="mt-3 max-h-64 overflow-y-auto pr-1">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {recipe.ingredients.map((i) => (
                  <tr key={i.position} className="border-b border-line-soft last:border-0">
                    <td className="py-1.5 pr-3">{i.raw_text}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink-soft">
                      {/* null is not zero. An unconvertible ingredient has no
                          weight; it must not read as weighing nothing.

                          Said in words rather than as a dash. A dash in a
                          column of numbers is a convention you have to already
                          know, and it reads as a subtraction or a minus before
                          it reads as an absence. */}
                      {i.grams === null ? (
                        <span className="whitespace-nowrap text-ink-faint">not given</span>
                      ) : (
                        `${i.grams} g`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </details>
          )}
        </div>
      </div>
    </article>
  );
}
