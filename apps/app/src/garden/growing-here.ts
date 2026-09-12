import type { GardenSpace } from '@trellis/domain';

import type { PlantGroup } from './group';
import { containerNameUnder } from './naming';
import type { PlantRow } from './screen';

/**
 * What is already growing in the bed a plant is being added to.
 *
 * The add-a-plant view drew this as a wrapped row of filled pills with nothing
 * over it saying what they were, and the captain played it on 11 September 2026:
 * "Highlight the section more with what is currently growing more, right now it
 * is hard to read and even recognize it is what is currently growing. Also make
 * the items clickable and have them bring you to the correct plant view."
 *
 * So it is the same card the Garden tab already draws for the same question, and
 * this is the one place the two are joined. Nothing is derived here that is
 * decided elsewhere: `plantGroups` has already said what each plant is and what
 * it is called, and `containerNameUnder` is the one place where a plant stands
 * is decided, so the bed's own list and this one cannot come to disagree about
 * the same plant.
 *
 * **Neither trailing slot is filled**, and that is a fact about this screen
 * rather than a figure that was unavailable. A card on the Garden tab says what
 * the plant is asking for today or when it will next want something, because a
 * gardener reading that list is deciding where to walk; a gardener on this
 * screen is choosing what else to plant, so what the bed is asking for is
 * another screen's question. `TrailingWord` already draws nothing at all for
 * that pair, so nothing had to be added for it.
 *
 * @param space - The bed, which is what names the container a plant stands in.
 * @param groups - Its plants, in the order they were planted.
 * @returns One row per plant.
 */
export function growingHere(
  space: GardenSpace,
  groups: readonly PlantGroup[],
): readonly PlantRow[] {
  return groups.map((group) => ({
    plantingId: group.plantingId,
    label: group.label,
    count: group.shownCount,
    where: containerNameUnder(space, group.containerId),
    need: null,
    next: null,
  }));
}
