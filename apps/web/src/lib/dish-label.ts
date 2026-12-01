/**
 * A dish type as a label rather than as a database value.
 *
 * Stored lowercase ("muffin", "chocolate chip") because that is how the parser
 * matches it. Shown that way it sat in a line of mixed cases -- "muffin ·
 * Tessa Arias · 4.5★ · makes 12" -- where the only capitalised word was the one
 * that had to be, and the rest looked unconsidered rather than deliberate.
 *
 * Every word, to match the kind headings on the browse page, which have been
 * rendering "Chocolate Chip" with a capitalize class since they were added. One
 * convention for the same noun in both places.
 *
 * Here rather than inline because five surfaces print this line -- the
 * recommendation, the runners-up, the browse tiles, the saved rows and the
 * detail panel -- and five copies of a formatting rule is five chances for it
 * to drift.
 */
export function dishLabel(dish: string | null | undefined): string {
  if (!dish) return "";
  return dish.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}
