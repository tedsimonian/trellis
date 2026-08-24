import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  parseIsoDate,
  type ClimateCell,
  type GardenSpace,
  type Planting,
  type UnitPreferences,
} from '@trellis/domain';

import { lengthIn } from '../onboarding/read-back';
import { struggleFor, type Struggle } from '../onboarding/shortlist';
import { containerNameFor, factsForSpace } from './add-planting';
import { PLANNED } from './stage';

/**
 * The crop the gardener was warned about and took anyway.
 *
 * `scenario-plant-list.html` states the whole of this in one line, under the
 * specimen that carries the control: "**Grow it anyway is a real control.**
 * Choosing it plants the crop and files the reason in the diary on the day it
 * was chosen, so when the frost takes it in October the diary already says why.
 * That is the product being honest twice rather than being right once."
 *
 * The first half of that has been true since the plant list was built and the
 * second half was never built at all, so the product warned a gardener once, on
 * a screen they left, and then said nothing about it again.
 *
 * **The reason is derived rather than carried, and nothing had to be plumbed for
 * it.** `struggleFor` is the same judgement the row was drawn from, and every
 * input it reads is a fact the season already carries on the device: the crop's
 * own record, the cell after the terrain guard, and the bed's exposure, depth,
 * sun and containers. So the entry says what the gardener read, word for word,
 * rather than a second sentence written about the same crop.
 *
 * **It speaks for a plant that is still only chosen.** The day a crop was
 * chosen is `plantings.stage_entered_on`, and that column stops meaning the day
 * it was chosen the moment the plant is sown and starts moving up the stage
 * spine. Filing an entry against a date that moves would walk it through the
 * book, so this stops where the date stops being true. Carrying the day the
 * gardener pressed the control would be a column and a migration, and it is
 * what the design card's own October example needs; see the pull request that
 * built this.
 */

/**
 * Why this plant was warned about when it was chosen, or null where it was not.
 *
 * @param planting - The planting, which carries the day it was chosen.
 * @param crop - Its curated record, absent where the catalogue has none.
 * @param space - The space it went into, which is the bed it was judged against.
 * @param climate - The cell being planned against, terrain guard already applied.
 * @param units - The gardener's own units, which every figure is written in.
 * @returns The struggle the row carried, or null.
 */
export function chosenAnyway(
  planting: Planting,
  crop: CropRecord | undefined,
  space: GardenSpace,
  climate: ClimateCell,
  units: UnitPreferences,
): Struggle | null {
  if (crop === undefined || planting.status !== PLANNED) return null;
  const chosenOn = parseIsoDate(planting.stage_entered_on);
  return struggleFor(
    crop,
    factsForSpace(space, climate, chosenOn),
    (centimetres) => lengthIn(centimetres, units),
    containerNameFor(space),
  );
}
