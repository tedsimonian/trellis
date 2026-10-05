import {
  calendarDaySchema,
  calendarOf,
  type CalendarDay,
  facesTheOutdoorNight,
  type GardenSpace,
  isResting,
  type Planting,
  wasRestedWhileAway,
} from '@trellis/domain';
import { seasonEndedOn } from '@trellis/task-engine';
import { z } from 'zod';

import { daysBetween } from '../model/calendar';
import type { Season } from '../model/season';
import type { Away, AwayCheckIn, AwayLoss } from '../model/away';

export interface Absence {
  readonly from: CalendarDay;
  readonly on: CalendarDay;
}

export interface AwayRecord {
  readonly openedOn: CalendarDay;
  readonly reported: Absence | null;
  readonly checkIn: (Absence & { readonly latestFrom: CalendarDay }) | null;
}

type OwedCheckIn = NonNullable<AwayRecord['checkIn']>;

const absenceSchema = z.object({ from: calendarDaySchema, on: calendarDaySchema });

const owedCheckInSchema = absenceSchema.extend({ latestFrom: calendarDaySchema });

const awayRecordSchema = z.object({
  openedOn: calendarDaySchema,
  reported: absenceSchema.nullable(),
  checkIn: owedCheckInSchema.nullable().default(null),
});

export function awayRecordFrom(stored: unknown): AwayRecord | null {
  const parsed = awayRecordSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

const AWAY_FROM_DAYS = 7;

const CHECK_IN_FROM_DAYS = 14;

export function openingRecord(previous: AwayRecord | null, today: CalendarDay): AwayRecord {
  if (previous === null) return { openedOn: today, reported: null, checkIn: null };
  if (today <= previous.openedOn) return previous;
  return reopened(previous, today, daysBetween(previous.openedOn, today) ?? 0);
}

function reopened(previous: AwayRecord, today: CalendarDay, days: number): AwayRecord {
  if (days < AWAY_FROM_DAYS) return { openedOn: today, reported: null, checkIn: previous.checkIn };
  const reported = { from: previous.openedOn, on: today };
  return { openedOn: today, reported, checkIn: owedAfter(previous.checkIn, reported, days) };
}

function owedAfter(owed: OwedCheckIn | null, reported: Absence, days: number): OwedCheckIn | null {
  const latest = { on: reported.on, latestFrom: reported.from };
  if (owed !== null) return { from: owed.from, ...latest };
  return days >= CHECK_IN_FROM_DAYS ? { from: reported.from, ...latest } : null;
}

export function checkedIn(record: AwayRecord): AwayRecord {
  return record.checkIn === null ? record : { ...record, checkIn: null };
}

function owedCheckIn(record: AwayRecord | null): OwedCheckIn | null {
  return record === null ? null : record.checkIn;
}

export function checkInOwed(record: AwayRecord | null): boolean {
  return owedCheckIn(record) !== null;
}

interface FailedPlanting {
  readonly space: GardenSpace;
  readonly planting: Planting;
}

function plantsThatFailed(season: Season): readonly FailedPlanting[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .filter((planting) => planting.status === 'failed' && planting.ended_said_on === undefined)
      .map((planting) => ({ space, planting })),
  );
}

interface LostPlant {
  readonly name: string;
  readonly on: CalendarDay;
  readonly lastClearNight: CalendarDay | null;
}

function lostOn(season: Season, failed: FailedPlanting, absence: Absence): CalendarDay | null {
  const on = seasonEndedOn(season.climate, calendarOf(failed.space), failed.planting);
  return on > absence.from && on <= absence.on ? on : null;
}

function lostPlant(season: Season, failed: FailedPlanting, absence: Absence): readonly LostPlant[] {
  const { planting } = failed;
  const crop = season.crops.get(planting.crop_slug);
  const on = lostOn(season, failed, absence);
  if (crop === undefined || on === null) return [];
  const lastClearNight = planting.last_clear_night ?? null;
  return [{ name: crop.common_name.toLowerCase(), on, lastClearNight }];
}

function lostPlants(season: Season, absence: Absence): readonly LostPlant[] {
  return plantsThatFailed(season).flatMap((failed) => lostPlant(season, failed, absence));
}

function onlyOne<TValue>(values: readonly TValue[]): TValue | null {
  const distinct = [...new Set(values)];
  return distinct.length === 1 ? (distinct[0] ?? null) : null;
}

function lostIn(season: Season, absence: Absence): AwayLoss | null {
  const lost = lostPlants(season, absence);
  if (lost.length === 0) return null;
  return {
    crops: [...new Set(lost.map((plant) => plant.name))],
    on: onlyOne(lost.map((plant) => plant.on)),
    lastClearNight: onlyOne(lost.map((plant) => plant.lastClearNight)),
  };
}

function daysAway(from: CalendarDay, on: CalendarDay): number {
  return daysBetween(from, on) ?? 0;
}

function keepsTheOutdoorSeason(space: GardenSpace): boolean {
  return (!isResting(space) || wasRestedWhileAway(space)) && facesTheOutdoorNight(space.exposure);
}

function seasonHasTurned(season: Season, days: number): boolean {
  if (!season.spaces.some(keepsTheOutdoorSeason)) return false;
  return days >= season.climate.growing_season_days;
}

function reportedOn(record: AwayRecord | null, today: CalendarDay): Absence | null {
  if (record === null) return null;
  const reported = record.reported;
  return reported !== null && reported.on === today ? reported : null;
}

function awayOf(season: Season, reported: Absence, days: number): Away {
  if (seasonHasTurned(season, days)) return { kind: 'season_turned', since: reported.from };
  const lost = lostIn(season, reported);
  return lost === null ? { kind: 'nothing_ended', days } : { kind: 'something_ended', days, lost };
}

export function awayFor(
  season: Season,
  record: AwayRecord | null,
  today: CalendarDay,
): Away | null {
  const reported = reportedOn(record, today);
  if (reported === null) return null;
  const days = daysBetween(reported.from, today) ?? 0;
  return days < AWAY_FROM_DAYS ? null : awayOf(season, reported, days);
}

export function awayCheckIn(season: Season, record: AwayRecord | null): AwayCheckIn | null {
  const absence = owedCheckIn(record);
  if (absence === null) return null;
  if (seasonHasTurned(season, daysAway(absence.latestFrom, absence.on))) return null;
  return { days: daysAway(absence.from, absence.on), lost: lostIn(season, absence) };
}
