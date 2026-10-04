import {
  calendarDaySchema,
  calendarOf,
  type CalendarDay,
  formatIsoDate,
  type GardenSpace,
  isResting,
  type Planting,
  wasRestedWhileAway,
} from '@trellis/domain';
import { endOfTheGrowingSeason, seasonYearOf } from '@trellis/task-engine';
import { z } from 'zod';

import { daysBetween } from '../model/calendar';
import type { Season } from '../model/season';
import type { Away, AwayEnding, AwayPlace } from '../model/away';

export interface AwayRecord {
  readonly openedOn: CalendarDay;
  readonly reported: { readonly from: CalendarDay; readonly on: CalendarDay } | null;
}

const awayRecordSchema = z.object({
  openedOn: calendarDaySchema,
  reported: z.object({ from: calendarDaySchema, on: calendarDaySchema }).nullable(),
});

export function awayRecordFrom(stored: unknown): AwayRecord | null {
  const parsed = awayRecordSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

const AWAY_FROM_DAYS = 7;

export function openingRecord(previous: AwayRecord | null, today: CalendarDay): AwayRecord {
  if (previous === null) return { openedOn: today, reported: null };
  if (today <= previous.openedOn) return previous;
  const days = daysBetween(previous.openedOn, today);
  return days !== null && days >= AWAY_FROM_DAYS
    ? { openedOn: today, reported: { from: previous.openedOn, on: today } }
    : { openedOn: today, reported: null };
}

function tendedOverTheAbsence(space: GardenSpace): boolean {
  return !isResting(space) || wasRestedWhileAway(space);
}

function placeOfGarden(spaces: readonly GardenSpace[]): AwayPlace {
  const tended = spaces.filter(tendedOverTheAbsence);
  const only = tended.length === 1 ? tended[0] : undefined;
  return only === undefined ? { kind: 'garden' } : { kind: 'space', name: only.name };
}

interface FailedPlanting {
  readonly space: GardenSpace;
  readonly planting: Planting;
}

function endedOn(season: Season, failed: FailedPlanting): CalendarDay {
  const { space, planting } = failed;
  return formatIsoDate(
    endOfTheGrowingSeason(season.climate, calendarOf(space), seasonYearOf(planting)),
  );
}

function plantsThatFailed(season: Season): readonly FailedPlanting[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .filter((planting) => planting.status === 'failed' && planting.ended_said_on === undefined)
      .map((planting) => ({ space, planting })),
  );
}

function endingOf(season: Season, failed: FailedPlanting): AwayEnding | null {
  const crop = season.crops.get(failed.planting.crop_slug);
  return crop === undefined
    ? null
    : { crop: crop.common_name.toLowerCase(), on: endedOn(season, failed) };
}

function insideTheAbsence(ending: AwayEnding, from: CalendarDay, today: CalendarDay): boolean {
  return ending.on > from && ending.on <= today;
}

function later(held: AwayEnding | null, ending: AwayEnding): AwayEnding {
  return held !== null && held.on >= ending.on ? held : ending;
}

function endedIn(season: Season, from: CalendarDay, today: CalendarDay): AwayEnding | null {
  let latest: AwayEnding | null = null;
  for (const failed of plantsThatFailed(season)) {
    const ending = endingOf(season, failed);
    if (ending === null || !insideTheAbsence(ending, from, today)) continue;
    latest = later(latest, ending);
  }
  return latest;
}

function seasonHasTurned(season: Season, days: number): boolean {
  return days >= season.climate.growing_season_days;
}

export function awayFor(
  season: Season,
  record: AwayRecord | null,
  today: CalendarDay,
): Away | null {
  const reported = record?.reported ?? null;
  if (reported?.on !== today) return null;
  const days = daysBetween(reported.from, today);
  if (days === null || days < AWAY_FROM_DAYS) return null;
  const place = placeOfGarden(season.spaces);
  if (seasonHasTurned(season, days)) {
    return { kind: 'season_turned', place, since: reported.from };
  }
  const ending = endedIn(season, reported.from, today);
  return ending === null
    ? { kind: 'nothing_ended', place, days }
    : { kind: 'something_ended', place, days, ending };
}
