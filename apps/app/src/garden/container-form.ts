import type { ContainerKind } from '@trellis/domain';

/**
 * How a container is looked at, which is what a chip's own glyph is chosen from.
 *
 * A chip carries the leaf glyph for a plant standing in a bed and the pot glyph
 * for one standing in a pot, which is what the design system draws in
 * `garden-plot.html`: lettuce in the raised beds takes the leaf, the two tomatoes
 * in their pots take the pot. It was one fact two surfaces read until 3 September
 * 2026, and the drawing that read the other half of it went that day; it stays
 * here rather than in the component that draws the glyph, for the reason
 * `MARK_BY_STATE` does, which is that a shape carrying meaning is a decision.
 */

/** How the shape of a container is drawn: flat from above, or side on. */
export type ContainerForm = 'bed' | 'pot';

/**
 * Which of the two forms each kind of container is.
 *
 * A bed, a bag, a tray and open ground are seen from above: a rectangle of soil
 * with the plants standing in it. A pot is seen from the side, because that is
 * the only way its depth is visible, and its plants stand on the rim.
 */
export const FORM_BY_KIND: Readonly<Record<ContainerKind, ContainerForm>> = {
  ground: 'bed',
  raised_bed: 'bed',
  grow_bag: 'bed',
  windowsill_tray: 'bed',
  pot: 'pot',
  plastic_container: 'pot',
};
