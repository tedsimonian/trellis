import { tokens } from '@trellis/design-tokens';

/**
 * How far the You tab's list of settings rows stands from the edge of the
 * container it is drawn in, and the Account screen's behind it.
 *
 * One figure rather than two, because those two screens are the ones that pad
 * themselves: each is a list in its own right and each takes the card's own
 * `0 12px 16px`. A bed's own settings and a container's are lists inside
 * `PushedScreen`, so what insets them is that frame's own gutter, which is
 * `PUSHED_LISTED_BODY_INSET` in `./pushed-listed-body-inset` and is named there
 * for what it really governs. It was held here until 6 September 2026, under a
 * name saying settings about a figure that decides the inset of every listed
 * body that frame draws, four of whose screens are not settings at all.
 *
 * A module of its own rather than a figure inside each drawing, for the reason
 * `./pick-row-inset` is one: `every-settings-row-fits-one-line.test.ts` measures
 * every name and every heading these two screens draw against a track this
 * figure decides, and a `.tsx` file reaching React Native cannot be read by the
 * pure test project at all. So the drawings import it and the claim is made
 * where it can be checked.
 *
 * Restating the two figures in that guard is what this replaces, and the
 * restatement was already wrong: one track measured every row against the wider
 * of the two frames, so a row on a bed's settings and a row on a container's
 * were each allowed 16dp more than either really gets.
 */

/**
 * What the You tab and the Account screen pad their own list at each edge, in dp.
 *
 * The card pads the scroll `0 12px 16px`, so the rows sit closer to the edge
 * than the screen gutter puts anything else: a full-width list is what makes
 * each row a target rather than a card.
 */
export const SETTINGS_LIST_INSET = tokens.space.sm;
