import {
  addDays,
  type CalendarDay,
  calendarDay,
  formatIsoDate,
  FROST_THRESHOLD_C,
  MILLISECONDS_PER_HOUR,
  type NightAhead,
  parseIsoDate,
} from '@trellis/domain';
import { z } from 'zod';

import type { FrostProbability, FrostProbabilityProvider } from './frost.js';

const EVENING_OPENS_AT_HOUR = 18;

const LAST_HOUR_OF_THE_NIGHT = 9;

const MILLISECONDS_PER_SECOND = 1000;

const MODELS_NEEDED_TO_CALL_A_NIGHT_CLEAR = 2;

const LOCAL_HOUR_LOCALE = 'en-CA';

export const HOURLY_TEMPERATURE_VARIABLE = 'temperature_2m';

export const EPOCH_TIME_FORMAT = { timeformat: 'unixtime' } as const;

export const hourlySchema = z
  .record(z.string(), z.array(z.number().nullable()))
  .refine((hourly) => Array.isArray(hourly['time']), 'The hourly block carries no time series.');

export type HourlyBlock = z.infer<typeof hourlySchema>;

interface NightHour {
  readonly index: number;
  readonly at: number;
  readonly hour: number;
}

type HoursByNight = ReadonlyMap<CalendarDay, readonly NightHour[]>;

function localHourReader(timezone: string): (at: Date) => { day: CalendarDay; hour: number } {
  const format = new Intl.DateTimeFormat(LOCAL_HOUR_LOCALE, {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });
  return (at) => {
    const parts = new Map(format.formatToParts(at).map(({ type, value }) => [type, value]));
    const part = (type: Intl.DateTimeFormatPartTypes): string => parts.get(type) ?? '';
    return {
      day: calendarDay(`${part('year')}-${part('month')}-${part('day')}`),
      hour: Number(part('hour')),
    };
  };
}

/** Dates an hour by the evening its night began, or gives null for an hour of the day. */
function eveningOf(day: CalendarDay, hour: number): CalendarDay | null {
  if (hour >= EVENING_OPENS_AT_HOUR) return day;
  return hour <= LAST_HOUR_OF_THE_NIGHT ? formatIsoDate(addDays(parseIsoDate(day), -1)) : null;
}

/**
 * Sorts the hours into nights by the garden's own clock.
 *
 * @param hourly - its `time` series is in seconds since the epoch, so a clock change moves no hour
 */
function hoursByNight(hourly: HourlyBlock, timezone: string): HoursByNight {
  const readLocal = localHourReader(timezone);
  const nights = new Map<CalendarDay, NightHour[]>();
  (hourly['time'] ?? []).forEach((seconds, index) => {
    if (seconds === null) return;
    const at = seconds * MILLISECONDS_PER_SECOND;
    const { day, hour } = readLocal(new Date(at));
    const evening = eveningOf(day, hour);
    if (evening === null) return;
    const hours = nights.get(evening);
    if (hours === undefined) nights.set(evening, [{ index, at, hour }]);
    else hours.push({ index, at, hour });
  });
  return nights;
}

function runsFromEveningToMorning(hours: readonly NightHour[]): boolean {
  const first = hours.find(({ hour }) => hour === EVENING_OPENS_AT_HOUR);
  const last = hours.findLast(({ hour }) => hour === LAST_HOUR_OF_THE_NIGHT);
  if (first === undefined || last === undefined) return false;
  return last.at - first.at === (hours.length - 1) * MILLISECONDS_PER_HOUR;
}

function readingsOf(
  hours: readonly NightHour[],
  series: readonly (number | null)[],
): readonly number[] {
  return hours.flatMap(({ index }) => series[index] ?? []);
}

/**
 * Reads one model's low for a night. A gap could hide the coldest hour, so a night with one gives
 * a low only when the hours it does hold already freeze.
 */
function lowOf(hours: readonly NightHour[], series: readonly (number | null)[]): number | null {
  const readings = readingsOf(hours, series);
  const low = Math.min(...readings);
  if (low <= FROST_THRESHOLD_C) return low;
  return readings.length === hours.length && runsFromEveningToMorning(hours) ? low : null;
}

export interface NightsAsked {
  readonly hourly: HourlyBlock;
  readonly timezone: string;
  readonly models: readonly string[];
  readonly toLow: (memberLows: readonly number[]) => number | null;
  readonly provider: FrostProbabilityProvider;
}

/** Reports whether models are missing, so the few that answered can warn of frost but not rule it out. */
function hasTooFewToSayClear(memberLows: readonly number[], { models }: NightsAsked): boolean {
  return models.length > 1 && memberLows.length < MODELS_NEEDED_TO_CALL_A_NIGHT_CLEAR;
}

function isUnsettled(
  frost: FrostProbability,
  memberLows: readonly number[],
  asked: NightsAsked,
): boolean {
  return frost.band === 'none' && hasTooFewToSayClear(memberLows, asked);
}

function nightFrom(memberLows: readonly number[], asked: NightsAsked): NightAhead | null {
  const low = asked.toLow(memberLows);
  const frost = asked.provider.compute(memberLows);
  if (low === null || frost === null || isUnsettled(frost, memberLows, asked)) return null;
  return {
    temperature_min_c: low,
    frost_probability: frost.probability,
    frost_band: frost.band,
    frost_member_count: frost.memberCount,
  };
}

/**
 * Works out each night's low and its chance of frost from hourly temperatures, evening to next
 * morning, dated by the evening the night starts. A night the hours do not settle is left out.
 */
export function nightsByEvening(asked: NightsAsked): ReadonlyMap<CalendarDay, NightAhead> {
  const { hourly, models, timezone } = asked;
  const nights = new Map<CalendarDay, NightAhead>();
  for (const [evening, hours] of hoursByNight(hourly, timezone)) {
    const lows = models.flatMap((model) => {
      const series = hourly[`${HOURLY_TEMPERATURE_VARIABLE}_${model}`];
      return series === undefined ? [] : (lowOf(hours, series) ?? []);
    });
    const night = nightFrom(lows, asked);
    if (night !== null) nights.set(evening, night);
  }
  return nights;
}
