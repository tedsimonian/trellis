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
 * Until 2026-08-14 the plant list built its first group out of the fitting
 * crops alone, so a crop chosen with "Grow it anyway" was never in it: the
 * press added the crop, closed the list, and left the gardener on a shortlist
 * that could not draw it either. Late in the season, when every crop struggles
 * and the shortlist offers nothing, the only trace of the choice was the count
 * on the button at the foot of the screen.
 */

/** The three groups the plant list draws, with every curated crop in exactly one. */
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
 * The shortlist's own order first, because those are the rows step 7 put in
 * front of them, then the rest of the fitting crops and the struggling ones in
 * the plant list's own order, which is by name.
 *
 * **Taking the offered row first settles the words as well as the order.** The
 * plant-list card asks that a ticked crop keep "the same sentence the shortlist
 * gave. Never reworded, or it reads as a different crop", and since 22 August
 * 2026 the two rows differ: `shortlistFor` drops the sowing sentence from the
 * fitting group and keeps it on the offered row. A ticked crop is one the
 * product will sow, so the wait is real and the row that states it is the one to
 * carry across.
 *
 * **That only reaches a crop the shortlist offered, and as of 21 August 2026 it
 * is no longer the only crop that can be ticked.** The fitting group carries a
 * control now, so a crop that was never offered can be ticked off the long list
 * and arrives here with the fitting row's own words, which say nothing about
 * when it will be sown. Both melons are the case that costs something; see
 * `leftOffReason` in `shortlist.ts`, where the sentence was dropped, and
 * `docs/design-requests/2026-08-21-a-fitting-crop-a-gardener-can-take.md`, which
 * is where the question is filed. Nothing is inferred here in the meantime: a
 * sentence this module invented would be a second wording to keep true.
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
 * The plant list's three groups.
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
 * The ticked crops the shortlist did not offer, which step 7 carries in.
 *
 * A crop chosen behind the escape route is still the gardener's choice, and the
 * screen that counts those choices on its own button has to be able to show
 * them. Without this, a gardener who grew something anyway landed back on a
 * shortlist that said nothing about it.
 *
 * @param shortlist - The narrowing.
 * @param picks - The slugs the gardener has ticked.
 * @returns The rows step 7 draws under the ones it offered.
 */
export function carriedTicks(
  shortlist: Shortlist,
  picks: readonly string[],
): readonly ShortlistRow[] {
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  return tickedRows(shortlist, picks).filter((row) => !offered.has(row.crop.slug));
}
