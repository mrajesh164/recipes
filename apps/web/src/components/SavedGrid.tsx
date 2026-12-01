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

  const visible = items.filter((item) => !removed.has(item.id));
  // One query for the whole list, not one per row. See lib/feedback-store.ts.
  const { verdicts, setVerdict, ready: verdictsReady } = useFeedback();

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
                  {item.recipe.dish_type ? `${item.recipe.dish_type} · ` : ""}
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
              <RecipeActions
                recipe={item.recipe}
                savedFor={item.savedFor ?? undefined}
                onRemoved={() => drop(item.id)}
              />
              <button
                type="button"
                onClick={() => setOpen(open === item.id ? null : item.id)}
                className="rounded-full px-3 py-2 text-xs font-semibold text-clay-deep hover:bg-cream-deep"
              >
                {open === item.id ? "Hide the ratios" : "See the ratios"}
              </button>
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
