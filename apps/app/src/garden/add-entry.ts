import type { SpaceRung } from './scale';

/**
 * Where a gardener starts adding a space, on the one shape of the tab that is
 * not the overview.
 *
 * There are two shapes of this tab and each carries its own way in. The
 * overview carries the card that adds a space among the cards that open one,
 * and the space carries the row under it. They are never drawn together, so
 * neither may lean on the other: reading one as the only way in is what froze a
 * garden of four spaces at four, when the tab started opening on the overview,
 * the row went with the space it sat under, and the way in went with the row.
 * The flow behind it went on working and nothing on the phone could reach it.
 * `screen.test.ts` holds the invariant that matters rather than a rule per rung:
 * at every space count the tab draws one of the two shapes, and each shape
 * carries its own way in.
 *
 * **The row is the add control alone as of 11 September 2026.** It carried a
 * control per space as well until then, which is how a gardener switched
 * between two or three of them, and the captain's playtest of that day replaced
 * that with the overview: the Garden tab opens on a card per space at every
 * count above one. So a garden that draws this row has exactly one space, there
 * is nothing to switch to, and what is left of the row is the way in to
 * describing a second.
 *
 * The captain settled the count it is drawn from on 13 August 2026 and that is
 * unchanged: the row is drawn from one space up. `garden-plot.html` states the
 * rule, "A gardener who has just finished setting up has exactly one space, so a
 * way in that begins at two is no way in at all", and `garden-scale.html`'s
 * ladder answers for one space with "The space. It is the garden, with the add
 * card alone in the row under it".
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
 * Whether the space the tab opens on carries the row that adds another.
 *
 * True on the one rung that opens on a space, which is a garden of one. The two
 * that open on the overview answer false, because the overview draws the add
 * card among its own and a second offer of it on the space behind would be two
 * ways in to one flow.
 *
 * @param rung - Which rung of the ladder the garden sits on.
 * @returns True where the row is drawn.
 */
export function drawsAddSpaceRow(rung: SpaceRung): boolean {
  return rung === 'single' && ADD_CARD_AT_ONE_SPACE;
}
