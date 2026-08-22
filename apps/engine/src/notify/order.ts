/**
 * Picking one thing out of many, in a stated order.
 *
 * The digest names one job and the interrupt names one job, and both have to
 * name the same one twice in a row: two passes over one garden that composed
 * different messages would be a product that changes its mind for no reason a
 * gardener could see. So the choice is a total order with the identity at the
 * bottom of it rather than a reduction that keeps whichever it met first.
 */

/**
 * The first item in a comparator's own order, or null where there are none.
 *
 * @param items - What to choose from.
 * @param compare - The order, least first.
 * @returns The first, or null.
 */
export function firstBy<TItem>(
  items: readonly TItem[],
  compare: (left: TItem, right: TItem) => number,
): TItem | null {
  return [...items].sort(compare)[0] ?? null;
}
