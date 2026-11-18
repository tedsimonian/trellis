import {
  differenceInDays,
  parseIsoDate,
  type CalendarDay,
  type ClimateCell,
  type GrowingPlace,
  type Planting,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { sowingOutlookFor, type SowingContainers } from './sowing-outlook.js';
import { isStillBeingTold, standingOn } from '../stage.js';

const GERMINATED = 'germinated';

function waitingForShoots(crop: CropRecord, planting: Planting, on: CalendarDay): boolean {
  if (planting.source !== 'seed') return false;
  const { waitingOn, lastAssumed } = standingOn(crop, planting, on);
  if (isStillBeingTold(lastAssumed, on)) return lastAssumed.stageKey === GERMINATED;
  return waitingOn.kind === 'observation' && waitingOn.stageKey === GERMINATED;
}

function daysToExpectShoots(crop: CropRecord, planting: Planting): number {
  const standing = crop.stages.find((stage) => stage.stage_key === planting.current_stage_key);
  return standing?.typical_duration_days?.max ?? crop.sowing.germination_days.max;
}

export interface ResowingInput {
  readonly crop: CropRecord;
  readonly planting: Planting;
  readonly climate: ClimateCell;
  readonly place: GrowingPlace;
  readonly containers: SowingContainers;
  readonly on: CalendarDay;
}

export function sowAgainOffered(input: ResowingInput): boolean {
  const { crop, planting, on } = input;
  if (!waitingForShoots(crop, planting, on)) return false;
  const waited = differenceInDays(parseIsoDate(planting.stage_entered_on), parseIsoDate(on));
  if (waited <= daysToExpectShoots(crop, planting)) return false;
  const outlook = sowingOutlookFor(
    { crop, climate: input.climate, place: input.place },
    parseIsoDate(on),
    input.containers,
  );
  return outlook.kind === 'available' && outlook.opens === null;
}

export function plantingAfterResowing(
  crop: CropRecord,
  planting: Planting,
  said: CalendarDay,
): Planting {
  if (planting.stage_entered_on >= said) return planting;
  if (!waitingForShoots(crop, planting, said)) return planting;
  const unsown: Planting = {
    ...planting,
    status: 'planned',
    current_stage_key: 'sown',
    stage_entered_on: said,
  };
  delete unsown.started_on;
  delete unsown.look_said_not_yet;
  return unsown;
}
