import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  type ForecastDay,
  type ForecastDays,
  type FrostAnsweredDay,
  formatIsoDate,
  type FrostBand,
  type FrostTolerance,
  fromDayOfYear,
  frostWasAnswered,
  parseIsoDate,
} from '@trellis/domain';

const DAYS_PER_WEEK = 7;

const TOLERANCES_NEEDING_SAFETY_MARGIN: readonly FrostTolerance[] = ['tender', 'very_tender'];

// Published week offsets name no anchor: Colorado State's is the average last frost, Maryland's the end of the band.
export function dateFromLastFrost(
  climate: ClimateCell,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): Date {
  const average = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const offset = new Date(average.getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return offset;
  const late = fromDayOfYear(year, climate.last_spring_frost.p90_day_of_year);
  return offset.getTime() >= late.getTime() ? offset : late;
}

export function dateOfFirstAutumnFrost(
  climate: ClimateCell,
  year: number,
  tolerance: FrostTolerance,
): Date {
  const band = climate.first_autumn_frost;
  const dayOfYear = TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)
    ? band.p10_day_of_year
    : band.p50_day_of_year;
  return fromDayOfYear(year, dayOfYear);
}

export function endOfTheGrowingSeason(climate: ClimateCell, year: number): Date {
  return fromDayOfYear(year, climate.first_autumn_frost.p50_day_of_year);
}

export const PROTECTIVE_FROST_BANDS: readonly FrostBand[] = ['elevated', 'high'];

export function isFrostyNight(day: ForecastDay): day is FrostAnsweredDay {
  return frostWasAnswered(day) && PROTECTIVE_FROST_BANDS.includes(day.frost_band);
}

// Midway through the frost-free months a frost stops being a late spring one and becomes the autumn's.
function autumnOpensOn(climate: ClimateCell, year: number): CalendarDay {
  const midway = Math.round(
    (climate.last_spring_frost.p50_day_of_year + climate.first_autumn_frost.p50_day_of_year) / 2,
  );
  return formatIsoDate(fromDayOfYear(year, midway));
}

export function isAnAutumnNight(climate: ClimateCell, night: CalendarDay): boolean {
  return night >= autumnOpensOn(climate, parseIsoDate(night).getUTCFullYear());
}

function nightAfter(night: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(night), 1));
}

function laterOf(one: CalendarDay, other: CalendarDay): CalendarDay {
  return one > other ? one : other;
}

export interface AutumnEnd {
  readonly night: CalendarDay;
  readonly lastClearNight: CalendarDay | null;
}

function unheardPastTheAverage(
  clear: ForecastDay | undefined,
  next: ForecastDay,
  average: CalendarDay,
): boolean {
  return clear !== undefined && next.date > average && next.date > nightAfter(clear.date);
}

function endsTheWait(answered: readonly ForecastDay[], average: CalendarDay): number {
  return answered.findIndex(
    (day, at) => isFrostyNight(day) || unheardPastTheAverage(answered[at - 1], day, average),
  );
}

function lastClearBefore(answered: readonly ForecastDay[], at: number): ForecastDay | undefined {
  return at === -1 ? answered.at(-1) : answered[at - 1];
}

// Decision 0041: which night ends a tender plant, and what stands in when the weather shows no frost.
export function firstAutumnFrostNight(
  climate: ClimateCell,
  weather: ForecastDays,
  year: number,
): AutumnEnd {
  const opens = autumnOpensOn(climate, year);
  const answered = [...weather.inDateOrder()].filter(
    (day) => day.date >= opens && frostWasAnswered(day),
  );
  const average = formatIsoDate(endOfTheGrowingSeason(climate, year));
  const at = endsTheWait(answered, average);
  const stop = answered[at];
  if (stop !== undefined && isFrostyNight(stop)) return { night: stop.date, lastClearNight: null };
  const clear = lastClearBefore(answered, at);
  if (clear === undefined) return { night: average, lastClearNight: null };
  return { night: laterOf(nightAfter(clear.date), average), lastClearNight: clear.date };
}

export function usedLateFrostAnchor(
  climate: ClimateCell,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): boolean {
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return false;
  const average = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const offset = new Date(average.getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  return (
    offset.getTime() < fromDayOfYear(year, climate.last_spring_frost.p90_day_of_year).getTime()
  );
}
