/**
 * What someone typed, turned into something rankable.
 *
 * The danger with a free-text box over a fixed set of presets is silent
 * coercion: a person types "gooey", the app quietly decides that means chewy,
 * and they never find out their word wasn't understood. So this returns what
 * it recognised and what it didn't, and the interface shows both. A search box
 * that admits "I don't know what 'nutty' means here" is more trustworthy than
 * one that pretends everything landed.
 *
 * Deliberately keyword-based rather than a model. The project defers AI, a
 * model call would need a spending cap before the link is shared, and -- more
 * to the point -- this has to work instantly and offline in a kitchen. The
 * cost is that the vocabulary is finite, which is exactly why unrecognised
 * words are reported rather than swallowed.
 *
 * Three kinds of word are read, and they do different jobs:
 *
 *   texture  ("chewy")   ranks the corpus along a continuum
 *   effort   ("quick")   nudges the ranking
 *   dish     ("oat")     narrows which recipes are candidates at all
 *
 * The dish is a filter and the other two are not, because a dish is a category
 * rather than a dial. "chewy, oat" returning a chewy peanut butter cookie is
 * not a near miss -- it is the wrong cookie. Asking for chewy and getting the
 * second-chewiest is a near miss.
 */

import type { Texture } from "./texture.ts";

/**
 * The dishes in the corpus, spelled exactly as `recipes.dish_type` holds them
 * so a match can be compared against a row without a lookup table.
 */
export type DishName =
  | "chocolate chip"
  | "oatmeal"
  | "peanut butter"
  | "sugar"
  | "snickerdoodle"
  | "brownie"
  | "blondie"
  | "muffin"
  | "banana bread"
  | "scone";

export interface Preferences {
  /** No chilling, short bake. */
  quick: boolean;
  /** Melted butter needs no mixer; fewer ingredients is less work. */
  easy: boolean;
  /** Lean on the crowd. */
  popular: boolean;
}

import { DISH_EFFORT, OVERALL_EFFORT, TASTE_WINDOW, type Effort } from "./windows.ts";
import { INGREDIENT_WORDS, recipesUsing } from "./ingredients.ts";

export interface Interpretation {
  /** Weight per texture, 0-1. All zero when no texture word was found. */
  textures: Record<Texture, number>;
  /** Weight per taste the corpus can answer. See Taste. */
  tastes: Record<Taste, number>;
  /** Tastes ruled out: "less sweet". */
  refusedTastes: Taste[];
  prefs: Preferences;
  /** Dishes named. Empty means "any dish", not "no dishes". */
  dishes: DishName[];
  /** Dishes ruled out. "no peanuts" belongs here, not in `dishes`. */
  excludedDishes: DishName[];
  /**
   * Ingredients named, and ingredients ruled out.
   *
   * Not from a list written by hand. A word the interpreter does not otherwise
   * recognise is looked up in what the corpus's ingredient lines actually say,
   * so "no coconut" works because 99 recipes mention coconut -- and "no
   * quinoa" does not, because none do, which is a different answer from not
   * understanding the word.
   */
  wantedIngredients: string[];
  excludedIngredients: string[];
  /** Ingredient words read as something the corpus uses, shown back. */
  readIngredientsAs: { typed: string; meant: string }[];
  /** Phrases recognised, in the user's own words, to show back to them. */
  understood: string[];
  /** Words that meant nothing here. Shown so the gap is visible. */
  unrecognised: string[];
  /**
   * Textures ruled out. "not cakey" removes the cookies that are mainly
   * cakey rather than trying to rank away from cakey, which cannot be done:
   * the opposite of cakey is two different textures and inverting the score
   * would pick a denser cookie and a crispier one with equal confidence.
   */
  excluded: Texture[];
  /** The words that produced those exclusions, in the user's own words. */
  refused: string[];
  /**
   * Near-misses: a word that was not understood, paired with the vocabulary
   * word it is probably a misspelling of. The interface offers these rather
   * than applying them, because guessing silently is the thing this module
   * exists not to do.
   */
  suggestions: { typed: string; meant: string }[];
  /** Nothing at all was understood. */
  empty: boolean;
}

/* ----------------------------------------------------------- vocabulary -- */

const TEXTURE_WORDS: ReadonlyArray<readonly [string, Partial<Record<Texture, number>>]> = [
  // Phrases. These are matched before their parts, so "thick and chewy" never
  // also fires "thick" on its own.
  ["soft baked", { chewy: 0.7, cakey: 0.3 }],
  ["thick and chewy", { chewy: 0.8, cakey: 0.2 }],
  ["soft and chewy", { chewy: 0.9 }],
  ["crispy edges", { crispy: 0.6, chewy: 0.4 }],
  ["crunchy edges", { crispy: 0.6, chewy: 0.4 }],
  ["crispy outside", { crispy: 0.6, chewy: 0.4 }],
  ["soft middle", { chewy: 0.7, cakey: 0.3 }],
  ["soft centre", { chewy: 0.7, cakey: 0.3 }],
  ["soft center", { chewy: 0.7, cakey: 0.3 }],
  ["gooey middle", { chewy: 0.9 }],
  // Named because it is the single strongest chew lever in the scoring, and
  // bakers ask for it by name. It also has to be consumed before the dish
  // vocabulary sees a bare "sugar".
  ["brown sugar", { chewy: 0.8 }],
  ["melted butter", { chewy: 0.75 }],
  ["bakery style", { chewy: 0.8, cakey: 0.2 }],
  ["levain style", { chewy: 0.85 }],

  // Chewy family.
  ["chewy", { chewy: 1 }],
  ["chew", { chewy: 1 }],
  ["fudgy", { chewy: 0.9 }],
  ["gooey", { chewy: 0.9 }],
  ["doughy", { chewy: 0.85 }],
  ["underbaked", { chewy: 0.85 }],
  ["dense", { chewy: 0.8 }],
  ["bendy", { chewy: 0.8 }],
  ["stretchy", { chewy: 0.8 }],
  ["molten", { chewy: 0.8 }],
  ["moist", { chewy: 0.6 }],
  ["rich", { chewy: 0.6 }],

  // Cakey family.
  ["cakey", { cakey: 1 }],
  ["cake like", { cakey: 1 }],
  ["fluffy", { cakey: 0.9 }],
  ["airy", { cakey: 0.9 }],
  ["pillowy", { cakey: 0.9 }],
  ["puffy", { cakey: 0.8 }],
  ["domed", { cakey: 0.8 }],
  ["muffin top", { cakey: 0.8 }],
  ["tall", { cakey: 0.7 }],
  ["thick", { cakey: 0.6, chewy: 0.4 }],
  ["light", { cakey: 0.7 }],
  ["tender", { cakey: 0.6 }],
  ["crumbly", { cakey: 0.7 }],

  // Crispy family.
  ["crispy", { crispy: 1 }],
  ["crisp", { crispy: 1 }],
  ["crunchy", { crispy: 1 }],
  ["crunch", { crispy: 1 }],
  ["snappy", { crispy: 0.9 }],
  ["crackly", { crispy: 0.7 }],
  ["crinkly", { crispy: 0.7 }],
  ["crinkle top", { crispy: 0.7 }],
  ["snap", { crispy: 0.9 }],
  ["brittle", { crispy: 0.8 }],
  ["thin", { crispy: 0.8 }],
  ["lacy", { crispy: 0.85 }],
  ["wafer", { crispy: 0.85 }],
  ["flat", { crispy: 0.7 }],
  ["spread", { crispy: 0.6 }],
  ["toasty", { crispy: 0.6 }],

  // "soft" last in its family: it is the most ambiguous word a baker uses,
  // meaning chewy to some and cakey to others. Split rather than guess.
  ["soft", { chewy: 0.5, cakey: 0.5 }],
];

const PREF_WORDS: ReadonlyArray<readonly [string, keyof Preferences]> = [
  ["no chill", "quick"],
  ["no chilling", "quick"],
  ["without chilling", "quick"],
  ["dont want to chill", "quick"],
  ["in a hurry", "quick"],
  ["last minute", "quick"],
  ["short notice", "quick"],
  ["no time", "quick"],
  ["right now", "quick"],
  ["same day", "quick"],
  ["quick", "quick"],
  ["quickly", "quick"],
  ["fast", "quick"],
  ["speedy", "quick"],
  ["tonight", "quick"],
  ["asap", "quick"],
  ["rushed", "quick"],

  ["no mixer", "easy"],
  ["without a mixer", "easy"],
  ["no stand mixer", "easy"],
  ["no electric mixer", "easy"],
  ["hand mixed", "easy"],
  ["by hand", "easy"],
  ["one bowl", "easy"],
  ["single bowl", "easy"],
  ["few ingredients", "easy"],
  ["fewest ingredients", "easy"],
  ["minimal effort", "easy"],
  ["low effort", "easy"],
  ["no fuss", "easy"],
  ["fuss free", "easy"],
  ["easy", "easy"],
  ["easiest", "easy"],
  ["simple", "easy"],
  ["simplest", "easy"],
  ["beginner", "easy"],
  ["basic", "easy"],
  ["foolproof", "easy"],
  ["lazy", "easy"],

  ["highly rated", "popular"],
  ["high rated", "popular"],
  ["top rated", "popular"],
  ["best rated", "popular"],
  ["well reviewed", "popular"],
  ["most reviewed", "popular"],
  ["crowd pleaser", "popular"],
  ["tried and true", "popular"],
  ["tried and tested", "popular"],
  ["most loved", "popular"],
  ["popular", "popular"],
  ["best", "popular"],
  ["favourite", "popular"],
  ["favorite", "popular"],
  ["famous", "popular"],
  ["classic", "popular"],
  ["reliable", "popular"],
  ["proven", "popular"],
];

/**
 * Dish words, mapped to the `dish_type` they narrow to.
 *
 * "chocolate" and "chip" used to sit in the stop-list, which meant a person
 * typing "chewy chocolate chip" had two thirds of their query silently thrown
 * away and was told nothing -- the worst case for a box whose entire promise
 * is that it says what it understood.
 */
const DISH_WORDS: ReadonlyArray<readonly [string, DishName]> = [
  ["chocolate chip", "chocolate chip"],
  ["choc chip", "chocolate chip"],
  ["chocolatechip", "chocolate chip"],
  ["chocolate", "chocolate chip"],
  ["choc", "chocolate chip"],
  ["chocolatey", "chocolate chip"],

  ["oatmeal raisin", "oatmeal"],
  ["oatmeal", "oatmeal"],
  ["oaty", "oatmeal"],
  ["oat", "oatmeal"],
  ["porridge", "oatmeal"],
  ["flapjack", "oatmeal"],

  ["peanut butter", "peanut butter"],
  ["peanutbutter", "peanut butter"],
  ["peanut", "peanut butter"],
  ["pb", "peanut butter"],

  // Before the bare "sugar" below, or a snickerdoodle query lands on sugar
  // cookies -- which is a different cookie with no cinnamon in it.
  ["cinnamon sugar", "snickerdoodle"],
  ["snickerdoodle", "snickerdoodle"],
  ["snicker doodle", "snickerdoodle"],
  ["cinnamon", "snickerdoodle"],

  ["sugar cookie", "sugar"],
  ["plain", "sugar"],
  ["vanilla", "sugar"],
  ["sugar", "sugar"],

  // Beyond cookies. "brownie" has to come before the bare "chocolate" above
  // would ever be reached for it, which it does: the list is matched in order
  // and a brownie page says brownie.
  ["brownies", "brownie"],
  ["brownie", "brownie"],
  ["fudgy brownie", "brownie"],
  ["blondies", "blondie"],
  ["blondie", "blondie"],
  ["muffins", "muffin"],
  ["muffin", "muffin"],
  ["banana bread", "banana bread"],
  ["bananabread", "banana bread"],
  ["quick bread", "banana bread"],
  ["loaf", "banana bread"],
  ["scones", "scone"],
  ["scone", "scone"],
];

/**
 * Words that carry no information *here* and should not be reported as
 * unknown.
 *
 * The second group is positions. "chewy middle", "crispy bottom", "soft all
 * the way through" -- the position is real to the baker, but this app scores a
 * cookie as a whole and has no notion of where in it a texture sits. Reporting
 * "I don't know what middle means" would be true and useless; reading "chewy
 * middle" as chewy is the honest answer, and the reading line still shows
 * chewy as what drove the pick.
 */
const STOP = new Set([
  "a", "an", "the", "and", "or", "but", "with", "without", "some",
  "i", "want", "would", "like", "need", "me", "my", "for",
  "that", "is", "are", "be", "to", "of", "in", "on", "it", "them", "please",
  "cookie", "cookies", "recipe", "recipes", "make", "making", "bake", "baking",
  "not", "too", "less", "kind", "sort", "something", "anything",
  "give", "show", "find", "looking", "got", "any", "one", "ones", "good",
  "nice", "type", "sorts", "kinds", "bit", "little", "lot", "lots",

  // Positions.
  "middle", "middles", "centre", "center", "centres", "centers",
  "edge", "edges", "outside", "inside", "out", "bottom", "bottoms",
  "top", "tops", "rim", "rims", "exterior", "interior", "throughout",
  "through", "way", "all", "around", "corner", "corners", "side", "sides",
  // Filler people write around a request: "banana, nothing else", "something
  // chewy please". Saying "I don't know what nothing is" to those is correct
  // and useless.
  "nothing", "else", "something", "anything", "please", "want", "make",
  "would", "really", "just", "maybe", "kind", "sort", "thing", "things",
]);

/**
 * Words that turn a texture up rather than naming one.
 *
 * "extra crispy" is not a different texture from crispy, it is more of it. The
 * intensifier is removed and the word it modifies is boosted, which means this
 * works with every texture word in the vocabulary -- present and future --
 * rather than needing "extra crispy", "super crispy" and "really crispy" as
 * three more entries.
 */
/**
 * Words that change the strength of whatever follows them.
 *
 * A scale rather than a flag, and signed. Above 1 strengthens, below 1 weakens,
 * and a negative number means rank *away* -- "less chewy" is asking for less
 * than the default, which is the same request as "not too chewy" rather than a
 * weaker version of "chewy".
 *
 * This is the part of the vocabulary that is right to write down. Ingredients
 * are an open class -- the corpus keeps finding new ones, so it measures them
 * itself -- but English has about two dozen of these and is not making more.
 * Listing them is how composition works: two dozen modifiers against every
 * texture word covers every combination, where listing "less chewy" as a
 * phrase would cover one.
 */
const MODIFIERS = new Map<string, number>([
  // Stronger.
  ...(["extra", "super", "ultra", "very", "really", "so", "mega", "max",
    "maximum", "seriously", "insanely", "crazy", "deeply", "properly",
    "well", "more", "most", "hella", "wicked", "truly", "genuinely",
    "incredibly", "ridiculously", "absurdly", "proper"] as const)
    .map((w) => [w, 1.3] as const),
  // Weaker, but still wanted: "a bit chewy" is a request for some chew.
  ...(["slightly", "mildly", "lightly", "faintly", "somewhat", "vaguely",
    "gently", "subtly"] as const).map((w) => [w, 0.45] as const),
  ...(["barely", "hardly", "scarcely"] as const).map((w) => [w, 0.3] as const),
  // The noun forms people reach for: "a bit chewy", "a touch crisp", "a hint
  // of chew". The article in front is skipped as filler.
  ...(["bit", "touch", "hint", "smidge", "shade", "tad"] as const)
    .map((w) => [w, 0.45] as const),
  // Away. A comparative reduction is a request for less than the default, not
  // for a milder version of it.
  ...(["less", "fewer", "lighter", "reduce", "reduced"] as const)
    .map((w) => [w, -1] as const),
]);

/** Kept as a set because the unread filter only asks whether a word is one. */
const INTENSIFIERS = new Set(MODIFIERS.keys());

/**
 * Negation, handled as an exclusion over the candidates.
 *
 * "not cakey" first read as *cakey*, because "not" sat in the stop-list and
 * was thrown away, which is the one failure mode this module exists to avoid.
 * Then it was refused: understood, dropped, and reported as dropped. Honest,
 * and a dead end for a reasonable request.
 *
 * It now removes candidates. Not a direction in the ranking, because there is
 * no such direction: the opposite of cakey is two different textures, and
 * inverting the score would pick a denser cookie and a crispier one with equal
 * confidence. A recipe is dropped when the negated texture is the one it
 * scores highest on, which needs no threshold and can be said in a sentence.
 * On this corpus "not cakey" removes 202 of 325, which is a lot, and is what
 * the phrase means.
 */
/**
 * Words that cancel what follows them.
 *
 * "without" and "minus" were missing, which meant "without peanut butter"
 * selected peanut butter -- the negator was not recognised, so only the dish
 * word was, and the reader got the opposite of what they asked for. These are
 * the words people actually use to rule something out.
 */
const NEGATORS = [
  "not", "no", "non", "isnt", "aint", "never", "anti",
  "without", "minus", "sans", "skip", "avoid", "hold",
];

/* ------------------------------------------------------------ near misses -- */

/**
 * Edit distance, capped. Anything further apart than `max` is not a typo and
 * the exact number stops mattering, so the rows bail early.
 */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length]!;
}

/**
 * Every single word the vocabulary knows, for matching misspellings against.
 *
 * Single words only. A typo in a phrase is still a typo in one of its words,
 * and comparing "chewey" against "thick and chewy" as a whole string finds
 * nothing useful.
 */
const SINGLE_WORDS: readonly string[] = [
  ...new Set(
    [
      ...TEXTURE_WORDS.map(([p]) => p),
      ...PREF_WORDS.map(([p]) => p),
      ...DISH_WORDS.map(([p]) => p),
    ].filter((p) => !/[\s-]/.test(p)),
  ),
];

/**
 * The vocabulary word an unrecognised word is probably a misspelling of.
 *
 * Tight on purpose. One edit for a short word, two for a long one, and nothing
 * for a word of three characters or fewer, where one edit reaches half the
 * dictionary. "chewey" finds chewy; "nutty" finds nothing, which is correct,
 * because nutty is a real word this app genuinely does not model.
 */
export function nearestWord(word: string): string | null {
  if (word.length < 4) return null;
  const max = word.length <= 5 ? 1 : 2;
  let best: string | null = null;
  let bestDistance = max + 1;
  for (const candidate of SINGLE_WORDS) {
    if (candidate === word) return null;
    const d = editDistance(word, candidate, max);
    if (d < bestDistance) {
      bestDistance = d;
      best = candidate;
    }
  }
  return bestDistance <= max ? best : null;
}

/* -------------------------------------------------------------- matching -- */

const ESCAPE = /[.*+?^${}()|[\]\\]/g;

/**
 * The forms of a word a person might actually type.
 *
 * Only the last word of a phrase is inflected, which is how English works:
 * "crispy edges" pluralises to "crispy edges", never "crispies edges". Covers
 * plurals (oat/oats), comparatives (thick/thicker/thickest, chewy/chewier) and
 * the consonant doubling in thin/thinner, since a vocabulary that knows
 * "chewy" but not "chewier" fails on a phrase most bakers would type.
 */
function inflections(word: string): string[] {
  const w = word.replace(ESCAPE, "\\$&");
  const forms = new Set([w]);
  if (/y$/.test(word)) {
    const stem = w.slice(0, -1);
    forms.add(`${stem}ier`).add(`${stem}iest`).add(`${stem}ies`);
  } else {
    forms.add(`${w}s`).add(`${w}es`).add(`${w}er`).add(`${w}est`);
    // thin -> thinner, flat -> flatter: consonant-vowel-consonant doubles.
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(word)) {
      const last = word.at(-1)!;
      forms.add(`${w}${last}er`).add(`${w}${last}est`);
    }
  }
  // Longest first, so the regex prefers "thickest" over "thick".
  return [...forms].sort((a, b) => b.length - a.length);
}

/**
 * A phrase, tolerant of how it is written.
 *
 * Words may be separated by spaces or hyphens, so "soft baked", "soft-baked"
 * and "no-mixer" need no separate entries. Anchored on the spaces that pad the
 * working string rather than \b, so "oat" cannot match inside "oatmeal" when
 * "oatmeal" is the longer entry that should have won.
 */
function phraseBody(phrase: string): string {
  const words = phrase.split(/[\s-]+/);
  return words
    .slice(0, -1)
    .map((w) => w.replace(ESCAPE, "\\$&"))
    .concat(`(?:${inflections(words.at(-1)!).join("|")})`)
    .join("[\\s-]+");
}

function phraseRegex(phrase: string): RegExp {
  return new RegExp(`(?<= )${phraseBody(phrase)}(?= )`, "g");
}

/**
 * The same phrase with any negator in front of it.
 *
 * A filler is allowed in between, because "not too thin" is how people write
 * this and requiring the negator to be adjacent let that one through as a
 * request *for* thin. Intensifiers need no mention here -- they have already
 * been lifted out by the time this runs, so "not very thin" arrives as
 * "not thin".
 */
const NEGATION_FILLER = [
  "too", "that", "overly", "all", "quite", "massively",
  // Articles and quantifiers, which sit between a negator and its target more
  // often than the adverbs do: "minus the brownies", "no more scones".
  "the", "any", "more", "a", "an",
];

function negatedRegex(phrase: string): RegExp {
  const filler = `(?:(?:${NEGATION_FILLER.join("|")})[\\s-]+)?`;
  return new RegExp(
    `(?<= )(?:${NEGATORS.join("|")})[\\s-]+${filler}${phraseBody(phrase)}(?= )`,
    "g",
  );
}

/**
 * The word a reader typed, resolved to one the corpus actually uses.
 *
 * An exact lookup was too brittle to be useful. The vocabulary holds whatever
 * the recipes happened to write, so "raisins" is in it and "raisin" is not,
 * "blueberries" is and "blueberry" is not -- and a reader has no way to know
 * which form a recipe chose. Nor should a typo or an abbreviation get nothing:
 * "cocnut" and "choc" are plainly about coconut and chocolate.
 *
 * Three passes, cheapest first:
 *
 *   1. the word as typed.
 *   2. the obvious inflections of it, both directions, so singular finds plural
 *      and plural finds singular.
 *   3. the nearest word in the vocabulary, within an edit or two, and only for
 *      words long enough that one edit is not most of the word -- "oat" and
 *      "oil" are one edit apart and are not the same request.
 *
 * Returns what the corpus calls it, so the page can show the reader what it
 * read rather than silently substituting.
 */
const INGREDIENT_LIST = Object.keys(INGREDIENT_WORDS);

export function resolveIngredient(typed: string): string | null {
  const w = typed.trim().toLowerCase();
  if (!w) return null;
  if (recipesUsing(w) > 0) return w;

  // Inflections, in both directions.
  const variants = [
    `${w}s`,
    `${w}es`,
    w.endsWith("s") ? w.slice(0, -1) : null,
    w.endsWith("es") ? w.slice(0, -2) : null,
    w.endsWith("y") ? `${w.slice(0, -1)}ies` : null,
    w.endsWith("ies") ? `${w.slice(0, -3)}y` : null,
  ].filter((v): v is string => v !== null);
  for (const v of variants) if (recipesUsing(v) > 0) return v;

  /**
   * An abbreviation is a prefix of the real thing: "choc" for chocolate.
   *
   * Four letters is the floor -- below that a prefix matches too much to mean
   * anything ("ch" is chocolate, cheese, cherries and cheddar). Five is the
   * ceiling, which is the part that took a second try: "bitter" is a proper
   * prefix of "bittersweet" and resolved to it, so "very bitter" came back
   * "preferring the ones with bittersweet" -- a taste answered with a
   * chocolate.
   *
   * The difference is that an abbreviation is a truncation and "bitter" is a
   * word. Nothing here can look that up, but length stands in for it well
   * enough: people type four or five letters to save typing, and a six-letter
   * word is usually the word they meant. "bitter" then falls through to the
   * edit-distance pass, which is five edits from bittersweet and rightly finds
   * nothing -- so the page says no recipe here uses bitter, which is true. The
   * app has no notion of bitter and should say so rather than substitute one.
   */
  if (w.length >= 4 && w.length <= 5) {
    const prefix = INGREDIENT_LIST.filter((c) => c.startsWith(w));
    const heads = new Set(prefix.map((c) => c.split(" ")[0]!));
    // One head, and the typed word has to be *shorter* than it.
    //
    // The first version only asked that the matches share a head, which let
    // "baking" resolve to "baking powder" -- baking powder and baking soda
    // share a head and are not the same thing, and "no baking" would then have
    // ruled out 772 recipes. A word that *is* the head is not an abbreviation
    // of it; it is scaffolding, and the generator already decided that.
    if (heads.size === 1) {
      const head = [...heads][0]!;
      if (w.length < head.length) {
        return prefix.sort((a, b) => (INGREDIENT_WORDS[b] ?? 0) - (INGREDIENT_WORDS[a] ?? 0))[0]!;
      }
    }
  }

  /**
   * An -y adjective is a claim about taste, not a request for an ingredient.
   *
   * "buttery" is one edit from butter and means something else entirely: a
   * reader asking for buttery cookies is describing a flavour, not asking for
   * the ingredient that 1,194 of 1,385 recipes already contain. Reading it as
   * butter would have the page answer "preferring the ones with butter" about
   * almost the whole corpus, which is noise wearing the clothes of an
   * explanation. Same for sugary, nutty, chocolatey.
   *
   * Left unread instead, which is the honest answer: the app has no notion of
   * buttery, and saying so is more use than pretending.
   */
  if (w.endsWith("y") && recipesUsing(w.slice(0, -1)) > 0) return null;

  // A near miss, but only where the word is long enough to carry one.
  if (w.length < 5) return null;
  const allowed = w.length >= 8 ? 2 : 1;
  let best: string | null = null;
  let bestD = Infinity;
  for (const cand of INGREDIENT_LIST) {
    if (Math.abs(cand.length - w.length) > allowed) continue;
    /**
     * A typo changes the length; a different word usually does not.
     *
     * This is what replaced a list of taste words. "bitter" is one edit from
     * "butter" and "spicy" one from "spice", and both were resolving -- a
     * taste answered with an ingredient. But the mistyped words are not like
     * that: "cocnut", "cinamon", "chocolat" are all a dropped letter, so the
     * candidate is longer than what was typed.
     *
     * Same length means a letter was swapped rather than missed, which is far
     * more often two different words than one misspelled one. Rejecting those
     * costs the occasional real transposition and buys not having to enumerate
     * every flavour word in English -- which was the alternative, and which
     * would have missed "spicy" and "sour" and whatever comes next.
     */
    if (cand.length === w.length) continue;
    const d = editDistance(w, cand, allowed);
    if (d <= allowed && d < bestD) {
      bestD = d;
      best = cand;
    }
  }
  return best;
}

/**
 * The two tastes the corpus can answer.
 *
 * Salt and sugar per unit flour are both measured, so these are scored like a
 * texture rather than set aside like bitter. Inflections included because a
 * reader writes "saltier" as readily as "salty".
 */
export type Taste = "salty" | "sweet";

const TASTE_WORDS_SCORED: ReadonlyArray<readonly [string, Taste]> = [
  ["salty", "salty"],
  ["saltier", "salty"],
  ["salted", "salty"],
  ["sweet", "sweet"],
  ["sweeter", "sweet"],
  ["sugary", "sweet"],
];

/** Built once: compiling ~200 regexes per keystroke would be wasteful. */
const COMPILED = {
  textures: TEXTURE_WORDS.map(([p, w]) => [phraseRegex(p), p, w] as const),
  // The same phrases with a negator in front, matched first so "not chewy"
  // never reaches the plain "chewy" pass.
  negated: TEXTURE_WORDS.map(([p, w]) => [negatedRegex(p), p, w] as const),
  prefs: PREF_WORDS.map(([p, k]) => [phraseRegex(p), p, k] as const),
  tastes: TASTE_WORDS_SCORED.map(([p, t]) => [phraseRegex(p), p, t] as const),
  dishes: DISH_WORDS.map(([p, d]) => [phraseRegex(p), p, d] as const),
  // And the same for dishes, which had none. "no peanuts" was read as a
  // request for peanut butter: the negator was not matched, the dish word
  // was, and the reader was handed 65 of the thing they had just ruled out.
  negatedDishes: DISH_WORDS.map(([p, d]) => [negatedRegex(p), p, d] as const),
};

/**
 * Pull the intensifiers out, remembering what each one was modifying.
 *
 * Returns the text without them, and a map from the modified word to the
 * intensifier -- so the reading line can say "extra crispy" back rather than
 * just "crispy", which is the difference between being understood and being
 * approximately understood.
 */
function liftModifiers(padded: string): {
  text: string;
  /** The modified word, to the modifier and the scale it carries. */
  modified: Map<string, { word: string; scale: number }>;
} {
  const modified = new Map<string, { word: string; scale: number }>();
  const words = padded.trim().split(/[\s-]+/).filter(Boolean);
  const kept: string[] = [];
  for (let n = 0; n < words.length; n++) {
    const w = words[n]!;
    const scale = MODIFIERS.get(w);
    // Skip over filler so "way less chewy" and "a bit more chewy" still find
    // the word they modify -- including the prepositions people put between a
    // modifier and its target: "lighter on the chew", "a hint of crunch".
    const SKIPPABLE = [...NEGATION_FILLER, "on", "of", "in", "with"];
    let at = n + 1;
    while (at < words.length && SKIPPABLE.includes(words[at]!)) at++;
    const target = words[at];
    if (scale !== undefined && target !== undefined && !MODIFIERS.has(target)) {
      modified.set(target, { word: w, scale });
      continue; // dropped: the change it carries is recorded above
    }
    kept.push(w);
  }
  return { text: ` ${kept.join(" ")} `, modified };
}

export function interpret(input: string): Interpretation {
  const text = input.toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim();

  const textures: Record<Texture, number> = { chewy: 0, cakey: 0, crispy: 0 };
  const tastes: Record<Taste, number> = { salty: 0, sweet: 0 };
  const prefs: Preferences = { quick: false, easy: false, popular: false };
  const dishes: DishName[] = [];
  const excludedDishes: DishName[] = [];
  const refusedDishes: string[] = [];
  const refusedTastes: Taste[] = [];
  const understood: string[] = [];
  const refused: string[] = [];

  const lifted = liftModifiers(` ${text} `);

  // Matched phrases are consumed, so a word is never counted twice and
  // whatever is left over is genuinely unrecognised.
  let remaining = lifted.text;
  const take = (re: RegExp): boolean => {
    re.lastIndex = 0;
    if (!re.test(remaining)) return false;
    remaining = remaining.replace(re, " ");
    return true;
  };

  // Negations first, so the word they cancel is gone before the pass that
  // would have credited it.
  for (const [re, phrase] of COMPILED.negated) {
    if (take(re)) refused.push(phrase);
  }
  for (const [re, phrase, dish] of COMPILED.negatedDishes) {
    if (!take(re)) continue;
    if (!excludedDishes.includes(dish)) {
      excludedDishes.push(dish);
      refusedDishes.push(phrase);
    }
  }

  for (const [re, phrase, weights] of COMPILED.textures) {
    if (!take(re)) continue;
    const head = phrase.split(/[\s-]/)[0]!;
    const mod = lifted.modified.get(head);
    const scale = mod?.scale ?? 1;

    // A negative scale is a request to rank away from the texture, which is
    // what the refusal path already does -- so "less chewy" takes the same
    // road as "not too chewy" rather than crediting a weaker chewy.
    if (scale < 0) {
      refused.push(phrase);
      understood.push(`${mod!.word} ${phrase}`);
      continue;
    }
    for (const [k, v] of Object.entries(weights)) {
      textures[k as Texture] = Math.max(textures[k as Texture], Math.min(1, v * scale));
    }
    understood.push(mod ? `${mod.word} ${phrase}` : phrase);
  }

  // Tastes, read the same way textures are, so the modifiers compose over them
  // too: "very sweet", "a bit salty", "less sweet".
  for (const [re, phrase, taste] of COMPILED.tastes) {
    if (!take(re)) continue;
    const mod = lifted.modified.get(phrase);
    const scale = mod?.scale ?? 1;
    if (scale < 0) {
      refusedTastes.push(taste);
      understood.push(`${mod!.word} ${phrase}`);
      continue;
    }
    tastes[taste] = Math.max(tastes[taste], Math.min(1, scale));
    understood.push(mod ? `${mod.word} ${phrase}` : phrase);
  }

  for (const [re, phrase, key] of COMPILED.prefs) {
    if (!take(re)) continue;
    prefs[key] = true;
    understood.push(phrase);
  }

  for (const [re, phrase, dish] of COMPILED.dishes) {
    if (!take(re)) continue;
    // Two words for one dish ("choc chip cookies" after "chocolate chip" has
    // already matched) must not narrow twice or be listed twice.
    if (!dishes.includes(dish)) {
      dishes.push(dish);
      understood.push(phrase);
    }
  }

  const leftover = remaining
    .split(/[\s-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOP.has(w) && !INTENSIFIERS.has(w));

  /**
   * Which leftover words were spoken against.
   *
   * The negated regexes only exist for phrases the interpreter already knows,
   * so a word it is about to look up in the corpus needs its own check. Read
   * off the original text rather than what is left of it, because the negator
   * itself may have been consumed by an earlier pass.
   */
  const spokenAgainst = new Set<string>();
  const negatedWord = new RegExp(
    `\\b(?:${NEGATORS.join("|")})(?:[\\s-]+(?:${NEGATION_FILLER.join("|")}))*[\\s-]+([a-z][a-z-]*)`,
    "g",
  );
  for (const m of text.matchAll(negatedWord)) spokenAgainst.add(m[1]!);

  // A leftover word the corpus uses is an ingredient; one it does not is
  // genuinely unread.
  const wantedIngredients: string[] = [];
  const excludedIngredients: string[] = [];
  const readAs = new Map<string, string>();
  for (const w of [...new Set(leftover)]) {
    const resolved = resolveIngredient(w);
    if (!resolved) continue;
    if (resolved !== w) readAs.set(w, resolved);
    const bucket = spokenAgainst.has(w) ? excludedIngredients : wantedIngredients;
    if (!bucket.includes(resolved)) bucket.push(resolved);
  }


  const unrecognised = leftover.filter((w) => resolveIngredient(w) === null);

  // A negation on its own is understood. It says which cookies you do not
  // want, which is less than a texture but is not nothing, and the empty
  // state should not claim otherwise.
  const empty =
    refusedTastes.length === 0 &&
    understood.length === 0 &&
    refused.length === 0 &&
    refusedDishes.length === 0 &&
    wantedIngredients.length === 0 &&
    excludedIngredients.length === 0;
  const unique = [...new Set(unrecognised)];

  const excluded = [...new Set(refused.map((phrase) => {
    const weights = TEXTURE_WORDS.find(([p]) => p === phrase)?.[1] ?? {};
    const top = (Object.entries(weights) as [Texture, number][])
      .sort((a, b) => b[1] - a[1])[0];
    return top?.[0] ?? null;
  }).filter((t): t is Texture => t !== null))];

  const suggestions = unique
    .map((typed) => ({ typed, meant: nearestWord(typed) }))
    .filter((s): s is { typed: string; meant: string } => s.meant !== null);

  // An ingredient read as something else is shown back, not substituted in
  // silence. "cocnut" becoming coconut is helpful; becoming coconut without
  // saying so is the page deciding what you meant.
  const readIngredientsAs = [...readAs.entries()].map(([typed, meant]) => ({ typed, meant }));

  return {
    textures, prefs, dishes, understood, excluded, suggestions,
    tastes,
    refusedTastes,
    excludedDishes,
    wantedIngredients,
    excludedIngredients,
    readIngredientsAs,
    // Textures only. A refused texture drops the ones that lean that way,
    // which is a matter of degree; a refused dish is gone entirely. The page
    // says each in its own words, so merging them here would have made it say
    // "the ones that are mainly peanut butter" about a whole category.
    refused,
    unrecognised: unique,
    empty,
  };
}

/**
 * The texture the interpretation leans toward most, for the places that still
 * need a single one -- highlighting which signals agree, for instance.
 */
export function dominantTexture(i: Interpretation): Texture | null {
  const entries = Object.entries(i.textures) as [Texture, number][];
  const top = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
  return top[1] > 0 ? top[0] : null;
}

/**
 * The recipes a query is even asking about.
 *
 * Separate from scoring on purpose: a dish is a category, so naming one
 * removes candidates rather than reordering them. Naming none, or naming one
 * the corpus has never heard of, leaves everything in -- an empty result is
 * never the right answer to a word this app failed to understand.
 */
export function candidatesFor<
  T extends {
    dish_type: string | null;
    scores: { chewy: number; cakey: number; crispy: number };
  },
>(recipes: T[], i: Interpretation): T[] {
  let kept = recipes;

  /**
   * A ruled-out dish is removed, not demoted.
   *
   * Asking for "no peanuts" is not a preference about peanuts, it is a
   * statement that peanut butter cookies are not an answer -- so unlike the
   * texture exclusions below, which drop the top third because a texture is a
   * matter of degree, this takes the whole dish out. A dish is a kind of
   * thing: you either asked for one or you ruled it out.
   *
   * Still guarded against emptying the pool. Ruling out every dish in a corpus
   * of one kind would otherwise answer a reasonable request with nothing.
   */
  if (i.excludedDishes.length > 0) {
    const ruled = new Set<string>(i.excludedDishes);
    const remaining = kept.filter((r) => r.dish_type === null || !ruled.has(r.dish_type));
    if (remaining.length > 0) kept = remaining;
  }

  if (i.dishes.length > 0) {
    const wanted = new Set<string>(i.dishes);
    const byDish = kept.filter((r) => r.dish_type !== null && wanted.has(r.dish_type));
    // A dish the corpus has none of must not empty the list.
    if (byDish.length > 0) kept = byDish;
  }

  if (i.excluded.length > 0) {
    // Excluded by rank within that texture, not by comparing textures.
    //
    // This used to drop a recipe when the negated texture was the one it
    // scored highest on, which reads naturally and is not a comparison these
    // scores support: texture.ts says plainly that they are not probabilities
    // and that they rank recipes against each other *within* a corpus. Across
    // textures they are not on one scale. Measured, the median recipe scores
    // 0.31 chewy and 0.72 cakey, because two of cakey's four terms pay out in
    // full to a typical recipe, so "mainly cakey" meant 62% of the corpus and
    // "not cakey" removed nearly two thirds of it for the wrong reason.
    //
    // Ranking inside one texture is exactly what the scores are for. "not
    // cakey" now drops the third of the candidates that score highest on
    // cakey, whatever that score happens to be worth.
    const EXCLUDE_TOP = 1 / 3;
    for (const texture of i.excluded) {
      if (kept.length < 6) break;
      const sorted = [...kept].sort((a, b) => b.scores[texture] - a.scores[texture]);
      const cut = Math.floor(kept.length * EXCLUDE_TOP);
      const dropped = new Set(sorted.slice(0, cut));
      const remaining = kept.filter((r) => !dropped.has(r));
      if (remaining.length > 0) kept = remaining;
    }
  }

  return kept;
}

export interface Rankable {
  scores: { chewy: number; cakey: number; crispy: number; confidence: "high" | "low" };
  method: "melted" | "creamed" | "other" | null;
  chills_dough: boolean;
  bake_minutes: number | null;
  rating: number | null;
  /** How many people that rating is from. One rating is not evidence. */
  ratingCount: number | null;
  /** What people wrote. Null where the source published none. */
  reviews: string[] | null;
  /** The measured ratios, for the taste questions. Null where unparsed. */
  ratios: { sugarPerFlour: number; saltPerFlour: number } | null;
  /** Which dish, so effort is judged against its own kind. */
  dishType: string | null;
  ingredientCount: number;
}

/**
 * Score a recipe against an interpretation.
 *
 * Texture dominates; the preferences are deliberately small nudges rather than
 * filters. Someone asking for "quick chewy cookies" wants a chewy cookie
 * first -- returning a fast cakey one because it skips chilling would be
 * answering a question they didn't ask.
 *
 * The dish is not scored here at all. It has already decided which recipes
 * reached this function; see candidatesFor.
 */
/**
 * A rating pulled toward the corpus mean by how little is behind it.
 *
 * The ranking used the rating as published, so five stars from one person
 * scored exactly as well as five stars from five hundred -- and better than
 * 4.9 from four hundred. "Best snickerdoodle" put a 5-from-1 above a 5-from-2
 * and there was no sense to be made of it, because the two were in fact tied
 * and the order came from somewhere else.
 *
 * Measured on the corpus this is not an edge case: 916 recipes carry a rating,
 * the mean is 4.73, and of the 276 that are a perfect 5.0, 118 have two
 * ratings or fewer. Taking those at face value hands the top of every
 * popularity query to whichever recipe nobody has reviewed yet.
 *
 * Same shrinkage as the dish windows: weight = n / (n + K), the rest of the
 * weight going to the prior. K is 15, the median number of ratings in the
 * corpus, so a recipe with a typical amount of evidence is halfway trusted.
 */
const RATING_PRIOR = 4.73;
const RATING_TRUST = 15;

export function confidentRating(rating: number | null, count: number | null): number | null {
  if (rating === null) return null;
  const n = count ?? 0;
  const w = n / (n + RATING_TRUST);
  return w * rating + (1 - w) * RATING_PRIOR;
}

/**
 * What counts as quick and as simple, for this kind of thing.
 *
 * The bars were fixed at 11 minutes and 9 ingredients, set when the corpus was
 * cookies. Measured per dish they are nothing like each other: a chocolate
 * chip cookie bakes in 12 minutes and a banana bread in 50. So a fixed bar did
 * not mean "quick", it meant "is a cookie" -- asking for a quick muffin could
 * never earn the bake credit however fast the muffin was.
 *
 * Shrunk toward the overall medians by the same rule as the ratio windows,
 * because the same thinness problem applies: pumpkin bread has two recipes and
 * its median is two recipes' worth of evidence.
 */
export function effortFor(dishType: string | null | undefined): Effort {
  const own = dishType ? DISH_EFFORT[dishType] : undefined;
  if (!own) return OVERALL_EFFORT;
  const w = own.n / (own.n + TRUST_EFFORT);
  return {
    n: own.n,
    ingredients: w * own.ingredients + (1 - w) * OVERALL_EFFORT.ingredients,
    bakeMinutes: w * own.bakeMinutes + (1 - w) * OVERALL_EFFORT.bakeMinutes,
  };
}

const TRUST_EFFORT = 30;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function matchScore(r: Rankable, i: Interpretation): number {
  let score =
    i.textures.chewy * r.scores.chewy +
    i.textures.cakey * r.scores.cakey +
    i.textures.crispy * r.scores.crispy;

  /**
   * Taste, where the corpus can answer it.
   *
   * Scored against the measured range rather than a number somebody chose, and
   * weighted like a texture, because a reader who types "salty" has asked for
   * one thing and should get it. A ruled-out taste subtracts the same amount,
   * which is what "less sweet" means.
   *
   * Only two of these exist because only two have a proxy in an ingredient
   * list. Bitter does not, and no weighting makes one.
   */
  if (r.ratios) {
    if (i.tastes.salty > 0) {
      score +=
        i.tastes.salty *
        clamp01(
          (r.ratios.saltPerFlour - TASTE_WINDOW.salt[0]) /
            (TASTE_WINDOW.salt[1] - TASTE_WINDOW.salt[0]),
        ) *
        0.6;
    }
    if (i.tastes.sweet > 0) {
      score +=
        i.tastes.sweet *
        clamp01(
          (r.ratios.sugarPerFlour - TASTE_WINDOW.sugar[0]) /
            (TASTE_WINDOW.sugar[1] - TASTE_WINDOW.sugar[0]),
        ) *
        0.6;
    }
    for (const t of i.refusedTastes) {
      const v = t === "salty" ? r.ratios.saltPerFlour : r.ratios.sugarPerFlour;
      const [lo, hi] = t === "salty" ? TASTE_WINDOW.salt : TASTE_WINDOW.sugar;
      score -= clamp01((v - lo) / (hi - lo)) * 0.6;
    }
  }

  // Judged against its own kind. See effortFor: a fixed bar here meant "is a
  // cookie" rather than "is quick".
  const typical = effortFor(r.dishType);

  if (i.prefs.quick) {
    if (!r.chills_dough) score += 0.12;
    if (r.bake_minutes !== null && r.bake_minutes <= typical.bakeMinutes) score += 0.05;
  }
  if (i.prefs.easy) {
    if (r.method === "melted") score += 0.12; // no mixer needed
    if (r.ingredientCount <= typical.ingredients) score += 0.05;
  }
  if (i.prefs.popular) {
    const rated = confidentRating(r.rating, r.ratingCount);
    if (rated !== null) score += (rated / 5) * 0.15;
  }

  // "oatmeal" on its own is a real query, and it says nothing about texture or
  // effort -- so every candidate would score an identical zero and the pick
  // would be whichever row the database happened to return first. Rating is
  // the only honest tiebreak left.
  const askedTexture = i.textures.chewy + i.textures.cakey + i.textures.crispy > 0;
  const askedEffort = i.prefs.quick || i.prefs.easy || i.prefs.popular;
  if (!askedTexture && !askedEffort) {
    const rated = confidentRating(r.rating, r.ratingCount);
    if (rated !== null) score += (rated / 5) * 0.2;
  }

  /**
   * A reviewer saying the word the reader asked for.
   *
   * Everything above this line is inferred from an ingredient list and says
   * what a recipe *should* do. This is somebody who baked it saying what it
   * did, which is the only direct evidence the corpus has, so it is worth a
   * nudge rather than nothing.
   *
   * A nudge and not more. 743 of 1,385 recipes publish no review text at all,
   * and silence is not evidence against a recipe -- so this adds for
   * corroboration and never subtracts for its absence. At 0.08 it can lift a
   * recipe past a close rival but cannot carry one that does not match the
   * texture in the first place.
   *
   * It is also what makes the quote worth having. Ranked on texture alone the
   * top pick had a corroborating review for 0 of 10 test queries, because only
   * 49 recipes mention "chewy" at all and the winner was never one of them.
   */
  if (reviewEvidence(r.reviews, i)) score += 0.08;

  // Same rule as rankFor: a recipe whose ingredients barely parsed should not
  // win on a margin that is really just missing data.
  if (r.scores.confidence === "low") score -= 0.1;

  return score;
}

// ------------------------------------------------- evidence from reviews ----

/** Every phrase that names a texture, for telling evidence from decoration. */
const TEXTURE_PHRASES = new Set(TEXTURE_WORDS.map(([w]) => w));

/**
 * Does this say anything about how the thing came out?
 *
 * Used by the corpus to decide which reviews are worth storing. Most of them
 * are "delicious, will make again", which can never be quoted as evidence for
 * anything, so keeping them costs payload and crowds out the ones that can.
 */
export function mentionsTexture(text: string): boolean {
  for (const phrase of TEXTURE_PHRASES) {
    if (reviewWordRegex(phrase).test(text)) return true;
  }
  return false;
}

export interface ReviewMatch {
  /** The review, as written. */
  text: string;
  /** The word in it that answers the query, for highlighting. */
  word: string;
}

/**
 * Inflections of a word a reviewer might actually have typed.
 *
 * "chewy" has to find "chewier" and "chewiness", and a baker writing about a
 * crisp edge writes "crisp" as often as "crispy". Built from the query word
 * rather than listed, so a new texture word needs nothing added here.
 */
/**
 * Stems whose bare form names a food rather than a texture.
 *
 * The suffix is optional, because "crispy" should find "nice and crisp" and
 * "chewy" should find "the chew is perfect" -- measured on the corpus, that
 * allowance adds 10 real crisp mentions and 1 real chew mention and no false
 * ones. The same allowance on "cakey" adds 33, almost all of them junk:
 * "chocolate cake chips" is an ingredient, "more cake than cookie" is a
 * comparison, and "my cookies cake out puffy" is a typo for "came". The
 * difference is that cake is a thing you bake and crisp is how it came out.
 */
const FOOD_STEMS = ["cake", "bread", "butter", "sugar", "oat", "cream", "chip"];

function reviewWordRegex(phrase: string): RegExp {
  const parts = phrase.trim().toLowerCase().split(/\s+/).map(escapeRe);
  const last = parts.pop()!;
  const stem = last.endsWith("y") ? last.slice(0, -1) : last;
  const bareIsAFood = FOOD_STEMS.includes(stem);
  const tail = last.endsWith("y")
    ? `(?:y|ier|iest|iness)${bareIsAFood ? "" : "?"}`
    : "(?:s|ed|y|ier|iest)?";
  const body = [...parts, `${stem}${tail}`].join("[\\s-]+");
  return new RegExp(`\\b${body}\\b`, "i");
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A review that backs up what was asked for.
 *
 * The ratios are inferred from an ingredient list; a review is the only place
 * in the corpus where somebody says how the thing actually came out. So when a
 * reviewer uses the word the query used, that is worth more than another plot.
 *
 * Only the words the reader actually typed count. Matching every texture would
 * let a query for "chewy" be answered with a review praising the crisp edges,
 * which is evidence for something nobody asked about.
 *
 * A negated mention is not evidence. "not chewy at all" contains "chewy" and
 * argues the opposite, so the same negator list the query parser uses is
 * checked immediately before the match.
 */
export function reviewEvidence(
  reviews: readonly string[] | null | undefined,
  i: Interpretation,
): ReviewMatch | null {
  return reviewQuotes(reviews, i, 1)[0] ?? null;
}

/**
 * The same, but up to `max` of them, for showing rather than for scoring.
 *
 * Several reviewers independently saying "chewy" is a stronger argument than
 * one saying it, and it reads as a chorus rather than a cherry-pick. Capped
 * low: this sits above the ratios, and a wall of quotes would bury them.
 */
export function reviewQuotes(
  reviews: readonly string[] | null | undefined,
  i: Interpretation,
  max = 3,
): ReviewMatch[] {
  if (!reviews?.length) return [];

  /**
   * Texture words only, longest first.
   *
   * "soft and chewy" is a better quote to have found than "soft", hence the
   * order. The filter matters more: `understood` also holds the dish and the
   * effort words, and matching those produced quotes like "These brownies were
   * delicious!" as the reason a brownie was picked for "chewy brownie". The
   * dish is already guaranteed -- the pool was filtered to it -- so a reviewer
   * saying "brownies" confirms nothing, and "quick" in a review is about their
   * evening rather than the bake.
   */
  const words = i.understood
    .filter((w) => TEXTURE_PHRASES.has(w.toLowerCase()))
    .sort((a, b) => b.length - a.length);
  if (words.length === 0) return [];

  const negated = new RegExp(
    `(?:${NEGATORS.join("|")})(?:[\\s-]+(?:${NEGATION_FILLER.join("|")}))?[\\s-]+$`,
    "i",
  );

  const out: ReviewMatch[] = [];
  const used = new Set<string>();
  for (const word of words) {
    const re = reviewWordRegex(word);
    for (const text of reviews) {
      if (used.has(text)) continue;
      const m = re.exec(text);
      if (!m) continue;
      // What comes immediately before the hit, which is where a negator sits.
      if (negated.test(text.slice(Math.max(0, m.index - 24), m.index))) continue;
      used.add(text);
      out.push({ text, word: m[0] });
      if (out.length === max) return out;
    }
  }
  return out;
}
