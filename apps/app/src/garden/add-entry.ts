import type { SpaceRung } from './scale';

/**
 * Where a gardener starts adding a space, which is the one part of this flow
 * the design system does not settle.
 *
 * `garden-plot.html` puts the way in on the carousel and says so twice: "'Add a
 * space' is the last card in the carousel, and it opens the same flow
 * onboarding runs", and "the carousel is where this starts, so it is where the
 * count is set". `garden-scale.html`'s ladder then gives a garden of one space
 * no carousel at all: "Nothing. There is no switcher."
 *
 * Both are right about what they are about. The ladder's column is about
 * switching between spaces, and at one space there is nothing to switch
 * between; adding one is a different job that happens to live on the same row.
 * The result is that a gardener who has just finished setting up, and therefore
 * has exactly one space, can never reach the flow. That gap is with the captain
 * rather than closed here, and this is the one place it is decided.
 *
 * Four ways it can go, and only the first is a change to this file:
 *
 * - Draw the add card on its own under the plot at one space, with no space
 *   card beside it, and let the carousel take over at two. The system's own
 *   card in the system's own slot, and no new component. Flip the constant.
 * - Run the carousel from one space upward, which draws a card for the space
 *   already on screen. `garden/screen.ts` would build a carousel at the single
 *   rung, and the ladder rules that furniture out in as many words.
 * - Point the You screen's "Add, rename or archive a space" row at the flow
 *   rather than at the Garden tab. `navigation.tsx` and `you-screen.tsx`, and
 *   it contradicts the sentence about where the count is set.
 * - Leave it as it is and accept that the flow is unreachable at one space.
 */

/**
 * Whether the add card is drawn for a garden that holds one space.
 *
 * False until the captain answers, which is the state the design system is
 * actually in rather than a guess dressed as a default: at one space the system
 * draws no row under the plot at all.
 */
const ADD_CARD_AT_ONE_SPACE = false;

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
