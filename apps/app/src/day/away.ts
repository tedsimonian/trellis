import {
  calendarDaySchema,
  type CalendarDay,
  facesTheOutdoorNight,
  forecastDays,
  type GardenSpace,
  isResting,
  type Planting,
  wasRestedWhileAway,
} from '@trellis/domain';
import { seasonEndingFrostNight, type SeasonWeather } from '@trellis/task-engine';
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

function plantsThatFailed(season: Season): readonly Planting[] {
  return season.spaces.flatMap((space) =>
    space.plantings.filter((planting) => planting.status === 'failed'),
  );
}

function endingOf(season: Season, autumn: SeasonWeather, planting: Planting): AwayEnding | null {
  const crop = season.crops.get(planting.crop_slug);
  return crop === undefined
    ? null
    : { crop: crop.common_name.toLowerCase(), on: seasonEndingFrostNight(autumn, planting) };
}

function insideTheAbsence(ending: AwayEnding, from: CalendarDay, today: CalendarDay): boolean {
  return ending.on > from && ending.on <= today;
}

function later(held: AwayEnding | null, ending: AwayEnding): AwayEnding {
  return held !== null && held.on >= ending.on ? held : ending;
}

function endedIn(season: Season, from: CalendarDay, today: CalendarDay): AwayEnding | null {
  let latest: AwayEnding | null = null;
  const autumn = { climate: season.climate, weather: forecastDays(season.forecast.days) };
  for (const planting of plantsThatFailed(season)) {
    const ending = endingOf(season, autumn, planting);
    if (ending === null || !insideTheAbsence(ending, from, today)) continue;
    latest = later(latest, ending);
  }
  return latest;
}

function keepsTheOutdoorSeason(space: GardenSpace): boolean {
  return tendedOverTheAbsence(space) && facesTheOutdoorNight(space.exposure);
}

function seasonHasTurned(season: Season, days: number): boolean {
  if (!season.spaces.some(keepsTheOutdoorSeason)) return false;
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
