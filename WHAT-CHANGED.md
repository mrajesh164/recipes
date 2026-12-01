# What changed since v1

The Perfect Batch · Design, Build, Ship · MPCS 51238 · 1 December 2026

Live: recipes-tan-nine.vercel.app · Source: github.com/mrajesh164/recipes

**285 commits since v1.** Design first, features behind it.

---

## The one decision

Ten points came back on v1. Seven were about hierarchy, scatter, or not knowing
where to look. One was a feature request.

So the design pass went first and the features queued behind it. Adding a pantry
filter to a scattered interface gives you a scattered interface with a pantry
filter. Deciding where controls live had to come before adding more of them.

---

## 1. The ten points from v1

| What was said | What changed |
|---|---|
| **"The Perfect Batch" appears twice** | The name is said once, at full size, on the home page. The header wordmark became a "Home" pill, so all destinations look like the same kind of thing. |
| **Width changes after you search; feels unsturdy** | Measured and fixed. The header wrapped to two rows on a phone instead of pushing 44px of horizontal scroll onto every signed-in page. Now zero horizontal overflow on all five pages at 320, 390, 768 and 1440, held through every open panel, disclosure and confirmation. |
| **Saved recipe view; dotted lines confusing** | The dot plots are gone (see 2). Ratios now sit behind one disclosure, labelled the same way on every surface: "Show ingredient ratios". |
| **"Open recipe" and "Save" get lost** | One filled primary per card. "Open the recipe" is the only filled button; Save sits beside it as an outline, and shows saved state with a clay border rather than a second fill. |
| **Normalization pass on icons and interaction elements** | One `Pill` component for all navigation. One label for Save everywhere. Chips, disclosures and confirmations share a shape. Header controls all measure 44px, the standard the proposal set. Every control has a focus ring in the app's own colour, replacing Chrome's blue. |
| **Square with an arrow for "open recipe"** | Added, on the button that leaves the site, with "(opens in a new tab)" for screen readers. |
| **UI feels scattered** | Hierarchy rebuilt around one rule: texture only where there is nothing to read closely. |
| **White background; texture only in places** | The sprinkled band is now one full-bleed strip behind the title. Everything you read closely sits on plain paper. |
| **Confusing where to look** | The task moved off the home page to `/find`, so the front door explains and the tool is a place you go. `/find` is two numbered steps. The recommendation is eyebrow, title, one primary action, then two quiet disclosures. |
| **Search box should recognise anything** | Three tiers, each running only if the one before finds nothing: keyword match, misspelling check, then an embedding model. Unknown words get an honest answer with somewhere to go, not a dead end (see 3). |

## 2. The rest of the design pass

Not asked for, but part of the same problem.

- **The plots became words.** Four attempts: a 313-dot strip, a histogram, a
  position track, then words. The histogram was the instructive failure — the
  highlighted bar was sized by how many recipes shared its bin, so the recipe
  you were looking at rendered as a 4px sliver under towering grey bars. What
  shipped says "Butter, more than most" over a track filled to that position.
  The numbers went because they were arithmetic the reader had to do.
- **Type scale.** Eight steps, and surfaces that used none of the middle were
  fixed: `/recipes` ran on 64px, 14px and 12px only, so a kind header was the
  same size as the 120 tiles under it.
- **Heading levels.** Tile titles now sit under the kind that groups them, and
  the home page no longer jumps h1 to h3.
- **Contrast, computed not eyeballed.** 362 text elements measured against WCAG
  AA from real hex values. Two palette tokens moved as a result: `--clay-deep`
  because five controls paired it with a cream hover at 4.17, and `--ink-faint`
  because section labels cleared AA by 0.01. Every app-authored text colour on
  every page, in every state, now passes.
- **States that did not exist in v1.** There was no error boundary anywhere,
  which mattered because `getRecipes()` throws on a Supabase error and Supabase
  pauses a free project after a week of inactivity. v2 has a designed error page,
  a 404, a root failure page, loading skeletons on every route that waits, and
  empty states that each carry the way out of them. Error and empty states share
  one treatment, because they are the same problem from two sides.
- **Signed-out home.** Shows the same three cards as signed-in, so a visitor can
  see everything the app does before being asked for an account.

## 3. The search box, specifically

Above 0.60 similarity a word is applied and shown: "read stodgy as fudgy".
Between 0.45 and 0.60 it becomes a question with the nearest few as buttons.
Below that: "I'm not sure about hello. Try a different word, or pick one of
these" with six pressable options.

The floor moved from 0.40 to 0.45 after measuring what 0.40 let through:
"hello" was offered "blondie" at 0.417 and "asdfgh" was offered "gooey" at
0.417 — the same number twice, which is this model's floor for no relationship
at all.

The 22 MB model runs **in the browser** and is fetched only when a word is
genuinely unknown. No API key, no spend cap.

Negation is acted on rather than reported: "not cakey" removes the recipes that
lead with cakey.

## 4. The feature list

| Feature | Status | What shipped |
|---|---|---|
| **Pantry / ingredients filter** | Shipped | Ingredients you have are matched against parsed ingredient lines; water and salt assumed. With a query it nudges (+0.15 if you can make it, +0.08 one short); on its own it orders the list. |
| **Time it takes to make** | Shipped, inside the effort answer | `bake_minutes` compared against the median for that dish, so "quick" means quick for a banana bread rather than quick for a cookie. |
| **Feedback after trying a recipe** | Shipped | Liked it, not for me, or haven't tried. The saved list filters by all four states. Nothing in the ranking reads it, and the copy does not pretend otherwise. |
| **Personal info / allergies** | Not built | No account data beyond saves and verdicts. Allergies would need ingredient parsing to be trustworthy enough to exclude on, and at 88% resolution it is not. |
| **Choose from multiple results** | Shipped | "Close behind" shows the runners-up under the pick, each expandable, so the recommendation is a starting point rather than a verdict. |

## 5. Process: issues, CI, pull requests

| | |
|---|---|
| **Continuous integration** | Done. Runs on every push and pull request: secret scan, typecheck, 191 tests. Green on every push. |
| **GitHub issues** | **Not done. Zero issues opened.** |
| **Pull requests** | **Not done. Zero pull requests. 291 of 292 commits went straight to main.** |
| **Subagents reviewing PRs** | Partly, and not as planned. With no pull requests there was nothing to review, so subagents audited the working tree instead — one on the signed-out interface, one measuring every page against the brief's design requirements. The second found 17 issues; 11 were fixed. |

This is the clearest gap between the plan and the work. Slice 0 promised every
slice would arrive as a pull request closing an issue. That did not happen.

## 6. What was taken out

**Review quotes.** v1 showed a real sentence from a recipe's reviews containing
the word you asked for. Measured across twelve ordinary queries it appeared for
four. Evidence that shows up a third of the time is luck, not evidence.

Removing it forced a second removal that mattered more: a hidden `+0.08` ranking
bonus for recipes whose reviews matched the query. Its own comment admitted it
existed to make the quote appear more often. The rule this project set itself is
that every ranking decision can be explained by something visible on screen.

**The worked example on the home page**, replaced by the three cards.

## 7. Known and accepted

- **Ingredient resolution is 88%.** The rest score on fewer signals and say so.
- **169 photographs bypass Vercel's image optimiser**, because those hosts refuse
  its datacentre IPs. Found by testing every image.
- **No pull requests, no issues** (see 5).
- **Live web search is parked.** Every number rests on ingredient lines
  converting to grams over a corpus that was harvested and checked; trusting an
  arbitrary page at request time gives that up.
- **Small chips sit at 29–37px**, under the 44px the proposal set. The header and
  every primary action meet it; these were left at the sizes they were tuned to.
