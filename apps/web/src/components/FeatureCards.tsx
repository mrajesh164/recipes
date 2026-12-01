import Image from "next/image";
import { refusesOptimiser } from "@/lib/image-hosts";
import Link from "next/link";
import type { ScoredRecipe } from "@/lib/recipes";
import { BookmarkIcon } from "./icons";

/**
 * Where you can go, as pictures of what is there.
 *
 * Deliberately a list rather than three hand-written blocks: there are more
 * features coming, and a home page that lists its own destinations keeps
 * listing them as the app grows. Adding one here is adding one entry.
 *
 * Shown to everybody, signed in or not, and that is a decision with an argument
 * against it worth recording. All three destinations need an account, so a
 * stranger who believes these cards meets a sign-in wall three times from three
 * different doors, and two of the three describe a library they do not have
 * yet. It was briefly gated to signed-in readers for exactly that reason.
 *
 * It is ungated because the front door has a job the objection ignores: this is
 * the only place anybody can see the scope of what the app does, and three
 * cards saying find, browse and keep describe that scope at a glance. The
 * alternative on offer was one worked example, which proves one of the three
 * works and says nothing about the other two. On a front door, breadth beats
 * depth.
 *
 * So these blurbs are read by strangers. Write them for somebody who has never
 * seen the app, not for somebody checking where they left off.
 */
interface Feature {
  href: string;
  title: string;
  blurb: string;
  /** How many corpus photographs to show across the top. 0 for the glyph. */
  photos: number;
}

export function FeatureCards({ recipes }: { recipes: ScoredRecipe[] }) {
  // Deterministic, so the cards do not reshuffle between renders.
  const photos = recipes
    .filter((r) => r.image_url !== null)
    .sort((a, b) => a.id.localeCompare(b.id));

  const features: Feature[] = [
    {
      href: "/find",
      title: "Find a recipe",
      blurb: "Describe what you want (chewy, crispy, quick) and get a recipe.",
      photos: 3,
    },
    {
      href: "/recipes",
      title: "All recipes",
      blurb: "Browse all recipes.",
      photos: 3,
    },
    {
      href: "/saved",
      title: "Saved",
      blurb: "Recipes you kept.",
      photos: 3,
    },
  ];

  return (
    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f, n) => (
        <li key={f.href}>
          <Link
            href={f.href}
            className="group flex h-full flex-col overflow-hidden rounded-2xl border-2
                       border-line bg-paper transition-colors hover:border-clay-deep"
          >
            {f.photos > 0 ? (
              <div className="grid" style={{ gridTemplateColumns: `repeat(${f.photos}, 1fr)` }}>
                {/* A different slice per card, so the three do not show the
                    same cookies as each other. */}
                {photos.slice(n * f.photos, n * f.photos + f.photos).map((r) => (
                  <div key={r.id} className="relative aspect-square">
                    <Image
                      src={r.image_url!}
                      unoptimized={refusesOptimiser(r.image_url!)}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 33vw, 120px"
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid aspect-[3/1] place-items-center bg-cream-deep">
                <BookmarkIcon className="h-9 w-9 text-clay-deep" />
              </div>
            )}

            <div className="flex flex-1 flex-col p-5">
              {/* h2, directly under the page's h1.
 
                  These were h3 with no h2 anywhere on the page, so the only
                  heading structure on the front door skipped a level: h1 at
                  92px straight to three h3s. There is no section head between
                  them to be the h2 -- the cards are the sections. */}
              <h2 className="text-lg font-bold tracking-tight group-hover:text-clay-deep">
                {f.title}
              </h2>
              <p className="mt-2 text-sm text-ink-soft">{f.blurb}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
