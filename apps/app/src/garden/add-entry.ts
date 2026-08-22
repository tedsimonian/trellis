import type { SpaceRung } from './scale';

/**
 * Where a gardener starts adding a space, which is the row under the plot.
 *
 * The two cards that describe this row once disagreed about the count it starts
 * at, and the captain settled it on 13 August 2026: the row is drawn from one
 * space up, holding the add card by itself until there is a second space to
 * switch to. Both cards now say so in the same words.
 *
 * `garden-plot.html` draws the specimen and states the rule: "The row is drawn
 * from one space, and it is the whole of the way in on this surface ... A
 * gardener who has just finished setting up has exactly one space, so a way in
 * that begins at two is no way in at all." `garden-scale.html`'s ladder answers
 * for one space with "The space. It is the garden, with the add card alone in
 * the row under it", and keeps "Nothing. There is no switcher." beside it,
 * because switching and adding are two jobs sharing one row and only switching
 * needs a second space.
 *
 * That is why this file holds two rules rather than one: whether the row is
 * drawn, and whether it carries a card per space. They part at exactly one
 * count.
 *
 * The row is not the only shape the way in takes, and reading it as the only
 * one is what froze a garden of four spaces at four. From four spaces up the
 * tab opens on the index instead of on a space, the row goes with the space it
 * sat under, and the way in went with the row: the screen that adds a space
 * still worked and nothing on the phone could reach it. The index carries the
 * way in itself, as the outlined control at the foot of its list, which is why
 * this file has no third rule keyed on the rung. The index and the space are
 * the two shapes of one tab and are never drawn together, so wherever the index
 * is the row is not, and a rung-keyed answer would be one value pretending to
 * be a decision. `screen.test.ts` holds the invariant that matters instead: at
 * every space count the tab draws one of the two shapes, and each shape carries
 * its own way in.
 */

/**
 * Whether the add card is drawn for a garden that holds one space.
 *
 * True, which is what the design system now draws. It stays a named constant
 * rather than being folded into the rule below, because it is the one figure
 * either card could move and this is where a reader looks for it.
 */
const ADD_CARD_AT_ONE_SPACE = true;

/**
 * Whether the row under the plot is drawn.
 *
 * On the two rungs that open on a space this is also whether the way into
 * adding one exists, because the row is where it is drawn. On the two that open
 * on the index it is not: the index draws its own control and this answers
 * false.
 *
 * @param rung - Which rung of the ladder the garden sits on.
 * @returns True where the row is drawn.
 */
export function drawsSpaceRow(rung: SpaceRung): boolean {
  if (rung === 'carousel') return true;
  return rung === 'single' && ADD_CARD_AT_ONE_SPACE;
}

/**
 * Whether the row carries a card for each space as well as the add card.
 *
 * A garden of one space is the space, so a card for the space already filling
 * the screen would be the furniture the ladder rules out. The row is then the
 * add card alone.
 *
 * @param rung - Which rung of the ladder the garden sits on.
 * @returns True where each space gets a card.
 */
export function drawsSpaceCards(rung: SpaceRung): boolean {
  return rung === 'carousel';
}
