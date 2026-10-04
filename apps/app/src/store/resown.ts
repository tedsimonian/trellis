import type { CalendarDay, TaskCandidate } from '@trellis/domain';
import { plantingAfterResowing, stageObservedBy } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';
import {
  standingAnswers,
  type AnswerLog,
  type AnswerRecord,
  type NotYet,
} from '../model/answer-log';
import { candidatesById, type Season } from '../model/season';

export interface Resowing {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly on: CalendarDay;
  readonly at: number;
}

function resowingBehind(candidate: TaskCandidate, record: NotYet, at: number): Resowing | null {
  const plantingId = candidate.planting_id;
  if (plantingId === null || stageObservedBy(candidate.template_id) !== 'germinated') return null;
  return { spaceId: candidate.garden_space_id, plantingId, on: record.answeredOn, at };
}

function saidSowAgain(record: AnswerRecord): record is NotYet {
  return record.answer === 'not-yet' && record.sowAgain === true;
}

export function resowingsFrom(season: Season, log: AnswerLog): readonly Resowing[] {
  const byId = candidatesById(season);
  return standingAnswers(log).flatMap((record, at) => {
    if (!saidSowAgain(record)) return [];
    const candidate = byId.get(record.taskId);
    const resowing = candidate === undefined ? null : resowingBehind(candidate, record, at);
    return resowing === null ? [] : [resowing];
  });
}

export function resowingPositions(season: Season, log: AnswerLog): ReadonlyMap<string, number> {
  return new Map(resowingsFrom(season, log).map((resowing) => [resowing.plantingId, resowing.at]));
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
