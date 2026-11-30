import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interpret, dominantTexture, matchScore, candidatesFor, type Rankable, confidentRating, reviewEvidence, resolveIngredient,
} from "./interpret.ts";

test("reads a plain texture word", () => {
  const i = interpret("chewy");
  assert.equal(i.textures.chewy, 1);
  assert.equal(i.empty, false);
  assert.deepEqual(i.understood, ["chewy"]);
});

test("reads a synonym", () => {
  assert.ok(interpret("gooey").textures.chewy > 0.5);
  assert.ok(interpret("crunchy").textures.crispy === 1);
  assert.ok(interpret("fluffy").textures.cakey > 0.5);
});

test("a longer phrase wins over its parts", () => {
  // "thick and chewy" must not also fire "thick" and "chewy" separately and
  // double-count, and must not leave "thick" behind as unrecognised.
  const i = interpret("thick and chewy");
  assert.deepEqual(i.understood, ["thick and chewy"]);
  assert.deepEqual(i.unrecognised, []);
});

test("crispy edges reads as both", () => {
  const i = interpret("crispy edges with a soft middle");
  assert.ok(i.textures.crispy > 0);
  assert.ok(i.textures.chewy > 0);
});

test("'soft' is split rather than guessed", () => {
  // The most ambiguous word a baker uses: chewy to some, cakey to others.
  // Picking one silently would be inventing an intent.
  const i = interpret("soft");
  assert.equal(i.textures.chewy, i.textures.cakey);
  assert.ok(i.textures.chewy > 0);
});

// ------------------------------------------------------- being honest ----

test("reports words it does not understand", () => {
  const i = interpret("nutty and buttery");
  assert.ok(i.unrecognised.includes("nutty"));
  assert.ok(i.unrecognised.includes("buttery"));
});

test("does not report filler as unrecognised", () => {
  // Otherwise every query reads as half-misunderstood and the warning
  // becomes noise people learn to ignore.
  const i = interpret("I want a really chewy chocolate chip cookie please");
  assert.equal(i.textures.chewy, 1);
  assert.deepEqual(i.unrecognised, []);
});

test("knows when it understood nothing at all", () => {
  const i = interpret("purple elephant");
  assert.equal(i.empty, true);
  assert.equal(dominantTexture(i), null);
});

test("an empty box is empty, not an error", () => {
  const i = interpret("");
  assert.equal(i.empty, true);
  assert.deepEqual(i.unrecognised, []);
});

// -------------------------------------------------------- preferences ----

test("reads preferences the buttons could not express", () => {
  const i = interpret("quick chewy cookies with no mixer");
  assert.equal(i.prefs.quick, true);
  assert.equal(i.prefs.easy, true);
  assert.equal(i.textures.chewy, 1);
});

test("preferences alone are not empty", () => {
  const i = interpret("something quick");
  assert.equal(i.empty, false);
  assert.equal(i.prefs.quick, true);
  assert.equal(dominantTexture(i), null);
});

// ------------------------------------------------------------ ranking ----

const base: Rankable = {
  scores: { chewy: 0.8, cakey: 0.2, crispy: 0.3, confidence: "high" },
  method: "creamed", chills_dough: true, bake_minutes: 12,
  rating: 4.5,
  ratingCount: 50,
  reviews: null,
  dishType: null,
  ratios: null, ingredientCount: 12,
};

test("texture dominates preferences", () => {
  // "quick chewy" must not return a fast cakey cookie. That answers a
  // question nobody asked.
  const chewySlow = { ...base };
  const cakeyFast: Rankable = {
    ...base,
    scores: { chewy: 0.2, cakey: 0.9, crispy: 0.3, confidence: "high" },
    chills_dough: false, bake_minutes: 9,
  };
  const i = interpret("quick chewy");
  assert.ok(matchScore(chewySlow, i) > matchScore(cakeyFast, i));
});

test("a preference breaks a texture tie", () => {
  const chills = { ...base };
  const doesnt = { ...base, chills_dough: false };
  const i = interpret("quick chewy");
  assert.ok(matchScore(doesnt, i) > matchScore(chills, i));
});

test("no mixer favours melted butter", () => {
  const creamed = { ...base };
  const melted: Rankable = { ...base, method: "melted" };
  const i = interpret("chewy, no mixer");
  assert.ok(matchScore(melted, i) > matchScore(creamed, i));
});

test("low confidence is still penalised", () => {
  const good = { ...base };
  const shaky: Rankable = { ...base, scores: { ...base.scores, confidence: "low" } };
  const i = interpret("chewy");
  assert.ok(matchScore(good, i) > matchScore(shaky, i));
});

/* ------------------------------------------------- dishes, and the words
   around them. Added after "chewy, oat" reported that it did not know what
   "oat" meant and then recommended a peanut butter cookie. ------------- */

test("a dish word narrows, and is not reported as unknown", () => {
  const i = interpret("chewy, oat");
  assert.equal(i.textures.chewy, 1);
  assert.deepEqual(i.dishes, ["oatmeal"]);
  assert.deepEqual(i.unrecognised, []);
});

test("every dish in the corpus can be asked for", () => {
  assert.deepEqual(interpret("oatmeal").dishes, ["oatmeal"]);
  assert.deepEqual(interpret("peanut butter").dishes, ["peanut butter"]);
  assert.deepEqual(interpret("pb").dishes, ["peanut butter"]);
  assert.deepEqual(interpret("sugar cookie").dishes, ["sugar"]);
  assert.deepEqual(interpret("snickerdoodle").dishes, ["snickerdoodle"]);
  assert.deepEqual(interpret("choc chip").dishes, ["chocolate chip"]);
});

test("chocolate and chip are read, not swallowed", () => {
  // They used to sit in the stop-list, so "chewy chocolate chip" threw two
  // thirds of the query away and said nothing about it.
  const i = interpret("chewy chocolate chip cookies");
  assert.deepEqual(i.dishes, ["chocolate chip"]);
  assert.deepEqual(i.unrecognised, []);
});

test("a dish is named once even when two of its words match", () => {
  const i = interpret("chocolate chip choc cookies");
  assert.deepEqual(i.dishes, ["chocolate chip"]);
});

test("cinnamon sugar is a snickerdoodle, not a sugar cookie", () => {
  assert.deepEqual(interpret("cinnamon sugar").dishes, ["snickerdoodle"]);
});

test("brown sugar is a texture, so it never reads as a sugar cookie", () => {
  const i = interpret("brown sugar");
  assert.ok(i.textures.chewy > 0.5);
  assert.deepEqual(i.dishes, []);
});

test("two dishes widen rather than conflict", () => {
  const i = interpret("oatmeal or peanut butter");
  assert.deepEqual(i.dishes, ["oatmeal", "peanut butter"]);
});

const row = (dish: string | null, chewy: number, cakey: number, crispy: number) => ({
  dish_type: dish,
  scores: { chewy, cakey, crispy },
});

test("candidatesFor filters by dish, and never empties the corpus", () => {
  const rows = [
    row("oatmeal", 0.8, 0.2, 0.1),
    row("chocolate chip", 0.2, 0.8, 0.1),
    row(null, 0.3, 0.3, 0.9),
  ];
  assert.deepEqual(candidatesFor(rows, interpret("oatmeal")), [rows[0]]);
  // No dish named: everything stays.
  assert.equal(candidatesFor(rows, interpret("chewy")).length, 3);
  // A dish the corpus has none of must not return nothing at all.
  assert.equal(candidatesFor([row("sugar", 0.5, 0.5, 0.5)], interpret("oatmeal")).length, 1);
});

test("a negated texture drops the recipes that rank highest on it", () => {
  // Nine recipes, cakey ascending. "not cakey" should take the top third off
  // that ranking, which is the three cakiest, and leave the rest alone. It
  // used to compare textures against each other and drop whatever "led" with
  // cakey, a comparison the scores do not support.
  const rows = Array.from({ length: 9 }, (_, n) => row(null, 0.5, n / 10, 0.5));
  const kept = candidatesFor(rows, interpret("not cakey"));
  assert.equal(kept.length, 6);
  for (const dropped of rows.slice(6)) assert.ok(!kept.includes(dropped));
  for (const stays of rows.slice(0, 6)) assert.ok(kept.includes(stays));
});

test("a negation leaves a small pool alone", () => {
  // Taking a third off five recipes is not a filter, it is a cull. An almost
  // right answer beats a nearly empty list.
  const rows = Array.from({ length: 5 }, (_, n) => row(null, 0.5, n / 10, 0.5));
  assert.equal(candidatesFor(rows, interpret("not cakey")).length, 5);
});

test("a negation on its own is understood", () => {
  const i = interpret("not cakey");
  assert.deepEqual(i.excluded, ["cakey"]);
  assert.equal(i.empty, false);
  assert.equal(i.textures.cakey, 0);
});

/* ---------------------------------------------- inflections and modifiers */

test("plurals and comparatives need no separate entries", () => {
  assert.deepEqual(interpret("oats").dishes, ["oatmeal"]);
  assert.equal(interpret("chewier").textures.chewy, 1);
  assert.equal(interpret("crispiest").textures.crispy, 1);
  assert.ok(interpret("thinner").textures.crispy > 0.5);
  assert.deepEqual(interpret("snickerdoodles").dishes, ["snickerdoodle"]);
});

test("an intensifier turns a texture up and is shown back", () => {
  const plain = interpret("thick");
  const loud = interpret("extra thick");
  assert.ok(loud.textures.cakey > plain.textures.cakey);
  assert.ok(loud.understood.includes("extra thick"));
  assert.deepEqual(loud.unrecognised, []);
});

test("an intensifier never pushes a weight above 1", () => {
  assert.equal(interpret("super chewy").textures.chewy, 1);
});

test("a position word adds nothing but is not called unknown", () => {
  // This app scores a cookie as a whole; where in it the texture sits is real
  // to a baker but unmodelled here. Reading it as the texture is honest.
  const i = interpret("chewy middle");
  assert.equal(i.textures.chewy, 1);
  assert.deepEqual(i.unrecognised, []);
});

test("hyphens and spaces are the same thing", () => {
  assert.deepEqual(interpret("soft-baked").understood, interpret("soft baked").understood);
  assert.equal(interpret("no-mixer").prefs.easy, true);
});

test("a negated texture is dropped rather than inverted", () => {
  // "not cakey" used to read as cakey, because "not" was a stop-word.
  const i = interpret("not cakey");
  assert.equal(i.textures.cakey, 0);
  assert.deepEqual(i.refused, ["cakey"]);
});

test("negation survives a filler word", () => {
  const i = interpret("chewy but not too thin");
  assert.equal(i.textures.chewy, 1);
  assert.equal(i.textures.crispy, 0);
  assert.deepEqual(i.refused, ["thin"]);
});

test("a negator does not eat the effort phrases that start with one", () => {
  assert.equal(interpret("no mixer").prefs.easy, true);
  assert.equal(interpret("no chill").prefs.quick, true);
});

test("a dish on its own ranks by rating rather than by nothing", () => {
  const base: Rankable = {
    scores: { chewy: 0.5, cakey: 0.5, crispy: 0.5, confidence: "high" },
    method: "creamed", chills_dough: false, bake_minutes: 11,
    rating: 5,
    ratingCount: 50,
    reviews: null,
    dishType: null,
    ratios: null, ingredientCount: 10,
  };
  const worse: Rankable = { ...base, rating: 3 };
  const i = interpret("oatmeal");
  assert.ok(matchScore(base, i) > matchScore(worse, i));
});

// --- a rating is worth what its count makes it worth ----------------------

test("more people saying five stars beats fewer people saying five stars", () => {
  // The bug as reported: "best snickerdoodle" put 5 stars from one person
  // above 5 stars from two, and the two were in fact tied -- the order came
  // from wherever the array happened to put them.
  const one = confidentRating(5, 1)!;
  const two = confidentRating(5, 2)!;
  const many = confidentRating(5, 500)!;
  assert.ok(two > one, "two ratings should outrank one");
  assert.ok(many > two, "five hundred should outrank two");
});

test("a well-reviewed near-perfect score beats a lone perfect one", () => {
  // 118 of the 276 perfect 5.0s in the corpus have two ratings or fewer, so
  // taking them at face value hands every popularity query to whichever
  // recipe nobody has reviewed yet.
  assert.ok(confidentRating(4.9, 400)! > confidentRating(5, 1)!);
  assert.ok(confidentRating(4.98, 90)! > confidentRating(5, 2)!);
});

test("shrinkage pulls toward the mean, never past the rating", () => {
  // A rating with no count behind it becomes the prior, not a zero.
  assert.equal(confidentRating(5, 0), confidentRating(1, 0));
  // And a rating below the mean is pulled up, not down.
  assert.ok(confidentRating(3, 1)! > 3);
  assert.ok(confidentRating(3, 1)! < 5);
  // Unrated stays unrated.
  assert.equal(confidentRating(null, 100), null);
});

// --- evidence from reviews ------------------------------------------------

test("quotes a review that uses the word the query used", () => {
  const m = reviewEvidence(["These came out so chewy and soft, perfect!"], interpret("chewy"));
  assert.equal(m?.word, "chewy");
});

test("finds the inflections a reviewer actually types", () => {
  assert.equal(reviewEvidence(["Even chewier than the bakery ones."], interpret("chewy"))?.word, "chewier");
  assert.equal(reviewEvidence(["Nice and crisp, my kind of cookie!"], interpret("crispy"))?.word, "crisp");
  assert.equal(reviewEvidence(["The chew is perfect."], interpret("chewy"))?.word, "chew");
});

test("a negated mention is not evidence", () => {
  // The review contains the word and argues the opposite with it.
  assert.equal(reviewEvidence(["Not chewy at all, very disappointing."], interpret("chewy")), null);
  assert.equal(reviewEvidence(["These were not crispy."], interpret("crispy")), null);
});

test("does not answer one texture with a review about another", () => {
  assert.equal(reviewEvidence(["The crisp edges were the best part."], interpret("chewy")), null);
  assert.equal(reviewEvidence(["So soft and chewy."], interpret("crispy")), null);
});

test("a food noun is not a texture word", () => {
  // Measured on the corpus: allowing bare "cake" to answer "cakey" matched 33
  // more reviews, nearly all of them an ingredient or a typo.
  assert.equal(reviewEvidence(["More cake than cookie, very sweet."], interpret("cakey")), null);
  assert.equal(reviewEvidence(["1C chocolate cake chips is plenty."], interpret("cakey")), null);
  // The real word still works.
  assert.equal(reviewEvidence(["Lovely and cakey, like a muffin top."], interpret("cakey"))?.word, "cakey");
});

test("nothing to quote is not an error", () => {
  assert.equal(reviewEvidence([], interpret("chewy")), null);
  assert.equal(reviewEvidence(null, interpret("chewy")), null);
  assert.equal(reviewEvidence(["Great recipe, made them twice."], interpret("chewy")), null);
  // No query, nothing to match against.
  assert.equal(reviewEvidence(["So chewy!"], interpret("")), null);
});

// --- ruling a dish out ----------------------------------------------------

test("a negated dish is ruled out, not asked for", () => {
  // The bug as reported: "no peanuts" showed 65 peanut butter recipes. The
  // negator was not matched, the dish word was, and the reader was handed the
  // opposite of what they asked for.
  assert.deepEqual(interpret("no peanuts").dishes, []);
  assert.deepEqual(interpret("no peanuts").excludedDishes, ["peanut butter"]);
  assert.deepEqual(interpret("no brownies").excludedDishes, ["brownie"]);
});

test("the words people use to rule something out", () => {
  // "without" and "minus" were not negators, so "without peanut butter"
  // selected peanut butter.
  for (const q of [
    "without peanut butter",
    "minus the peanut butter",
    "skip peanut butter",
    "avoid peanut butter",
  ]) {
    assert.deepEqual(interpret(q).excludedDishes, ["peanut butter"], q);
    assert.deepEqual(interpret(q).dishes, [], q);
  }
});

test("an article between the negator and its target", () => {
  // "minus the brownies" and "no more scones" both slipped through, because
  // the filler list held adverbs but no articles.
  assert.deepEqual(interpret("minus the brownies").excludedDishes, ["brownie"]);
  assert.deepEqual(interpret("no more scones").excludedDishes, ["scone"]);
  assert.deepEqual(interpret("without any peanut butter").excludedDishes, ["peanut butter"]);
});

test("ruling a dish out is understood, not an empty query", () => {
  // It says less than a texture does and it is not nothing, so the page must
  // not answer it with the empty state.
  assert.equal(interpret("no peanuts").empty, false);
});

test("asking for a dish still asks for it", () => {
  assert.deepEqual(interpret("peanut butter").dishes, ["peanut butter"]);
  assert.deepEqual(interpret("peanut butter").excludedDishes, []);
  assert.deepEqual(interpret("chewy brownie").dishes, ["brownie"]);
});

// --- ingredients, read from the corpus rather than a list ----------------

test("an ingredient the corpus uses is understood", () => {
  // None of these is a texture, a dish or a preference. They work because the
  // recipes say them, not because anybody listed them here.
  assert.deepEqual(interpret("no coconut").excludedIngredients, ["coconut"]);
  assert.deepEqual(interpret("no raisins").excludedIngredients, ["raisins"]);
  assert.deepEqual(interpret("with pecans").wantedIngredients, ["pecans"]);
});

test("an ingredient the corpus never uses is not understood", () => {
  // And that is a different answer from not knowing the word: nothing here
  // uses quinoa, which is worth saying plainly.
  assert.deepEqual(interpret("no quinoa").excludedIngredients, []);
  assert.deepEqual(interpret("no quinoa").wantedIngredients, []);
  assert.ok(interpret("no quinoa").unrecognised.includes("quinoa"));
});

test("a negated ingredient is ruled out, not asked for", () => {
  const i = interpret("chewy no nuts");
  assert.deepEqual(i.excludedIngredients, ["nuts"]);
  assert.deepEqual(i.wantedIngredients, []);
  // And the texture still reads.
  assert.equal(i.textures.chewy, 1);
});

test("naming an ingredient is not an empty query", () => {
  assert.equal(interpret("no coconut").empty, false);
  // Not tahini: nine recipes use it, which is under the ten-recipe floor the
  // vocabulary is generated at, so it is deliberately not matched.
  assert.equal(interpret("pecans").empty, false);
});

test("scaffolding in an ingredient line is not an ingredient", () => {
  // "baking" is in 1,157 recipes and is never what somebody means alone --
  // ruling it out would empty the corpus.
  assert.equal(interpret("no baking").excludedIngredients.length, 0);
  assert.equal(interpret("no measuring").excludedIngredients.length, 0);
});

test("filler around a request is not reported as unread", () => {
  // "banana, nothing else" should not answer with "I don't know what nothing is".
  const i = interpret("banana nothing else");
  assert.deepEqual(i.wantedIngredients, ["banana"]);
  assert.deepEqual(i.unrecognised, []);
});

// --- reading a word the corpus nearly uses --------------------------------

test("singular finds plural and plural finds singular", () => {
  // The vocabulary holds whatever the recipes happened to write, and a reader
  // has no way to know which form was chosen.
  assert.equal(resolveIngredient("raisin"), "raisins");
  assert.equal(resolveIngredient("blueberry"), "blueberries");
  assert.equal(resolveIngredient("walnuts"), "walnuts");
});

test("a typo reads as the word it nearly is", () => {
  assert.equal(resolveIngredient("cocnut"), "coconut");
  assert.equal(resolveIngredient("cinamon"), "cinnamon");
  assert.equal(resolveIngredient("chocolat"), "chocolate");
});

test("an abbreviation reads as what it abbreviates", () => {
  assert.equal(resolveIngredient("choc"), "chocolate");
  assert.equal(resolveIngredient("pump"), "pumpkin");
  // Too short to mean one thing: ch is chocolate, cheese, cherries, cheddar.
  assert.equal(resolveIngredient("ch"), null);
  // Ambiguous even at four: butter, buttermilk and butterscotch disagree.
  assert.equal(resolveIngredient("butt"), null);
});

test("scaffolding is not abbreviated into an ingredient", () => {
  // "baking" is the head of baking powder and baking soda, which are different
  // things. Reading it as either would rule out 772 recipes on a word nobody
  // means alone.
  assert.equal(resolveIngredient("baking"), null);
  assert.equal(resolveIngredient("measuring"), null);
});

test("a flavour adjective is not an ingredient request", () => {
  // One edit from butter and a different thing: a reader asking for buttery
  // cookies is describing taste, not asking for what 1,194 recipes contain.
  assert.equal(resolveIngredient("buttery"), null);
  assert.equal(resolveIngredient("sugary"), null);
  assert.equal(resolveIngredient("nutty"), null);
});

test("a word the corpus has nothing like stays unread", () => {
  assert.equal(resolveIngredient("quinoa"), null);
  assert.equal(resolveIngredient("asdfgh"), null);
});

test("what it read differently is reported back", () => {
  const i = interpret("no cocnut");
  assert.deepEqual(i.excludedIngredients, ["coconut"]);
  assert.deepEqual(i.readIngredientsAs, [{ typed: "cocnut", meant: "coconut" }]);
});

// --- modifiers compose with any texture word ------------------------------

test("a comparative reduction ranks away, it does not weaken", () => {
  // The bug as reported: "less chewy" was read as chewy at full strength,
  // because "less" sat in the stop list and was thrown away -- the same
  // failure as "not cakey" and "no peanuts" in a third place.
  assert.deepEqual(interpret("less chewy").excluded, ["chewy"]);
  assert.equal(interpret("less chewy").textures.chewy, 0);
  assert.deepEqual(interpret("way less cakey").excluded, ["cakey"]);
  assert.deepEqual(interpret("lighter on the chew").excluded, ["chewy"]);
});

test("a dampener weakens without cancelling", () => {
  // "a bit chewy" is a request for some chew, which is a different thing from
  // asking for less of it than usual.
  assert.ok(interpret("a bit chewy").textures.chewy > 0);
  assert.ok(interpret("a bit chewy").textures.chewy < interpret("chewy").textures.chewy);
  assert.ok(interpret("barely crispy").textures.crispy < interpret("slightly crispy").textures.crispy);
});

test("the noun forms count as dampeners", () => {
  // "a touch crisp", "a hint of chew" -- the article and the preposition are
  // skipped so the modifier finds what it modifies.
  assert.ok(interpret("a touch crisp").textures.crispy > 0);
  assert.ok(interpret("a touch crisp").textures.crispy < 1);
  assert.ok(interpret("a hint of chew").textures.chewy > 0);
  assert.ok(interpret("a hint of chew").textures.chewy < 1);
});

test("an intensifier still strengthens", () => {
  assert.equal(interpret("super chewy").textures.chewy, 1);
  assert.ok(interpret("extra crispy").textures.crispy >= interpret("crispy").textures.crispy);
});

test("the modifier is shown back with what it modified", () => {
  // So a wrong read is visible: "less chewy", not "chewy".
  assert.deepEqual(interpret("less chewy").understood, ["less chewy"]);
  assert.deepEqual(interpret("barely crispy").understood, ["barely crispy"]);
});

test("a taste word is not answered with an ingredient", () => {
  // "very bitter" came back "preferring the ones with bittersweet", then as
  // butter -- bitter is a proper prefix of one and one edit from the other.
  // The app has three textures and no flavour axis, so the honest answer is
  // that it does not know, not a confident substitution.
  for (const w of ["bitter", "savory", "rich", "mild", "tasty"]) {
    assert.equal(resolveIngredient(w), null, w);
  }
  assert.deepEqual(interpret("very bitter").wantedIngredients, []);
  assert.ok(interpret("very bitter").unrecognised.includes("bitter"));
});

test("the ingredients that contain a taste word still resolve", () => {
  // "sweet" is in the vocabulary from sweetened condensed milk and semi-sweet
  // chocolate, which is why the taste check runs before the exact lookup and
  // not after -- but the compounds themselves are real ingredients.
  assert.equal(resolveIngredient("sweetened"), "sweetened");
  assert.equal(resolveIngredient("semi-sweet"), "semi-sweet");
});

test("an abbreviation is short; a word is not", () => {
  // Four or five letters is a truncation somebody typed to save time. Six is
  // usually the word they meant.
  assert.equal(resolveIngredient("choc"), "chocolate");
  assert.equal(resolveIngredient("blueb"), "blueberries");
  assert.equal(resolveIngredient("bitter"), null);
});

test("the tastes the corpus can answer are scored", () => {
  // Salt and sugar per unit flour are both measured, so these two are ranked
  // on rather than set aside.
  assert.equal(interpret("salty").tastes.salty, 1);
  assert.equal(interpret("sweet").tastes.sweet, 1);
  // Modifiers compose over them like any other axis.
  assert.ok(interpret("a bit salty").tastes.salty < 1);
  assert.ok(interpret("a bit salty").tastes.salty > 0);
  assert.deepEqual(interpret("less sweet").refusedTastes, ["sweet"]);
  // A taste alongside a texture costs the texture nothing.
  assert.equal(interpret("salty chewy").textures.chewy, 1);
  // The ingredient is still an ingredient.
  assert.deepEqual(interpret("no salt").excludedIngredients, ["salt"]);
});

test("a descriptor it cannot act on stays unread, with no list naming it", () => {
  /**
   * This is the test that replaced a list of flavour words.
   *
   * None of these is enumerated anywhere. They stay unread because of two
   * structural rules: an -y adjective whose stem is an ingredient is a claim
   * about taste, and an edit-distance match has to change the word's length,
   * because a typo drops a letter where a different word swaps one. "bitter"
   * is one substitution from butter and "spicy" one from spice, and both were
   * resolving before that rule existed.
   */
  for (const w of [
    "bitter", "spicy", "savory", "tangy", "bland", "rich", "tasty",
    "smoky", "zesty", "fruity", "nutty", "earthy", "floral",
  ]) {
    assert.equal(resolveIngredient(w), null, w);
  }
});

test("a descriptor that is also a real ingredient word stays ambiguous", () => {
  /**
   * The honest limit of doing this structurally.
   *
   * "sour" is in 126 recipes -- every one of them writing "sour cream" -- so
   * nothing about the string says it is an adjective rather than a thing. It
   * resolves, and a reader asking for sour gets recipes with sour cream in
   * them, which may or may not be what they meant.
   *
   * Separating the two needs to know that sour modifies cream rather than
   * being an ingredient beside it, and that is part-of-speech information this
   * app has no source for. The alternative was a hand-written list of flavour
   * words, which would have caught sour and missed whatever came next -- so
   * this is the trade, recorded rather than hidden, and the page does show
   * what it read so the reader can see it.
   */
  assert.equal(resolveIngredient("sour"), "sour");
  // "sharp" is the same case, from sharp cheddar.
  assert.equal(resolveIngredient("sharp"), "sharp");
});
