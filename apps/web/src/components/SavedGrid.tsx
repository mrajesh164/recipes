"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { refusesOptimiser } from "@/lib/image-hosts";
import type { ScoredRecipe } from "@/lib/recipes";
import { RecipeDetail } from "./RecipeDetail";
import { RecipeActions } from "./RecipeActions";
import { BakedIt } from "./BakedIt";
import { useFeedback } from "@/lib/feedback-store";
import { NothingSaved } from "./NothingSaved";
import { dishLabel } from "@/lib/dish-label";

export interface SavedItem {
  /** The row in saved_recipes, not the recipe. */
  id: string;
  /** What was typed when it was saved. A better reminder than the title. */
  savedFor: string | null;
  recipe: ScoredRecipe;
}

/**
 * The saved list, with the same popup the browse page has.
 *
 * These cards used to link straight out to the source site, which made Saved
 * the one page where you could not see the ratios -- exactly the place you
 * would want them, since a save is a decision you are coming back to. Clicking
 * opens the comparison; the link out is inside it.
 */
export function SavedGrid({
  items,
  all,
}: {
  items: SavedItem[];
  /** The corpus, for the plots to compare against. */
  all: ScoredRecipe[];
}) {
  const [open, setOpen] = useState<string | null>(null);

  /**
   * Rows whose delete has landed, hidden before the server catches up.
   *
   * These rows come from a server component, so unsaving one used to leave the
   * card in place with its button flipped to "Save" -- the row was gone from
   * the database and still on the screen, which is the one state a saved list
   * must never be in.
   *
   * Both halves are needed. The local set takes the card away at once, because
   * waiting on a refetch to acknowledge your own click is the lag this app
   * avoids everywhere else. router.refresh() then re-renders the page from the
   * server, which is what makes the count right and brings up the real empty
   * state when the last one goes, rather than an empty list with a heading
   * over it.
   */
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const router = useRouter();
  const drop = (id: string) => {
    setRemoved((cur) => new Set(cur).add(id));
    router.refresh();
  };

  // One query for the whole list, not one per row. See lib/feedback-store.ts.
  const { verdicts, setVerdict, ready: verdictsReady } = useFeedback();

  /**
   * Four states, because the data has three and "everything" is the default.
   *
   * liked, not liked, and no row at all. That third one is not a gap to be
   * folded into the second: "I have not baked this yet" is the most useful
   * question anybody brings to this page, because it is the one that answers
   * what to make next. A liked/not-liked pair would have left it unaskable.
   *
   * This is also the first thing that reads a verdict back. Baked it? has been
   * writing to recipe_feedback with nothing but the chip on its own row to show
   * for it; a filter is what turns that into a reason to answer.
   */
  const [filter, setFilter] = useState<"all" | "liked" | "no" | "untried">("all");

  const here = items.filter((item) => !removed.has(item.id));
  const verdictOf = (item: SavedItem) => verdicts?.[item.recipe.id] ?? null;
  const counts = {
    all: here.length,
    liked: here.filter((i) => verdictOf(i) === true).length,
    no: here.filter((i) => verdictOf(i) === false).length,
    untried: here.filter((i) => verdictOf(i) === null).length,
  };
  const visible = here.filter((item) => {
    if (filter === "all") return true;
    const v = verdictOf(item);
    return filter === "liked" ? v === true : filter === "no" ? v === false : v === null;
  });

  /**
   * Always there, as long as there is a list to filter.
   *
   * This row used to wait for a verdict, on the reasoning that four ways to
   * filter an all-untried list is four ways to ask the same question. That
   * reasoning was about the chips and not about the reader, and it produced
   * chrome that came and went: recording the only verdict made the row appear,
   * and setting it back to "Haven't tried" made the row vanish, which reads as
   * the page breaking rather than as a tidy-up. Twice reported, both times as a
   * bug, which is the right verdict on it.
   *
   * It is also not true that the chips say nothing on an untried list. "All 2,
   * Liked 0, Not for me 0, Not tried 2" is an accurate account of where that
   * list has got to, and it is the same account in the same place whatever the
   * counts are. A control that is sometimes redundant beats one that disappears.
   */
  const showFilters = here.length > 0;
  const FILTERS = [
    { key: "all", label: "All" },
    { key: "liked", label: "Liked" },
    { key: "no", label: "Not for me" },
    { key: "untried", label: "Not tried" },
  ] as const;

  // The last row removed means an empty list, not a filter with no matches.
  // Saying so here rather than leaving it to the refresh is what stops the
  // wrong card appearing in between.
  if (here.length === 0) return <NothingSaved />;

  return (
    <div>
      {/* Rows, not a four-across grid of tiles.
 
          A saved recipe had no visible action on it at all: the whole card was
          one click target that opened the comparison, and you had to already
          know that. But you saved it in order to bake it, so opening it is the
          primary thing and it belongs on the card, in the same place on every
          card. Two across at most, because a tile narrow enough to fit four
          cannot hold a button as well. */}
      {/* items-start, because grid rows stretch by default: expanding one
          card made its neighbour match the new height and sit there as a
          tall empty box. Opening one row should change one row. */}
      {/* Same chips as the browse page's sort, because they do the same kind
          of job and a second treatment would be a second thing to learn. The
          count rides on the label: "Liked 3" answers the question the chip
          asks before you press it, and a chip reading 0 says so rather than
          leading you into an empty list. */}
      {showFilters && (
        <div className="mt-6 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={[
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                filter === f.key
                  ? "border-clay-deep bg-clay-deep text-paper"
                  : "border-line bg-paper text-ink-soft hover:border-pink-deep hover:text-ink",
              ].join(" ")}
            >
              {f.label} {counts[f.key]}
            </button>
          ))}
        </div>
      )}

      {/* A filter that matches nothing says so, with the way back on it. The
          grid would otherwise be an unexplained blank under a pressed chip. */}
      {here.length > 0 && visible.length === 0 && (
        <div className="mt-8 rounded-2xl border-2 border-dashed border-line bg-paper px-6 py-10 text-center">
          <p className="font-semibold">
            {filter === "liked"
              ? "Nothing you have liked yet."
              : filter === "no"
                ? "Nothing you have ruled out."
                : "You have tried all of these."}
          </p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mt-4 rounded-full border-2 border-clay-deep bg-paper px-4 py-2 text-sm
                       font-semibold text-clay-deep transition hover:bg-cream-deep"
          >
            Show all {counts.all}
          </button>
        </div>
      )}

      <ul className="mt-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {visible.map((item) => (
          <li
            key={item.id}
            className="overflow-hidden rounded-2xl border border-line bg-paper"
          >
            <div className="flex gap-4 p-4">
              {item.recipe.image_url && (
                <button
                  type="button"
                  onClick={() => setOpen(open === item.id ? null : item.id)}
                  aria-label={`See the ratios for ${item.recipe.title}`}
                  className="group relative h-24 w-24 flex-none overflow-hidden rounded-xl"
                >
                  <Image
                    src={item.recipe.image_url}
                    unoptimized={refusesOptimiser(item.recipe.image_url)}
                    alt=""
                    fill
                    sizes="96px"
                    className="object-cover transition-transform group-hover:scale-105"
                  />
                </button>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold leading-snug tracking-tight">
                  {item.recipe.title}
                </h2>
                <p className="mt-1 text-xs text-ink-faint">
                  {item.recipe.dish_type ? `${dishLabel(item.recipe.dish_type)} · ` : ""}
                  {item.recipe.source_name}
                  {item.recipe.rating !== null && ` · ${item.recipe.rating}★`}
                </p>
                {item.savedFor && (
                  <p className="mt-2 inline-block rounded-full bg-cream-deep px-2.5 py-0.5 text-xs text-ink-soft">
                    saved for &ldquo;{item.savedFor}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {/* The action row, same component and same order as everywhere
                else, on a ruled footer so it is in one place on every row. */}
            {/* items-start, so "See the ratios" keeps its place.
 
                Opening the remove confirmation makes the left-hand group two
                rows tall, and centred alignment split the difference by
                dropping the ratios link half that distance -- a control moving
                because something unrelated beside it grew. Anchored to the top
                it stays where it was, and the question grows downward into
                space that was empty.

                The grid that did it is gone. Two columns kept the ratios
                button pinned right, which held its position but left it
                stranded at the far edge of the card with a gap where the row
                should have been -- three controls that are one group, laid out
                as two. One flex row, left-aligned, equal heights.

                The cost is honest: on a narrow card, opening the remove
                confirmation still wraps this to the next line, because four
                controls and a question do not fit in 476px however they are
                aligned. On a wide row the confirmation sits inline and nothing
                moves. */}
            <div className="flex flex-wrap items-center gap-3 border-t border-line-soft px-4 py-3">
              <RecipeActions
                recipe={item.recipe}
                savedFor={item.savedFor ?? undefined}
                onRemoved={() => drop(item.id)}
              />
              {/* A wrapper takes the line break, not the button.
 
                  Shrinking the button had a side effect: small enough to fit,
                  it joined Open the recipe and Remove on their row, and three
                  buttons at 49, 49 and 37px is the ragged row the alignment
                  pass was about. basis-full on the button itself then stretched
                  it to 446px of a 478px row -- a full-width pill, which is not
                  what "smaller" meant. The wrapper claims the row; the button
                  keeps the width of its words. */}
              <div className="basis-full">
                <button
                  type="button"
                  onClick={() => setOpen(open === item.id ? null : item.id)}
                  // px-3 py-2 text-xs, which is what this same control wears on
                  // the recommendation and in browse. Sized like a row of one,
                  // and now identical to itself everywhere.
                  className="rounded-full border-2 border-clay-deep bg-paper px-3 py-2
                             text-xs font-semibold text-clay-deep transition hover:bg-cream-deep
                             focus-visible:bg-clay-deep focus-visible:text-paper
                             focus-visible:outline-none"
                >
                  {/* The same words as everywhere else. "See the ratios" was a
                      third name for one idea, after "Show ingredient ratios" on
                      the recommendation and in browse. */}
                  {open === item.id ? "Hide ingredient ratios" : "Show ingredient ratios"}
                </button>
              </div>
            </div>

            {/* Its own row, under the actions rather than among them.
 
                Open and Remove are things you do to a saved recipe; this is an
                answer to a question the app is asking. Putting it in the same
                row would have made it read as a third action, and at 390px the
                five controls would have wrapped into an undifferentiated pile
                of pills. */}
            <div className="border-t border-line-soft px-4 py-3">
              <BakedIt
                verdict={verdicts?.[item.recipe.id] ?? null}
                onSet={(liked) => void setVerdict(item.recipe.id, liked)}
                disabled={!verdictsReady}
              />
            </div>

            {open === item.id && (
              <div className="border-t border-line-soft p-4">
                {/* The row above already carries the thumbnail, the title,
                    the source and both actions. */}
                {/* ratiosOpen, because the button that opened this says
                    "See the ratios". Making them press "Show ingredient
                    ratios" after that is two doors for one intention. */}
                <RecipeDetail
                  recipe={item.recipe}
                  all={all}
                  onClose={() => setOpen(null)}
                  identify={false}
                  ratiosOpen
                />
              </div>
            )}
          </li>
        ))}
      </ul>

    </div>
  );
}
