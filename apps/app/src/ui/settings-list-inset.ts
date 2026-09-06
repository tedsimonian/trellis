import { tokens } from '@trellis/design-tokens';

/**
 * How far a list of settings rows stands from the edge of the container it is
 * drawn in.
 *
 * Two figures rather than one, because the four screens that draw these rows sit
 * in two frames. The You tab and the Account screen behind it are lists in their
 * own right and pad themselves the card's own `0 12px 16px`; a bed's own
 * settings and a container's are lists inside `PushedScreen`, which pads its
 * body the gutter every pushed screen keeps.
 *
 * A module of its own rather than a figure inside each drawing, for the reason
 * `./pick-row-inset` is one: `every-settings-row-fits-one-line.test.ts` measures
 * every name and every heading those four screens draw against a track these
 * two figures decide, and a `.tsx` file reaching React Native cannot be read by
 * the pure test project at all. So the drawings import these and the claim is
 * made where it can be checked.
 *
 * Restating them in that guard is what this replaces, and the restatement was
 * already wrong: one track measured every row against the wider of the two, so
 * a row on a bed's settings and a row on a container's were each allowed 16dp
 * more than either really gets.
 */

/**
 * What the You tab and the Account screen pad their own list at each edge, in dp.
 *
 * The card pads the scroll `0 12px 16px`, so the rows sit closer to the edge
 * than the screen gutter puts anything else: a full-width list is what makes
 * each row a target rather than a card.
 */
export const SETTINGS_LIST_INSET = tokens.space.sm;

/**
 * What a list inside `PushedScreen` gets at each edge instead, in dp.
 *
 * The screen gutter, which is what that frame pads every body it draws at, list
 * or not. So a bed's own settings and a container's are inset by the screen
 * rather than by the list, and their rows have that much less room for words
 * than the same row on the You tab has.
 */
export const PUSHED_LIST_INSET = tokens.layout.screenGutter;
