"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useSupabaseUser } from "@/lib/supabase-user";

/**
 * Save a recipe, or unsave it.
 *
 * Optimistic: the label flips immediately and rolls back if the write fails.
 * Waiting on a round trip to acknowledge a bookmark makes the whole app feel
 * slow, and the cost of being briefly wrong here is nil.
 *
 * `saved_for` records what was typed when it was saved. "quick, no mixer" is a
 * better reminder of why a recipe is on the list than its title, and it is the
 * raw material for recommending from history later.
 */
export function SaveButton({
  recipeId,
  savedFor,
  compact = false,
  onRemoved,
}: {
  recipeId: string;
  savedFor?: string;
  compact?: boolean;
  /**
   * Called once a delete has actually succeeded.
   *
   * The saved list gets its rows from the server, so unsaving one left the
   * card sitting there with its button flipped to "Save": the write had
   * happened and the only thing that knew was the button. The list has to be
   * told, and it has to be told after the round trip rather than on the click,
   * or a failed delete would take the row away anyway.
   */
  onRemoved?: () => void;
}) {
  const { isSignedIn, userId } = useAuth();
  const supabase = useSupabaseUser();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!supabase || !userId) {
      setSaved(null);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("saved_recipes")
        .select("id")
        .eq("recipe_id", recipeId)
        .maybeSingle();
      if (!cancelled) setSaved(Boolean(data));
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, userId, recipeId]);

  /**
   * Only Keep it closes the question. Not a click somewhere else.
   *
   * Dismiss-on-outside-click made sense when the question *was* the button --
   * back then there was no way to say no, so clicking elsewhere had to mean
   * it. With Remove and Keep it both on screen the stray click is no longer
   * the escape hatch, and it actively lies: clicking the blank part of the
   * card, which is not a control and does nothing anywhere else in the app,
   * silently answered a question the reader had not answered. A confirmation
   * that cancels itself when you look away is not a confirmation.
   *
   * Escape stays. It is the keyboard's Keep it, not a stray click, and
   * removing it would leave a keyboard reader tabbing out of a question with
   * no way to decline.
   */
  useEffect(() => {
    if (!confirming) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirming(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirming]);

  if (!isSignedIn) return null;

  /**
   * Removing asks first; saving does not.
   *
   * The two are not symmetrical. Saving is cheap and undone by clicking the
   * same button, so a confirmation there is a tax on the common case.
   * Unsaving throws away the note of what you typed when you saved it, which
   * nothing else records -- and on the Saved page the row leaves the list, so
   * a misclick costs you the thing you were looking at.
   *
   * Two steps on the button rather than a dialog. A dialog for one bookmark is
   * heavier than the decision, and this page already prefers opening things in
   * place to covering them.
   */
  async function onClick() {
    if (saved && !confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    await toggle();
  }

  async function toggle() {
    if (!supabase || !userId) return;
    const next = !saved;
    setSaved(next); // optimistic
    setError(null);

    const { error: err } = next
      ? await supabase
          .from("saved_recipes")
          // user_id is set here rather than defaulted in the database, and the
          // insert policy checks it against the JWT subject -- so a client
          // sending someone else's id is rejected, not trusted.
          .insert({ user_id: userId, recipe_id: recipeId, saved_for: savedFor ?? null })
      : await supabase.from("saved_recipes").delete().eq("recipe_id", recipeId);

    if (err) {
      setSaved(!next); // roll back
      setError(err.message);
      return;
    }
    if (!next) onRemoved?.();
  }

  /**
   * "Remove" on every surface once it is saved, not "Saved" here and "Remove"
   * there.
   *
   * It read "Saved" on the recommendation and in browse, as feedback that the
   * click had worked, and "Remove" on the saved list, where a state label
   * would have been describing the page you were already on. Both were
   * defensible on their own and together they were one control wearing two
   * words, so the same button did the same thing under two names depending on
   * which tab you were looking at.
   *
   * "Remove" wins because it is the one that says what the button does. The
   * feedback is not lost: an outline Save becoming a filled Remove is a
   * visible change of state, and it is the same bargain Follow/Unfollow makes
   * everywhere else.
   */
  const label = saved ? "Remove" : "Save";

  /* Asked in words, with two answers.
 
     The button used to turn into "Remove?" and wait for a second click on
     itself. That is the whole confirmation squeezed into one control: the
     question, the yes and the no are all the same four pixels, so the only way
     to decline is to realise you should click somewhere else. Saying it as a
     sentence with Remove and Keep under it makes both answers reachable and
     makes the question legible as a question. */
  if (confirming) {
    return (
      <span
        /* w-full, so the question and its answers take a row of their own.
 
           Squeezed into the action row they sat to the right of the filled
           Open the recipe, with the question floating above two buttons whose
           left edge lined up with nothing: three different left edges in one
           row. A question and its answers are one unit and now read as one
           line, aligned with the button above them.

           items-center, not items-start: the question and the buttons share a
           centre line rather than hanging off the top of them. */
        /* w-full again: the question takes a row of its own.
 
           Inline it sat beside Open the recipe, which fits on a wide row and
           wraps on a narrow one -- so the same confirmation appeared on one
           line or two depending on the card it was in. A row of its own is the
           same shape everywhere, which is what consistency costs here. */
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-2"
      >
        <span id={`remove-${recipeId}`} className="text-sm font-semibold text-ink">
          Remove this from your saved recipes?
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              void toggle();
            }}
            aria-describedby={`remove-${recipeId}`}
            className={[
              compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
              // pink-deep, not clay-deep. Clay is the primary action's colour
              // and Open the recipe is sitting right above this, so a filled
              // clay Remove made the destructive answer look like the thing
              // the card is for. paper on pink-deep is 4.79, which passes AA,
              // so the one button that throws something away is both the
              // obvious answer and visibly not the primary one.
              "rounded-full border-2 border-pink-deep bg-pink-deep font-semibold",
              "text-paper transition hover:brightness-90",
            ].join(" ")}
          >
            Remove
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={[
              compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
              "rounded-full border-2 border-line bg-paper font-semibold transition",
              "hover:border-clay-deep hover:bg-cream-deep",
            ].join(" ")}
          >
            Keep it
          </button>
        </span>
        {error && (
          <span className="w-full text-xs text-pink-deep">
            Couldn&apos;t save: {error}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved === true}
        disabled={saved === null}
        className={[
          compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
          // transition, not transition-colors: the hover darkens with a filter,
          // which transition-colors does not animate.
          "rounded-full border-2 font-semibold transition disabled:opacity-50",
            // Saved is drawn by its border, not by a fill. A sage fill said
            // "this is saved", which is a state, and it cannot carry the word
            // Remove without painting a destructive action in the affirmative
            // colour at the same weight as Open the recipe beside it. A clay
            // edge marks the saved state without claiming the card's one
            // filled button.
            saved
              ? "border-clay-deep bg-paper text-clay-deep hover:bg-cream-deep"
              // The outline state had a hover on its border only, which is easy
              // to miss on a 2px edge. The fill moves too now.
              : "border-line bg-paper hover:border-clay-deep hover:bg-cream-deep",
        ].join(" ")}
      >
        {/* A shaped wait, like every other wait in the app.
 
            This was a single "…" standing in for the label, which is both the
            one loading state here that is not a skeleton and a width change:
            the button shrank to the ellipsis and then jumped out to "Remove".
            A bar the width of a word holds the space the word will need. */}
        {saved === null ? (
          <>
            <span className="inline-block h-3 w-12 animate-pulse rounded-full bg-cream-deep align-middle" />
            <span className="sr-only">Checking your saves</span>
          </>
        ) : (
          label
        )}
      </button>
      {error && <span className="text-xs text-pink-deep">Couldn&apos;t save: {error}</span>}
    </span>
  );
}
