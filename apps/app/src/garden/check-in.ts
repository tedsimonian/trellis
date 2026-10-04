import {
  type CalendarDay,
  type GardenSpace,
  isContainerResting,
  isResting,
  type Planting,
  type StageKey,
} from '@trellis/domain';

import { checkInLead } from '../day/copy';
import type { AwayCheckIn } from '../model/away';
import type { Season } from '../model/season';
import type { PlantEnding } from '../model/what-goes';
import type { StageCorrection } from '../store/corrected';
import type { Ending } from '../store/ended';
import { everythingIsGone, resumeLead, type FreshPlace } from './copy';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
import { stageChoicesFor, type StageChoice } from './plant';

export type CheckInAnswer = 'growing' | 'harvested' | 'gone';

export interface CheckInRow {
  readonly plantingId: string;
  readonly name: string;
  readonly where: string | null;
  readonly stages: readonly StageChoice[];
}

export interface CheckInSpace {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly fresh: string;
  readonly rows: readonly CheckInRow[];
}

export interface CheckIn {
  readonly lead: string;
  readonly spaces: readonly CheckInSpace[];
}

export interface CheckInPick {
  readonly answer: CheckInAnswer;
  readonly stage: StageKey | null;
}

export type CheckInPicks = ReadonlyMap<string, CheckInPick>;

export interface CheckInChanges {
  readonly endings: readonly Ending[];
  readonly corrections: readonly StageCorrection[];
}

function stillUnfinished(space: GardenSpace, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  const container = space.containers.find((held) => held.id === planting.container_id);
  return container === undefined || !isContainerResting(container);
}

function freshPlace(space: GardenSpace): FreshPlace {
  const kinds = new Set(space.containers.map((container) => container.kind));
  if (kinds.size !== 1) return 'space';
  return kinds.has('plot') ? 'bed' : 'planters';
}

function checkInSpace(season: Season, space: GardenSpace, today: CalendarDay): CheckInSpace | null {
  const groups = plantGroups(space, season.crops, season.climate, today);
  const rows = space.plantings
    .filter((planting) => stillUnfinished(space, planting))
    .flatMap((planting): readonly CheckInRow[] => {
      const group = groupNamed(groups, planting.id);
      const crop = season.crops.get(planting.crop_slug);
      if (group === null || crop === undefined) return [];
      return [
        {
          plantingId: planting.id,
          name: group.label,
          where: containerStoodIn(space, planting.container_id),
          stages: stageChoicesFor(crop, planting, today),
        },
      ];
    });
  if (rows.length === 0) return null;
  return {
    spaceId: space.id,
    spaceName: space.name,
    fresh: everythingIsGone(freshPlace(space)),
    rows,
  };
}

export function awayCheckInFor(
  season: Season,
  away: AwayCheckIn | null,
  today: CalendarDay,
): CheckIn | null {
  if (away === null) return null;
  const spaces = season.spaces
    .filter((space) => !isResting(space))
    .flatMap((space) => checkInSpace(season, space, today) ?? []);
  return spaces.length === 0 ? null : { lead: checkInLead(away), spaces };
}

export function resumeCheckIn(season: Season, spaceId: string, today: CalendarDay): CheckIn | null {
  const space = season.spaces.find((held) => held.id === spaceId);
  if (space === undefined) return null;
  const asked = checkInSpace(season, space, today);
  return asked === null ? null : { lead: resumeLead(space.name), spaces: [asked] };
}

export function withAnswer(
  picks: CheckInPicks,
  plantingId: string,
  answer: CheckInAnswer,
): CheckInPicks {
  const next = new Map(picks);
  next.set(plantingId, { answer, stage: null });
  return next;
}

export function withStage(picks: CheckInPicks, plantingId: string, stage: StageKey): CheckInPicks {
  const next = new Map(picks);
  next.set(plantingId, { answer: 'growing', stage });
  return next;
}

export function withEverythingGone(picks: CheckInPicks, space: CheckInSpace): CheckInPicks {
  const next = new Map(picks);
  for (const row of space.rows) next.set(row.plantingId, { answer: 'gone', stage: null });
  return next;
}

const ENDING_OF_ANSWER: Readonly<Record<Exclude<CheckInAnswer, 'growing'>, PlantEnding>> = {
  harvested: 'finished',
  gone: 'died',
};

interface PlantWhere {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly on: CalendarDay;
}

function endingOf(where: PlantWhere, pick: CheckInPick | undefined): Ending | null {
  return pick === undefined || pick.answer === 'growing'
    ? null
    : { ...where, ending: ENDING_OF_ANSWER[pick.answer] };
}

function correctionOf(where: PlantWhere, pick: CheckInPick | undefined): StageCorrection | null {
  const stage = pick?.stage ?? null;
  return stage === null ? null : { ...where, stageKey: stage };
}

export function checkInChanges(
  checkIn: CheckIn,
  picks: CheckInPicks,
  today: CalendarDay,
): CheckInChanges {
  const asked = checkIn.spaces.flatMap((space) =>
    space.rows.map((row) => ({ spaceId: space.spaceId, plantingId: row.plantingId, on: today })),
  );
  return {
    endings: asked.flatMap((where) => endingOf(where, picks.get(where.plantingId)) ?? []),
    corrections: asked.flatMap((where) => correctionOf(where, picks.get(where.plantingId)) ?? []),
  };
}
