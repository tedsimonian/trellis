import type { CropRecord } from '@trellis/crop-schema/pure';
import type { CalendarDay, ClimateCell, GardenSpace, Planting } from '@trellis/domain';

import { advancedPlanting } from '../stage.js';
import { endsAtTheAutumnFrost, hardFreezeToleranceOf, isAnAutumnNight } from './autumn-end.js';
import { killingLowC } from './frost-anchor.js';

export interface RecordedNight {
  readonly evening: CalendarDay;
  readonly low_c: number;
}

export type AskedForTheNight = 'protected' | 'last_picking' | 'nothing';

export interface NightToJudge {
  readonly night: RecordedNight;
  readonly climate: ClimateCell;
  readonly asked: AskedForTheNight;
}

export interface StandingPlanting {
  readonly space: GardenSpace;
  readonly crop: CropRecord;
  readonly planting: Planting;
}

const COLDEST_KILLING_LOW_C = killingLowC('very_hardy');

const COVER_HELPS_DOWN_TO_C = killingLowC('hardy');

/**
 * Gives the low that ends a tender or half-hardy plant beyond doubt. A gardener may have covered it
 * and not said so, so the night must be colder than a cloth holds off. Told to pick the plant and
 * let it go, they had no cover to put on. Out of autumn a wrong end silences the season just
 * starting, so only a night no cover holds off counts.
 */
function lowNoCoverHoldsOff({ night, climate, asked }: NightToJudge): number {
  if (!isAnAutumnNight(climate, night.evening)) return COLDEST_KILLING_LOW_C;
  return asked === 'last_picking' ? killingLowC('half_hardy') : COVER_HELPS_DOWN_TO_C;
}

function lowThatEnds(
  { space, crop, planting }: StandingPlanting,
  judged: NightToJudge,
): number | null {
  if (endsAtTheAutumnFrost(space, crop, planting)) return lowNoCoverHoldsOff(judged);
  const tolerance = hardFreezeToleranceOf(space, crop, planting);
  if (tolerance === null) return null;
  return Math.min(killingLowC(tolerance), lowNoCoverHoldsOff(judged));
}

/**
 * Reports whether a night that has passed ended an annual standing out in it. It reads the recorded
 * low and never the average frost date, and a night the gardener protected the plant through never
 * ends it.
 */
export function endedByARecordedNight(standing: StandingPlanting, judged: NightToJudge): boolean {
  if (judged.asked === 'protected') return false;
  const { crop, planting: before } = standing;
  const planting = advancedPlanting(crop, before, judged.night.evening);
  if (planting.current_stage_key === 'sown') return false;
  const low = lowThatEnds({ ...standing, planting }, judged);
  return low !== null && judged.night.low_c <= low;
}
