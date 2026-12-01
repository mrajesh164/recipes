import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import { getRecipes } from "@/lib/recipes";
import { FeatureCards } from "@/components/FeatureCards";

/**
 * The front door, and the only page that says the name.
 *
 * The search used to live here, which meant this page had to be both the
 * explanation and the tool, and the name appeared twice because the header
 * wordmark said it as well. The tool moved to /find and the wordmark became a
 * "Home" link, so the name is said once, here, at full size.
 *
 * This page stays public. proxy.ts protects everything except "/" and the
 * sign-in routes, so a visitor can read what the app does and see a real
 * recommendation before being asked for an account, and the task itself is
 * still behind the gate.
 */
export default async function Page() {
  const recipes = await getRecipes();

  return (
    <>

      {/* The textured band is its own full-bleed element, outside <main>.
 
          It used to be a child of <main> with -mx-6 to break out sideways,
          which could not work: <main> is a centred max-w-5xl box with px-6 and
          pt-12, so the band inherited a 48px cream strip above it and, on any
          viewport wider than the measure, cream down both sides. That is a
          bare border around the title on all four sides, and no change to the
          tile can reach it -- the gap is outside the element the tile paints.
          Here the band spans the viewport and sits flush under the scallop,
          and the measure is restored by an inner centred box, so the padding
          that keeps the title off the edges is inside the texture rather than
          carved out of it. */}
      <div className="sprinkled-field">
        <div className="mx-auto w-full max-w-5xl px-6 pb-12 pt-10">
          <h1 className="font-script text-hero font-bold text-clay-deep">
            The Perfect Batch
          </h1>

          {/* The paragraph gets its own quiet surface, the title does not.
 
              That is the surface rule the rest of the app follows: texture
              only where there is nothing to read closely. "The Perfect Batch"
              is display-size script and reads cleanly straight over the
              scatter; this sentence is body-size, and sprinkles were crossing
              the letterforms. Same paper and border-2 as the cards below, so
              it reads as part of the system rather than a patch. */}
          {/* text-ink, not text-ink-soft.
 
              ink-soft measures 7.21 here, which passes AA and AAA, and it still
              read as faint -- twice. The number was answering the wrong
              question: this is the one sentence that says what the app is for,
              the first thing anybody reads, and it was set in the colour the
              app uses for supporting detail. It is the lead, so it takes the
              primary text colour. 16.85 on paper. */}
          <p className="mt-6 inline-block max-w-3xl rounded-2xl border-2 border-line bg-paper px-6 py-5 text-lg text-ink">
            Find a recipe you&rsquo;ll love! Say how you want it to turn out,
            see why it fits, and save the ones worth baking again.
          </p>
        </div>
      </div>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24">
        <div className="dotted-rule" aria-hidden />

        {/* The three cards, for everybody.
 
            They were briefly signed-in only, on the argument that all three
            destinations need an account so a signed-out visitor who believes
            them meets a sign-in wall three times from three doors. The reader
            overruled it, and the reason is better: this page is the only place
            anyone can see the scope of what the app does, and three cards saying
            find, browse and keep describe that scope in a glance. One worked
            example shows one of the three working. Breadth beats depth on a
            front door.

            So the gate comes off and the example goes. The card it rendered was
            good proof, and proof of one feature is not what somebody deciding
            whether to sign up is asking for.

            Still inside a Suspense boundary even without a <Show>: FeatureCards
            reads the corpus, and with Cache Components the page is partially
            prerendered, so the boundary is what lets the static shell ship
            before the data resolves. */}
        <Suspense fallback={<CardsSkeleton />}>
          <FeatureCards recipes={recipes} />
        </Suspense>
      </main>
    </>
  );
}

function CardsSkeleton() {
  return (
    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {[0, 1, 2].map((n) => (
        <li
          key={n}
          className="animate-pulse overflow-hidden rounded-2xl border-2 border-line bg-paper"
        >
          <div className="aspect-[3/1] w-full bg-cream-deep" />
          <div className="p-5">
            <div className="h-4 w-32 rounded-full bg-cream-deep" />
            <div className="mt-3 h-3 w-full rounded-full bg-cream-deep" />
          </div>
        </li>
      ))}
    </ul>
  );
}
