import {
  calendarDaySchema,
  frostRegimeOf,
  type CalendarDay,
  facesTheOutdoorNight,
  type GardenSpace,
  isResting,
  type Planting,
  wasRestedWhileAway,
} from '@trellis/domain';
import { seasonEndedOn } from '@trellis/task-engine';
import { z } from 'zod';

import { dayBounds, daysBetween } from '../model/calendar';
import { answeredTaskIds, type AnswerLog } from '../model/answer-log';
import type { Season } from '../model/season';
import type { Away, AwayCheckIn, AwayLoss, AwayWhile } from '../model/away';

export interface Absence {
  readonly from: CalendarDay;
  readonly on: CalendarDay;
}

export interface AwayRecord {
  readonly openedOn: CalendarDay;
  readonly reported: Absence | null;
  readonly checkIn: (Absence & OwedCheckInDetail) | null;
}

interface OwedCheckInDetail {
  readonly latestFrom: CalendarDay;
  readonly shownOn: CalendarDay | null;
}

type OwedCheckIn = NonNullable<AwayRecord['checkIn']>;

const absenceSchema = z.object({ from: calendarDaySchema, on: calendarDaySchema });

const owedCheckInSchema = absenceSchema.extend({
  latestFrom: calendarDaySchema,
  shownOn: calendarDaySchema.nullable().default(null),
});

const awayRecordSchema = z.object({
  openedOn: calendarDaySchema,
  reported: absenceSchema.nullable(),
  checkIn: owedCheckInSchema.nullable().default(null),
});

export function awayRecordFrom(stored: unknown): AwayRecord | null {
  const parsed = awayRecordSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

export const AWAY_FROM_DAYS = 7;

const CHECK_IN_WITHOUT_LOSS_FROM_DAYS = 14;

const CHECK_IN_REPEAT_DAYS = 3;

export function openingRecord(previous: AwayRecord | null, today: CalendarDay): AwayRecord {
  if (previous === null) return { openedOn: today, reported: null, checkIn: null };
  if (today <= previous.openedOn) return previous;
  return reopened(previous, today, daysBetween(previous.openedOn, today) ?? 0);
}

function reopened(previous: AwayRecord, today: CalendarDay, days: number): AwayRecord {
  if (days < AWAY_FROM_DAYS) return { openedOn: today, reported: null, checkIn: previous.checkIn };
  const reported = { from: previous.openedOn, on: today };
  return { openedOn: today, reported, checkIn: owedAfter(previous.checkIn, reported) };
}

function owedAfter(owed: OwedCheckIn | null, reported: Absence): OwedCheckIn {
  const latest = { on: reported.on, latestFrom: reported.from, shownOn: null };
  return { from: owed === null ? reported.from : owed.from, ...latest };
}

export function checkedIn(record: AwayRecord): AwayRecord {
  return record.checkIn === null ? record : { ...record, checkIn: null };
}

export function checkInShown(record: AwayRecord, today: CalendarDay): AwayRecord {
  if (record.checkIn === null || record.checkIn.shownOn === today) return record;
  return { ...record, checkIn: { ...record.checkIn, shownOn: today } };
}

function leftForLater(owed: OwedCheckIn, today: CalendarDay): boolean {
  if (owed.shownOn === null || owed.shownOn === today) return false;
  return (daysBetween(owed.shownOn, today) ?? CHECK_IN_REPEAT_DAYS) < CHECK_IN_REPEAT_DAYS;
}

function owedCheckIn(record: AwayRecord | null, today: CalendarDay): OwedCheckIn | null {
  const owed = record === null ? null : record.checkIn;
  return owed === null || leftForLater(owed, today) ? null : owed;
}

export function checkInOwed(record: AwayRecord | null, today: CalendarDay): boolean {
  return owedCheckIn(record, today) !== null;
}

interface FailedPlanting {
  readonly space: GardenSpace;
  readonly planting: Planting;
}

function endedBySeason(planting: Planting): boolean {
  if (planting.status === 'failed') return true;
  return planting.status === 'harvested' && planting.ended_on !== undefined;
}

function plantsThatFailed(season: Season, leaveOutAwaiting: boolean): readonly FailedPlanting[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .filter((planting) => endedBySeason(planting) && planting.ended_said_on === undefined)
      .filter(
        (planting) =>
          !leaveOutAwaiting || isResting(space) || planting.ending_awaits_answer !== true,
      )
      .map((planting) => ({ space, planting })),
  );
}

function cropNameOf(season: Season, planting: Planting): string | null {
  return season.crops.get(planting.crop_slug)?.common_name.toLowerCase() ?? null;
}

function isTold(planting: Planting): boolean {
  return planting.status === 'active' || endedBySeason(planting);
}

function cropsInManySpaces(season: Season): ReadonlySet<string> {
  const seen = new Map<string, string>();
  const shared = new Set<string>();
  for (const space of season.spaces) {
    for (const planting of space.plantings.filter(isTold)) {
      const name = cropNameOf(season, planting);
      if (name === null) continue;
      const first = seen.get(name);
      if (first === undefined) seen.set(name, space.id);
      else if (first !== space.id) shared.add(name);
    }
  }
  return shared;
}

type CropLabel = (space: GardenSpace, planting: Planting) => string | null;

function cropLabelFor(season: Season): CropLabel {
  const shared = cropsInManySpaces(season);
  return (space, planting) => {
    const name = cropNameOf(season, planting);
    if (name === null) return null;
    return shared.has(name) ? `${name} in ${space.name}` : name;
  };
}

interface LostPlant {
  readonly name: string;
  readonly on: CalendarDay;
  readonly lastClearNight: CalendarDay | null;
}

function lostOn(season: Season, failed: FailedPlanting, absence: Absence): CalendarDay | null {
  const on = seasonEndedOn(season.climate, frostRegimeOf(failed.space), failed.planting);
  return on > absence.from && on <= absence.on ? on : null;
}

function lostPlant(
  season: Season,
  label: CropLabel,
  failed: FailedPlanting,
  absence: Absence,
): readonly LostPlant[] {
  const { space, planting } = failed;
  const name = label(space, planting);
  const on = lostOn(season, failed, absence);
  if (name === null || on === null) return [];
  const lastClearNight = planting.last_clear_night ?? null;
  return [{ name, on, lastClearNight }];
}

function lostPlants(
  season: Season,
  absence: Absence,
  leaveOutAwaiting: boolean,
): readonly LostPlant[] {
  const label = cropLabelFor(season);
  return plantsThatFailed(season, leaveOutAwaiting).flatMap((failed) =>
    lostPlant(season, label, failed, absence),
  );
}

function onlyOne<TValue>(values: readonly TValue[]): TValue | null {
  const distinct = [...new Set(values)];
  return distinct.length === 1 ? (distinct[0] ?? null) : null;
}

function lostIn(season: Season, absence: Absence, leaveOutAwaiting = false): AwayLoss | null {
  const lost = lostPlants(season, absence, leaveOutAwaiting);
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

function grewIn(season: Season, absence: Absence): readonly string[] {
  const label = cropLabelFor(season);
  const names = season.spaces.flatMap((space) =>
    space.plantings
      .filter((planting) => planting.status === 'active')
      .filter((planting) => (planting.started_on ?? absence.from) <= absence.from)
      .flatMap((planting) => label(space, planting) ?? []),
  );
  return [...new Set(names)];
}

function passedIn(season: Season, log: AnswerLog, absence: Absence): number {
  const from = dayBounds(absence.from)?.to.getTime();
  const to = dayBounds(absence.on)?.from.getTime();
  if (from === undefined || to === undefined) return 0;
  const answered = answeredTaskIds(log);
  const ids = new Set<string>();
  for (const day of season.days) {
    if (day.date > absence.on) continue;
    const withdrawn = new Set(day.withdrawn.map((candidate) => candidate.id));
    for (const candidate of day.released) {
      const end = candidate.window_end.getTime();
      if (end > from && end <= to && !answered.has(candidate.id) && !withdrawn.has(candidate.id)) {
        ids.add(candidate.id);
      }
    }
  }
  return ids.size;
}

function awayOf(season: Season, log: AnswerLog, reported: Absence, days: number): Away {
  if (seasonHasTurned(season, days)) return { kind: 'season_turned', since: reported.from };
  const during: AwayWhile = {
    grew: grewIn(season, reported),
    passed: passedIn(season, log, reported),
  };
  const lost = lostIn(season, reported);
  return lost === null
    ? { kind: 'nothing_ended', days, while: during }
    : { kind: 'something_ended', days, lost, while: during };
}

export function awayFor(
  season: Season,
  record: AwayRecord | null,
  today: CalendarDay,
  log: AnswerLog,
): Away | null {
  const reported = reportedOn(record, today);
  if (reported === null) return null;
  const days = daysBetween(reported.from, today) ?? 0;
  return days < AWAY_FROM_DAYS ? null : awayOf(season, log, reported, days);
}

export function awayCheckIn(
  season: Season,
  record: AwayRecord | null,
  today: CalendarDay,
): AwayCheckIn | null {
  const absence = owedCheckIn(record, today);
  if (absence === null) return null;
  if (seasonHasTurned(season, daysAway(absence.latestFrom, absence.on))) return null;
  const days = daysAway(absence.from, absence.on);
  if (!checkInHelps(season, absence, days)) return null;
  return { days, lost: lostIn(season, absence, true) };
}

function checkInHelps(season: Season, absence: Absence, days: number): boolean {
  if (days >= CHECK_IN_WITHOUT_LOSS_FROM_DAYS) return true;
  return lostPlants(season, absence, false).length > 0;
}
