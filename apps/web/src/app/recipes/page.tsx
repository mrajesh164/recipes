import { getRecipes } from "@/lib/recipes";
import { RecipeGrid } from "@/components/RecipeGrid";

export const metadata = { title: "All recipes · The Perfect Batch" };

export default async function Page() {
  const recipes = await getRecipes();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-6">
      <h1 className="font-script text-display font-bold text-clay-deep">
        All recipes
      </h1>
      {/* "open one to see how it compares" was describing the recommendation's
          job from the browse page, where there is nothing to compare against
          yet and no pick to justify. What a tile actually opens is the ratios
          and a way through to the source, so the line names both and stops.
          "Ingredient details" names the ratio bars, which is what the panel
          holds: how much butter, brown sugar and sugar this recipe uses
          against the others. Not an ingredient list, which it does not have;
          the wording is the reader's, chosen over mine after I raised that. */}
      {/* text-base, not text-sm. At 14px this sat at exactly the size of the
          tile titles and the nav pills, so the one sentence explaining the
          page read as another label among 120 of them. */}
      <p className="mt-3 max-w-prose text-base text-ink-soft">
        Click a recipe for its ingredient details and a link to the original.
      </p>

      <div className="mt-8">
        <RecipeGrid recipes={recipes} />
      </div>
    </main>
  );
}
