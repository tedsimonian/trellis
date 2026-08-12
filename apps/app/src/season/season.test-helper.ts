import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace } from '@trellis/domain';

import { SEEDED_SPACE } from '../garden/garden.test-helper';
import { SEEDED_SEASON } from '../generated/seeded-season';

/**
 * A garden that has grown, built out of the one the app already carries.
 *
 * Two files rebuild a plan and both need the same second bed: the module that
 * does the rebuilding, and the store that holds what it produced. One fixture
 * rather than two, because two would drift and the second would quietly stop
 * being the case the first proves.
 */

/** The identity the second bed is given, which every per-space count is made on. */
export const SECOND_BED = 'space-second';

/**
 * A second bed, which is the seeded one again under its own identities.
 *
 * A copy rather than something hand-built, because the point of the fixture is
 * that the two beds want the same work at the same time: that is what makes one
 * shared week visible. Every id is rewritten, because a duplicate planting id
 * would let one bed's open task suppress the other's candidate and the run would
 * be measuring the wrong thing.
 *
 * @returns The bed.
 */
export function secondBed(): GardenSpace {
  return {
    ...SEEDED_SPACE,
    id: SECOND_BED,
    name: 'The second bed',
    containers: SEEDED_SPACE.containers.map((container) => ({
      ...container,
      id: `${SECOND_BED}-${container.id}`,
    })),
    plantings: SEEDED_SPACE.plantings.map((planting) => ({
      ...planting,
      id: `${SECOND_BED}-${planting.id}`,
      container_id: `${SECOND_BED}-${planting.container_id}`,
    })),
  };
}

/** Every crop either bed plants, which is the same set because it is the same bed. */
export function seededCrops(): ReadonlyMap<string, CropRecord> {
  return new Map(Object.entries(SEEDED_SEASON.crops));
}

/**
 * A date out of the committed season, derived rather than typed.
 *
 * The seeded season moves whenever its three source files move, and a date
 * written here would go stale silently: a `today` outside the season plans
 * nothing at all and every count that reads it would agree with itself at zero.
 *
 * @param index - Which of the season's days.
 * @returns Its calendar date.
 * @throws {Error} When the season is too short to have one.
 */
export function dayAt(index: number): string {
  const day = SEEDED_SEASON.days[index];
  if (day === undefined) throw new Error('The seeded season is too short for these tests.');
  return day.date;
}

/**
 * The band every rebuilt plan in these tests is built under.
 *
 * The widest one, and it has to be. Under the two tighter bands the seeded bed
 * already wants more than the week holds, so the cap is spent in the first day
 * or two and a second bed finds nothing left to take: the plan cannot move
 * because it never had slack in it. `hour_plus` is the band where a week holds
 * more than one bed's opening days, which is where a second bed costs the first
 * one its own work. See `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET`.
 */
export const REPLAN_BUDGET = 'hour_plus';
