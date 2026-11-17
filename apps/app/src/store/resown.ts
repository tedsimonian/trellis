import type { CalendarDay } from '@trellis/domain';
import { plantingAfterResowing } from '@trellis/task-engine';

import type { WireSeededSeason } from '../model/wire-season';
import { standingAnswers, type AnswerLog } from '../model/answer-log';
import { withPlantingsMapped, withSpacesMapped } from '../model/unchanged';

export interface Resowing {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly on: CalendarDay;
  readonly at: number;
}

export function resowingsFrom(log: AnswerLog): readonly Resowing[] {
  return standingAnswers(log).flatMap((record, at) =>
    record.answer === 'not-yet' && record.sowAgain !== undefined
      ? [{ ...record.sowAgain, on: record.answeredOn, at }]
      : [],
  );
}

export function resowingPositions(log: AnswerLog): ReadonlyMap<string, number> {
  return new Map(resowingsFrom(log).map((resowing) => [resowing.plantingId, resowing.at]));
}

export function withResowings(
  wire: WireSeededSeason,
  resowings: readonly Resowing[],
): WireSeededSeason {
  return resowings.reduce<WireSeededSeason>(
    (carried, resowing) =>
      withSpacesMapped(carried, (space) => {
        if (space.id !== resowing.spaceId) return space;
        return withPlantingsMapped(space, (planting) => {
          const crop = carried.crops[planting.crop_slug];
          return planting.id === resowing.plantingId && crop !== undefined
            ? plantingAfterResowing(crop, planting, resowing.on)
            : planting;
        });
      }),
    wire,
  );
}
