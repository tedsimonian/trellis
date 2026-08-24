import { bedGrowingAreaCm2, type Container } from '@trellis/domain';

import type { CropRecord } from '@trellis/crop-schema/pure';

/**
 * How many plants of one crop a container holds.
 *
 * The count was the constant 1 on every planting this product created, on both
 * flows that create one, which is why a raised bed with room for a hundred
 * radishes was handed one seed job reading "Enough for 1 plant". The captain
 * settled it on 24 August 2026: "Plant count. Today it is the constant 1, which
 * is why a bed holding about a hundred and four plants is offered seed for one.
 * It is computed from the container's own dimensions and the crop's published
 * spacing. Nothing here is typed in by hand."
 *
 * ---------------------------------------------------------------------------
 * The two figures, and where each comes from.
 * ---------------------------------------------------------------------------
 *
 * **The container's own dimensions** reach this as `bedGrowingAreaCm2`, which
 * divides the volume onboarding wrote for a bed by the depth it wrote it from.
 * That is exact rather than approximate: the volume *is* the length by the width
 * by the depth, so the division gives back the length by the width. See that
 * function for why no other kind of container has an area to read.
 *
 * **The crop's published spacing** is `sowing.spacing_in_row_cm`, read at its
 * `max` end. That is not a choice made here: `.max` is already the one spacing
 * figure this product ever states to a gardener, on all three cards that state
 * one. `sowDirectCopy` fills the sowing card's `spacing` slot from it,
 * `pushThin` fills the thinning card's from it, and `pushTransplant` fills the
 * planting-out card's from it, each in `generate.ts`. A count derived from any
 * other end of that range would be the product handing out seed for a density it
 * then tells the gardener not to sow at.
 *
 * The schema calls the field "how far apart the plants stand once they are
 * established", and the design system's container spec card draws it as
 * "Spacing ... between plants". A plant standing that far from its neighbour
 * occupies a square of that side, so the number that fits an area is the area
 * over that square. This is the reading the captain's decision asks for, and it
 * supersedes the note of 18 August 2026 that accepted silence here on the ground
 * that a footprint needs a curated gap between rows as well as along one. A home
 * raised bed is not a row-cropped field: the published figure is the gap to the
 * next plant, in whichever direction the next plant is.
 *
 * ---------------------------------------------------------------------------
 * What a container holding more than one crop does.
 * ---------------------------------------------------------------------------
 *
 * Onboarding puts every crop the gardener ticked into the one container it just
 * described, so a bed of three crops would be counted three times over if each
 * planting claimed the whole of it. The area is therefore shared between the
 * plantings that stand in it, equally, because nothing either record states says
 * which crop should have more of the bed and dividing it any other way would be
 * the product inventing a plan the gardener never gave. One planting alone gets
 * the whole container, which is the same rule with one term in it.
 *
 * ---------------------------------------------------------------------------
 * Where nothing can be read.
 * ---------------------------------------------------------------------------
 *
 * A pot, a bag or a tray states no area, and a record that publishes no standing
 * spacing states no footprint. Neither is a licence to invent one, so the answer
 * falls back to the container's own `quantity`: three grow bags hold three
 * tomatoes, one pot holds one plant. That is still read off the record rather
 * than typed in, it is what the container *is*, and it is never fewer than the
 * constant it replaces.
 */

/** Everything one count is derived from. */
export interface PlantCountInput {
  /** The container the planting stands in. */
  readonly container: Container;
  /**
   * The curated record of the crop being planted, or undefined where the
   * catalogue in hand has none.
   *
   * Undefined is a real answer rather than a caller's mistake: the app's own
   * catalogue is generated from `data/crops` and a garden can name a slug it no
   * longer holds. A crop with no record publishes no spacing, so it takes the
   * same fallback a record that publishes none takes.
   */
  readonly crop: CropRecord | undefined;
  /**
   * How many plantings share this container, this one included.
   *
   * One where the planting has the container to itself, which is also what a
   * caller that cannot answer should pass rather than nought: the share is a
   * divisor and the planting being counted is always one of the shares.
   */
  readonly sharing: number;
}

/**
 * The fewest plants any planting is ever created with.
 *
 * A planting exists because the gardener chose to grow the crop, so nought is
 * never the answer, and `plantingSchema` refuses it in any case. It is a floor
 * under a derived figure rather than a value anything starts from: it bites only
 * where the share of the bed is smaller than one plant of that crop needs, which
 * is a bed the gardener has over-subscribed rather than a count nobody computed.
 */
const FEWEST_PLANTS = 1;

/**
 * How many plants of this crop the container holds.
 *
 * @param input - The container, the crop and how many plantings share the container.
 * @returns The count, never below one.
 */
export function plantCountFor(input: PlantCountInput): number {
  const { container, crop, sharing } = input;
  const shares = Math.max(1, Math.trunc(sharing));
  const spacingCm = crop?.sowing.spacing_in_row_cm?.max;
  const areaCm2 = bedGrowingAreaCm2(container);
  if (spacingCm === undefined || spacingCm <= 0 || areaCm2 === null) {
    return Math.max(FEWEST_PLANTS, Math.floor(container.quantity / shares));
  }
  const share = areaCm2 / shares;
  return Math.max(FEWEST_PLANTS, Math.floor(share / (spacingCm * spacingCm)));
}
