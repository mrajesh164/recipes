"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useSupabaseUser } from "@/lib/supabase-user";

/**
 * What the reader thought of the recipes they baked.
 *
 * Every verdict in one query rather than one query per card. SaveButton asks
 * about a single recipe because it only ever renders beside one; the saved
 * list renders twenty rows at once, and a request each would be twenty
 * requests to learn twenty booleans.
 *
 * `null` for a recipe means no opinion, which is a different thing from a
 * thumbs down and is stored differently: no row at all. Collapsing the two
 * would make "you have not said" and "you did not like it" the same state, and
 * the whole point of asking is to tell them apart.
 */
export function useFeedback() {
  const { userId } = useAuth();
  const supabase = useSupabaseUser();
  const [verdicts, setVerdicts] = useState<Record<string, boolean> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!supabase || !userId) {
      setVerdicts(null);
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from("recipe_feedback")
        .select("recipe_id, liked");
      if (cancelled) return;
      if (error) {
        setError(error.message);
        setVerdicts({});
        return;
      }
      const map: Record<string, boolean> = {};
      for (const row of data ?? []) map[row.recipe_id as string] = row.liked as boolean;
      setVerdicts(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, userId]);

  /**
   * Record a verdict, change it, or take it back.
   *
   * Upsert rather than insert, because the second answer about the same recipe
   * is a change of mind and not a new fact. Passing null deletes the row: a
   * reader who clicked the wrong one needs a way back to having said nothing,
   * and leaving them stuck with an opinion they did not mean is worse than the
   * extra branch here.
   *
   * Optimistic, like the rest of the writes in this app, and rolled back on
   * failure rather than left looking saved.
   */
  const setVerdict = useCallback(
    async (recipeId: string, liked: boolean | null) => {
      if (!supabase || !userId) return;
      const before = verdicts ?? {};
      const next = { ...before };
      if (liked === null) delete next[recipeId];
      else next[recipeId] = liked;
      setVerdicts(next);
      setError(null);

      const { error } =
        liked === null
          ? await supabase.from("recipe_feedback").delete().eq("recipe_id", recipeId)
          : await supabase.from("recipe_feedback").upsert(
              {
                // user_id is sent rather than defaulted, and the insert policy
                // checks it against the JWT subject, so a client naming
                // somebody else is rejected rather than trusted.
                user_id: userId,
                recipe_id: recipeId,
                liked,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id,recipe_id" },
            );

      if (error) {
        setError(error.message);
        setVerdicts(before);
      }
    },
    [supabase, userId, verdicts],
  );

  return { verdicts, setVerdict, error, ready: verdicts !== null };
}
