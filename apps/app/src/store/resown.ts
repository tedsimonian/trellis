import type { CalendarDay } from '@trellis/domain';
import { plantingAfterResowing } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';
import { standingAnswers, type AnswerLog } from '../model/answer-log';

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
  return resowings.reduce<WireSeededSeason>((carried, resowing) => {
    const spaces = carried.spaces.map((space) => {
      if (space.id !== resowing.spaceId) return space;
      const plantings = space.plantings.map((planting) => {
        const crop = carried.crops[planting.crop_slug];
        return planting.id === resowing.plantingId && crop !== undefined
          ? plantingAfterResowing(crop, planting, resowing.on)
          : planting;
      });
      return plantings.every((planting, at) => planting === space.plantings[at])
        ? space
        : { ...space, plantings };
    });
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
