import type { GardenSpace } from '@trellis/domain';

import { WHERE_THIS_BED_IS } from './copy';

/**
 * Which city a bed is in, as the one row of its own block that cannot be changed.
 *
 * `garden-space-settings.html` states it and states why it is read-only:
 * "Those last three stay as they are for as long as this bed does. A bed
 * somewhere else is a new bed." That is the other half of the captain's
 * decision of 24 August 2026: changing the city reaches a new bed and no bed
 * that already stands, so every bed says which city it is on its own screen and
 * none of them offers to move.
 *
 * A stated row is "the same row with the chevron and the press taken off", which
 * is what `PickRow` already draws for a row with no handler: a mark that
 * promises a destination is drawn only where the destination exists. It is never
 * greyed out, because nothing here is shut.
 */

/** A row that states something and leads nowhere. */
export interface StatedRow {
  /** What it says, which is the row's own heading. */
  readonly label: string;
  /** What that fact is, under it. */
  readonly caption: string;
}

/**
 * The city row a space draws.
 *
 * The space's own location and never the account's city: a bed keeps the city it
 * was created with, and this row is what says so.
 *
 * @param space - The space being drawn.
 * @returns The row.
 */
export function cityRow(space: GardenSpace): StatedRow {
  return { label: space.location.label, caption: WHERE_THIS_BED_IS };
}
