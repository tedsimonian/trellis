import type { Shortlist, ShortlistRow } from './shortlist';

/**
 * What the gardener has ticked, wherever they ticked it.
 *
 * The narrowing in `shortlist.ts` sorts every curated crop into three places:
 * the few it offers, the ones that fit and were left off, and the ones that
 * will struggle here. What it cannot know is which of them the gardener has
 * chosen, because that is not a fact about the place. So the grouping by tick
 * lives here, and both screens that draw a crop read it from one function
 * rather than each filtering the same lists their own way.
 *
 * `scenario-plant-list.html` states the rule this file keeps, in the table of
 * its three groups: **Already ticked** holds "whatever the gardener ticked",
 * carrying "the same sentence the shortlist gave. Never reworded, or it reads
 * as a different crop". The card's own arithmetic says the same thing twice
 * over: "two ticked, thirty-one fitting and seven struggling comes to forty",
 * so a ticked crop leaves the group it came from rather than being counted in
 * both.
 *
 * The plant list read this until 11 September 2026, when it became the
 * catalogue and took to grouping by the status on each card; the list of what is
 * already growing in a container is the reader left, and `shortlistRows` beside
 * it is the shortlist's.
 *
 * Until 2026-08-14 the plant list built its first group out of the fitting
 * crops alone, so a crop chosen with "Grow it anyway" was never in it: the
 * press added the crop, closed the list, and left the gardener on a shortlist
 * that could not draw it either. Late in the season, when every crop struggles
 * and the shortlist offers nothing, the only trace of the choice was the count
 * on the button at the foot of the screen.
 */

/** The three groups, with every curated crop in exactly one. */
export interface PlantListGroups {
  /** Whatever the gardener has ticked, from either of the other two groups. */
  readonly ticked: readonly ShortlistRow[];
  /** Every crop that grows here and is not ticked. */
  readonly fits: readonly ShortlistRow[];
  /** Every crop that will struggle here and is not ticked. */
  readonly struggles: readonly ShortlistRow[];
}

/**
 * Every curated crop once, in the order the gardener meets it.
 *
 * The shortlist's own order first, because those are the rows the product put
 * in front of them, then the rest of the fitting crops and the struggling ones
 * in the plant list's own order, which is by name.
 *
 * **Taking the offered row first settles the order rather than the words**, and
 * that is true again from 24 August 2026. The plant-list card asks that a ticked
 * crop keep "the same sentence the shortlist gave. Never reworded, or it reads
 * as a different crop", and `shortlistFor` gives an offered crop the identical
 * sentence in both lists, so which of the two rows this reaches for cannot
 * change what the gardener reads. For two days in August it could: the sowing
 * sentence was on the offered row and not on the fitting one.
 *
 * **A crop the shortlist never offered can be ticked too, since 21 August 2026**,
 * because the fitting group carries a control of its own. Such a crop arrives on
 * the fitting row's own words; see `leftOffReason` in `shortlist.ts`, which also
 * says why no surface has drawn those words since 11 September 2026. Nothing is
 * written here either way: a sentence this module composed would be a second
 * wording to keep true.
 *
 * @param shortlist - The narrowing.
 * @returns Every row, each crop once.
 */
function everyRow(shortlist: Shortlist): readonly ShortlistRow[] {
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  return [
    ...shortlist.offered,
    ...shortlist.fits.filter((row) => !offered.has(row.crop.slug)),
    ...shortlist.struggles,
  ];
}

/**
 * Every crop the gardener has ticked, on the row it was shown on.
 *
 * In the order they saw it rather than the order they pressed it, which is what
 * the plant-list card asks for. A tick on a crop that is not in this catalogue
 * draws nothing, which is what happens to a stored answer whose record has since
 * been withdrawn.
 *
 * @param shortlist - The narrowing.
 * @param picks - The slugs the gardener has ticked.
 * @returns The rows, in the order the screens draw them.
 */
export function tickedRows(
  shortlist: Shortlist,
  picks: readonly string[],
): readonly ShortlistRow[] {
  const ticked = new Set(picks);
  return everyRow(shortlist).filter((row) => ticked.has(row.crop.slug));
}

/**
 * The three groups, as the list of what is already growing draws them.
 *
 * @param shortlist - The narrowing.
 * @param picks - The slugs the gardener has ticked.
 * @returns The three groups.
 */
export function plantListGroups(shortlist: Shortlist, picks: readonly string[]): PlantListGroups {
  const ticked = new Set(picks);
  return {
    ticked: tickedRows(shortlist, picks),
    fits: shortlist.fits.filter((row) => !ticked.has(row.crop.slug)),
    struggles: shortlist.struggles.filter((row) => !ticked.has(row.crop.slug)),
  };
}

/**
 * Every row the shortlist screen draws, in the order it draws them.
 *
 * The crops the product offered, then the crops the gardener took off the whole
 * catalogue that it did not offer. A crop chosen off that catalogue is still the
 * gardener's choice, and the screen that counts those choices on its own button
 * has to be able to show them; without the second half, a gardener who grew
 * something anyway landed back on a shortlist that said nothing about it.
 *
 * **One list rather than two, since the captain's playtest of 11 September
 * 2026**: "Remove the 'Already ticked', instead on the list item, show a remove
 * icon, we will assume anything on that list is what they want to plant." The
 * crops carried in used to stand under a heading of their own, which said in
 * words what every row now says for itself by carrying the control that takes it
 * off. Nothing is pre-added by it: an offered row the gardener has not chosen
 * carries the control that adds it, which is the rule
 * `component-inputs.html` states for this control and which the primary's own
 * disabled state rests on.
 *
 * @param shortlist - The narrowing.
 * @param picks - The slugs the gardener has chosen.
 * @returns Every row the screen draws, each crop once.
 */
export function shortlistRows(
  shortlist: Shortlist,
  picks: readonly string[],
): readonly ShortlistRow[] {
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  const carried = tickedRows(shortlist, picks).filter((row) => !offered.has(row.crop.slug));
  return [...shortlist.offered, ...carried];
}
