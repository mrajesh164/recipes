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
| **"The Perfect Batch" appears twice** | The name is said once, at full size, on the home page. The header wordmark became a "Home" pill, so every destination looks like the same kind of thing. |
| **Width changes after you search; feels unsturdy** | Measured and fixed. The header wraps to two rows on a phone instead of pushing 44px of horizontal scroll onto every signed-in page. Zero horizontal overflow on all five pages at 320, 390, 768 and 1440, held through every open panel, disclosure and confirmation. |
| **Saved recipe view; dotted lines confusing** | The dot plots are gone. Ratios sit behind one disclosure, labelled the same way on every surface: "Show ingredient ratios". |
| **"Open recipe" and "Save" get lost** | One filled primary per card. "Open the recipe" is the only filled button; Save sits beside it as an outline and marks saved state with a clay border rather than a second fill. |
| **Normalise icons and interaction elements** | One `Pill` component for all navigation. One label for Save everywhere. Chips, disclosures and confirmations share a shape. Header controls all measure 44px. Every control has a focus ring in the app's own colour, replacing Chrome's blue. |
| **Square with an arrow for "open recipe"** | Added, on the button that leaves the site, with "(opens in a new tab)" for screen readers. |
| **UI feels scattered** | Rebuilt around one rule: texture only where there is nothing to read closely. |
| **White background; texture only in places** | The sprinkled band is one full-bleed strip behind the title. Everything you read closely sits on plain paper. |
| **Confusing where to look** | The task moved off the home page to `/find`, so the front door explains and the tool is a place you go. |
| **Search should recognise anything** | Unknown words get an answer with somewhere to go, not a dead end. |

## 2. Each tab, and what is on it

### Home

The front door, and the only page that says the name.

- **Hero.** The name once, at full size, in script. One sentence under it on
  plain paper, sitting on the one textured band in the app.
- **A dotted rule**, then three cards: **Find a recipe**, **All recipes**,
  **Saved**, each with a one-line blurb and a strip of real recipe photographs.
- The cards show **whether or not you are signed in**, so a visitor can see
  everything the app does before being asked for an account.
- **Header.** Home, Find a recipe, All recipes, Saved, and the account menu.
  Signed out it is just Sign in and Sign up, and the Home pill is dropped on the
  home page itself, where it would only point at the page you are on.

### Find a recipe

The task. Two numbered steps, so it is clear there are two things you can give it
and that either one is enough.

- **Step 1, "Add what you have."** An outline button that reads **Add
  ingredients** when the cupboard is empty and **Show 5** once it is not. Inside:
  a comma-separated box, each ingredient as a chip with an × , and **Clear all**.
  A line under the closed section says the pantry is still ordering results.
- **Step 2, "Describe what you want."** One search box, plus five pressable
  examples — *chewy*, *crispy edges, soft middle*, *extra thick oatmeal*, *peanut
  butter, no mixer*, *best snickerdoodle* — so nobody has to guess what the box
  accepts.
- **One submit at the foot**: **Find a recipe**. One button, not one per section,
  because either field on its own is a valid question.
- **The answer.** A line saying what it read, then the recommendation: a **MAKE
  THIS ONE** eyebrow, the title, the source, rating and yield, then **Open the
  recipe** (the only filled button, with the external-link icon), **Save**, and
  two quiet disclosures — **Show ingredient ratios** and **Ingredients**.
- **Close behind.** The runners-up under the pick, each expandable, so the
  recommendation is a starting point rather than a verdict.

### All recipes

Browsing, which is a scanning task rather than a deciding one, so it is denser.

- **A search box** that filters by name or source, with a live count beside it:
  *1385 recipes*, or *120 of 1385* once you type.
- **Three orders**: **A to Z**, **Best rated**, **By kind**. The order used to be
  alphabetical without saying so, and an unlabelled order reads as no order.
- **Under "By kind"**, each group gets a header with its count, and a row of
  jump-to-kind links, because eleven kinds down a page of 1,385 tiles is a lot of
  scrolling to reach the scones.
- **Two columns even on a phone**, because a photograph of a cookie reads fine
  small.
- **Tapping a tile** opens a panel anchored to that tile's row, holding the
  ratios and a link to the original. It scrolls itself into view, which it did not
  used to do on a phone.
- **Show more** loads the next page rather than rendering 1,385 tiles, and
  **Back to top** returns from the bottom of a long scroll.

### Saved

- **Four filter chips with counts**, always visible: **All 2**, **Liked 0**,
  **Not for me 0**, **Not tried 2**. Default is everything.
- **Each row** has the photograph as a button that opens the ratios, **Open the
  recipe**, **Remove**, and **Show ingredient ratios** — the same label it has
  everywhere else.
- **Remove asks first**, and the confirmation sits under the button rather than
  shoving the row around.
- **A verdict chip and a Change button**: *You liked this*, *Not for you*, or
  *Not tried yet*, and Change offers **Liked it**, **Not for me**, **Haven't
  tried**. The chip is always there, so there is no state where the controls
  vanish.

### Sign in and sign up

Titled in the app's own voice rather than Clerk's 17px heading, with a skeleton
shaped like the card while Clerk's bundle arrives.

## 3. The rest of the design pass

Not asked for, but part of the same problem.

- **The plots became words.** Four attempts: a 313-dot strip, a histogram, a
  position track, then words. The histogram was the instructive failure — the
  highlighted bar was sized by how many recipes shared its bin, so the recipe you
  were looking at rendered as a 4px sliver under towering grey bars. What shipped
  says "Butter, more than most" over a track filled to that position. The numbers
  went because they were arithmetic the reader had to do.
- **Type scale.** Eight steps, and the surfaces using none of the middle were
  fixed: `/recipes` ran on 64px, 14px and 12px only, so a kind header was the
  same size as the 120 tiles under it.
- **Heading levels.** Tile titles now sit under the kind that groups them, and
  the home page no longer jumps h1 to h3.
- **Contrast, computed rather than eyeballed.** 362 text elements measured
  against WCAG AA from real hex values. Two palette tokens moved as a result.
  Every app-authored text colour on every page, in every state, now passes.
- **Tap targets.** Every header control is 44px, the standard the proposal set.

## 4. Error handling

v1 had no error boundary anywhere, which mattered more than it sounds:
`getRecipes()` throws on a Supabase error, two routes await it without catching,
and Supabase pauses a free project after a week of inactivity. So the most likely
way for this app to break produced an unstyled stack trace on the two routes that
matter most.

Every way it can go wrong now has a designed answer:

| When | What you see |
|---|---|
| **A word it does not know** | "I'm not sure about *hello*. Try a different word, or pick one of these" — with six pressable alternatives. Near-misses are applied and shown instead: "read *stodgy* as **fudgy**". |
| **You press Find with both fields empty** | A line saying there is nothing to go on yet, rather than a button that appears not to work. |
| **A filter that matches nothing** | A card naming what you searched for, and a button that clears it. |
| **Nothing saved yet** | A card and a button pointing at Find a recipe. |
| **The database cannot be reached** | A designed page that offers to try again and a way home. It shows a reference code, not the database's own error message. |
| **A page that does not exist** | A 404 in the same voice, with three ways out. |
| **A failure in the layout itself** | A plain fallback page, because an error inside the root layout cannot be caught by the normal boundary. |
| **Anything slow** | A skeleton shaped like the page that is coming, on every route that waits. |

Error and empty states share one treatment — a dashed border on paper, one bold
line, one supporting line, and a control out of it — because they are the same
design problem from two sides. Every one of them carries the way out; none is a
dead end.

## 5. The feature list

| Feature | Status | What shipped |
|---|---|---|
| **Pantry / ingredients filter** | Shipped | Ingredients you have are matched against parsed ingredient lines; water and salt assumed. With a query it nudges (+0.15 if you can make it, +0.08 one short); on its own it orders the list. |
| **Time it takes to make** | Shipped, inside the effort answer | `bake_minutes` compared against the median for that dish, so "quick" means quick for a banana bread rather than quick for a cookie. |
| **Feedback after trying a recipe** | Shipped | Liked it, not for me, or haven't tried. The saved list filters by all four states. Nothing in the ranking reads it, and the copy does not pretend otherwise. |
| **Personal info / allergies** | Not built | No account data beyond saves and verdicts. Allergies would need ingredient parsing trustworthy enough to exclude on, and at 88% resolution it is not. |
| **Choose from multiple results** | Shipped | "Close behind" shows the runners-up under the pick, each expandable. |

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
- **Live web search is parked.** Every number rests on ingredient lines
  converting to grams over a corpus that was harvested and checked; trusting an
  arbitrary page at request time gives that up.
- **Small chips sit at 29–37px**, under the 44px the proposal set. The header and
  every primary action meet it; these were left at the sizes they were tuned to.
