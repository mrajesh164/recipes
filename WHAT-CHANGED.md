# What changed since v1, and why

The Perfect Batch · Design, Build, Ship · MPCS 51238 · 1 December 2026

Live: recipes-tan-nine.vercel.app · Source: github.com/mrajesh164/recipes

210 commits since the v1 submission. The order below is the order the work
happened in, and that order was itself the main decision.

---

## The judgement that set the order

Of the ten points the TA made on v1, seven were about hierarchy, scatter and not
knowing where to look. One was about the layout feeling unsturdy. One was a
missing affordance. **Exactly one was a feature request.**

So v2 led with a design pass and queued the features behind it. The reasoning
was not sequencing for its own sake: adding a pantry filter to a scattered
interface gives you a scattered interface with a pantry filter. Every feature
people asked for puts at least one more control on a surface three separate
people had already called hard to read. Deciding where controls live is a
precondition for adding any.

It also happens to be the graded surface.

---

## 1. The corpus went from one dish to five kinds

v1 had 325 chocolate chip cookies. v2 has **1,385 recipes** across cookies,
brownies, muffins, quick breads and scones, classified into eleven dish types:

| | | | | |
|---|---|---|---|---|
| muffin 365 | brownie 251 | chocolate chip 183 | scone 153 | banana bread 110 |
| blondie 85 | oatmeal 77 | peanut butter 55 | sugar 38 | snickerdoodle 10 |

**Why.** One dish proved the idea and then capped it: "which recipe should I
use" is not a question about cookies. The comparison only means anything within
a kind, so every ratio range, every effort median and every "more than most" is
computed per dish rather than across the jar.

**What it cost.** Two silent bugs, both found by checking rather than by
noticing. 87 of 104 blondies were being discarded because the title-matching
rule appended the category noun, so a blondie had to call itself a brownie to
survive. And three separate read paths were truncated at exactly 1,000 rows by
PostgREST's cap, which does not error — the request succeeds, `error` is null,
and the rows past the cap are simply absent. The app reported "scroll all 1000"
while the table held 1,389.

## 2. The plots became readable

This was the hardest item and it took four attempts: a 313-dot strip, then a
histogram, then a position track, then words.

The dots were the problem the TA named. The histogram was worse in a way worth
recording: the highlighted bar was sized by how many recipes shared its bin, so
a recipe at the 91st percentile rendered as a 4px sliver while the grey bars
towered over it. The thing you were meant to look at was the hardest to see.

What shipped says where a recipe sits **in words** — "Butter, more than most" —
over a track filled to that position. The numbers went because they were
arithmetic the reader had to do: "Sugar per 100 g flour 47 g" above a bar
labelled 18 g and 173 g is four figures for one fact.

## 3. The search box stopped being a dead end

v1 reported what it had ignored, which is honest and useless. v2 reads unknown
words in three tiers, each running only when the one before finds nothing:
keyword matching, a misspelling check, then a 22 MB embedding model that runs
**in the browser** and is fetched only when a word is genuinely unknown.

Above 0.60 similarity a word is applied and shown as an inference ("read stodgy
as fudgy"). Between 0.45 and 0.60 it is offered as a question with the nearest
few as buttons. Below that it gets an honest answer with somewhere to go: "I'm
not sure about hello. Try a different word, or pick one of these."

The floor moved from 0.40 to 0.45 after measuring what 0.40 let through:
"hello" was being offered "blondie" at 0.417 and "asdfgh" was offered "gooey" at
0.417 — the same number twice, which is this model's floor for no relationship
at all. The near-misses worth keeping sit above it.

Negation is acted on rather than dropped. "Not cakey" removes the recipes that
lead with cakey instead of being reported as not understood.

## 4. Two features, from what people asked for

**Cooking from what you have.** The most-requested thing, and already first in
the submitted plan's own list. Ingredients you have are matched against parsed
ingredient lines; water and salt are assumed. With a query it nudges (+0.15 if
you can make it, +0.08 one short); on its own it orders the list.

**Did it work.** The first table in this project that records a judgement rather
than a measurement, and the first real write surface after saves. Liked, not for
me, or not tried, with the saved list filterable by all four states. Nothing in
the ranking reads it, and the copy does not pretend otherwise.

## 5. States that did not exist

v1 had no error boundary anywhere. `getRecipes()` throws on a Supabase error,
two routes await it without catching, and the project's own plan records that
Supabase pauses a free project after a week of inactivity. So the most likely
way for this app to break was also the one that produced an unstyled stack
trace, on the two routes that matter most.

v2 adds a designed error page, a 404, loading skeletons for the two routes that
carry the most data, and empty states for the saved list and for a filter that
matches nothing. The error and empty states share one treatment, because they
are the same design problem from two sides.

## 6. Accessibility, computed rather than eyeballed

Every text colour was measured against WCAG AA with the contrast ratio computed
from the real hex values. 362 text elements across four pages, none below AA.

Two palette tokens moved as a result. `--clay-deep` went from `#a35f38` to
`#985631` because five controls pair it with a cream hover where it measured
4.17, under the 4.5 a 14px label needs — the hover was spending contrast rather
than adding it. `--ink-faint` went from `#797066` to `#736a60` because the
section labels cleared AA by 0.01, which is passing with no margin at all.

Every control also gained one focus ring in the app's own colour, replacing
Chrome's blue default — the one colour on the page that is not in the palette.

## 7. What was taken out

**Review quotes.** v1 and most of v2 showed a real sentence from a recipe's
reviews containing the word you asked for. Measured across twelve ordinary
queries it appeared for four. A piece of evidence that shows up a third of the
time is not evidence, it is luck.

Removing it forced a second removal that mattered more: a hidden `+0.08`
ranking bonus for recipes whose reviews corroborated the query. Its own comment
admitted it existed to make the quote appear more often. With no quote it was
moving recipes by an amount nobody could see for a reason nobody could read, and
the rule this project set itself is that every ranking decision can be explained
by something visible on the screen.

---

## Known and accepted

- **Ingredient resolution is 88%.** 88% of recipes have flour, fat and sugar
  resolved, which is what the scoring needs; the rest score on fewer signals and
  say so with a "weaker guess" note.
- **169 photographs bypass Vercel's image optimiser**, because those three hosts
  refuse its datacentre IPs. Found by testing every image, not by noticing.
- **209 of 210 commits went straight to main.** CI runs the secret scan, the
  typecheck and the 191 tests on every push, but the slice-0 promise that every
  slice would arrive as a pull request closing an issue is not true. This is the
  clearest gap between the plan and the work.
- **Live web search is parked**, unchanged from the submitted plan. Every number here
  rests on ingredient lines converting to grams over a corpus that was harvested
  and checked, which the submitted plan measured at 94% on the v1 corpus;
  trusting an arbitrary page at request time gives that up, and a recommendation with unverified measurements behind it is worse
  than a smaller library.
