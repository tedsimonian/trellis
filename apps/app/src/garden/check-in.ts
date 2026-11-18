import {
  type CalendarDay,
  type GardenSpace,
  isContainerResting,
  isResting,
  type Planting,
  type PlantingStatus,
  type StageKey,
} from '@trellis/domain';

import { AWAY_FROM_DAYS } from '../store/away-record';
import { checkInLead } from '../day/copy';
import type { AwayCheckIn } from '../model/away';
import { daysBetween } from '../model/calendar';
import type { Season } from '../model/season';
import type { PlantEnding } from '../model/what-goes';
import type { StageCorrection } from '../store/corrected';
import type { CheckInChanges } from '../store/checked-in';
import type { Ending } from '../store/ended';
import { endedAfterLine, endedOnFrostLine, NONE_MADE_IT, resumeLead } from './copy';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
import { stageChoicesFor, type StageChoice } from './plant';

export type CheckInAnswer = 'growing' | 'harvested' | 'gone';

export interface CheckInRow {
  readonly plantingId: string;
  readonly name: string;
  readonly lines: readonly string[];
  readonly stages: readonly StageChoice[];
}

export type EndedAnswer = Exclude<CheckInAnswer, 'growing'>;

export interface PresumedEndedRow extends CheckInRow {
  readonly endedAs: EndedAnswer;
}

export interface CheckInSpace {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly fresh: string;
  readonly rows: readonly CheckInRow[];
  readonly presumedEnded: readonly PresumedEndedRow[];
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

function stillUnfinished(space: GardenSpace, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  const container = space.containers.find((one) => one.id === planting.container_id);
  return container === undefined || !isContainerResting(container);
}

const ENDED_ANSWER_OF_STATUS: Readonly<Partial<Record<PlantingStatus, EndedAnswer>>> = {
  harvested: 'harvested',
  failed: 'gone',
};

function endedUnseenAs(planting: Planting): EndedAnswer | null {
  if (planting.ending_awaits_answer !== true || planting.ended_said_on !== undefined) return null;
  return ENDED_ANSWER_OF_STATUS[planting.status] ?? null;
}

function whereLines(space: GardenSpace, planting: Planting): readonly string[] {
  const where = containerStoodIn(space, planting.container_id);
  return where === null ? [] : [where];
}

function endedUnseenLines(space: GardenSpace, planting: Planting): readonly string[] {
  const where = whereLines(space, planting);
  if (planting.last_clear_night !== undefined)
    return [...where, endedAfterLine(planting.last_clear_night)];
  return planting.ended_on === undefined ? where : [...where, endedOnFrostLine(planting.ended_on)];
}

function presumedEndedRows(
  season: Season,
  space: GardenSpace,
  today: CalendarDay,
): readonly PresumedEndedRow[] {
  const groups = plantGroups(space, season.crops, season.climate, today);
  return space.plantings.flatMap((planting): readonly PresumedEndedRow[] => {
    const endedAs = endedUnseenAs(planting);
    const group = groupNamed(groups, planting.id);
    if (endedAs === null || group === null) return [];
    return [
      {
        plantingId: planting.id,
        name: group.title,
        lines: endedUnseenLines(space, planting),
        stages: [],
        endedAs,
      },
    ];
  });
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
          lines: whereLines(space, planting),
          stages: stageChoicesFor(crop, planting, today),
        },
      ];
    });
  const presumedEnded = presumedEndedRows(season, space, today);
  if (rows.length === 0 && presumedEnded.length === 0) return null;
  return {
    spaceId: space.id,
    spaceName: space.name,
    fresh: NONE_MADE_IT,
    rows,
    presumedEnded,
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

function restedBriefly(space: GardenSpace, today: CalendarDay): boolean {
  if (space.resting_since === undefined) return false;
  return (daysBetween(space.resting_since, today) ?? AWAY_FROM_DAYS) < AWAY_FROM_DAYS;
}

function needsAsking(asked: CheckInSpace, space: GardenSpace, today: CalendarDay): boolean {
  return asked.presumedEnded.length > 0 || !restedBriefly(space, today);
}

export function resumeCheckIn(season: Season, spaceId: string, today: CalendarDay): CheckIn | null {
  const space = season.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return null;
  const asked = checkInSpace(season, space, today);
  return asked !== null && needsAsking(asked, space, today)
    ? { lead: resumeLead(space.name), spaces: [asked] }
    : null;
}

export function withCheckInAnswer(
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
  const presumed = checkIn.spaces.flatMap((space) =>
    space.presumedEnded.map((row) => ({ spaceId: space.spaceId, plantingId: row.plantingId })),
  );
  const growing = (where: { readonly plantingId: string }): boolean =>
    picks.get(where.plantingId)?.answer === 'growing';
  const settled = (where: { readonly plantingId: string }): boolean => {
    const pick = picks.get(where.plantingId);
    return pick === undefined || (pick.answer === 'growing' && pick.stage === null);
  };
  return {
    endings: asked.flatMap((where) => endingOf(where, picks.get(where.plantingId)) ?? []),
    corrections: asked.flatMap((where) => correctionOf(where, picks.get(where.plantingId)) ?? []),
    settled: asked.filter(settled),
    resumed: presumed.filter(growing),
    confirmed: presumed.filter((where) => !growing(where)),
    spoken: checkIn.spaces.map((space) => space.spaceId),
  };
}
