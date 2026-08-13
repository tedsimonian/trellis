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
 * from one space, and it is the whole of the way in ... A gardener who has just
 * finished setting up has exactly one space, so a way in that begins at two is
 * no way in at all." `garden-scale.html`'s ladder answers for one space with
 * "The space. It is the garden, with the add card alone in the row under it",
 * and keeps "Nothing. There is no switcher." beside it, because switching and
 * adding are two jobs sharing one row and only switching needs a second space.
 *
 * That is why this file holds two rules rather than one: whether the row is
 * drawn, and whether it carries a card per space. They part at exactly one
 * count.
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
 * Whether the row under the plot is drawn, and therefore whether the way into
 * adding a space exists on this screen.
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
