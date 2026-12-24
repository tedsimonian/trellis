import {
  dayOfYear,
  FIRST_DAY_OF_THE_YEAR,
  LAST_DAY_OF_A_COMMON_YEAR,
  MIDSUMMER_DAY_OF_YEAR,
  parseIsoDate,
  SOIL_TEMPERATURE_GATE_C,
  TENDER_PLANT_OUT_MIN_NIGHT_C,
  WARM_SOIL_TEMPERATURE_C,
  growingSeasonLength,
  type ClimateCell,
  type FrostDateSpread,
} from '@trellis/domain';

import { climateCellKey } from './cell.js';
import { deriveHardinessZone } from './zone.js';

const SPRING_FROST_DERIVATION_THRESHOLD_C = 0;

export const AUTUMN_FROST_DERIVATION_THRESHOLD_C = 1.5;

export const AUTUMN_FROST_SAFETY_MARGIN_DAYS = 7;

export interface ArchiveDay {
  readonly date: string;
  readonly temperatureMinC: number;
  readonly soilTemperatureC: number | null;
}

const SPREAD_PERCENTILES = { p10: 0.1, p50: 0.5, p90: 0.9 } as const;

export function percentile(sortedAscending: readonly number[], fraction: number): number {
  if (sortedAscending.length === 0) throw new Error('A percentile needs at least one observation.');
  const rank = Math.ceil(fraction * sortedAscending.length);
  const index = Math.min(sortedAscending.length - 1, Math.max(0, rank - 1));
  const value = sortedAscending[index];
  if (value === undefined) throw new Error('Percentile index fell outside the sample.');
  return value;
}

function toSpread(daysOfYear: readonly number[]): FrostDateSpread {
  const sorted = [...daysOfYear].sort((left, right) => left - right);
  return {
    p10_day_of_year: percentile(sorted, SPREAD_PERCENTILES.p10),
    p50_day_of_year: percentile(sorted, SPREAD_PERCENTILES.p50),
    p90_day_of_year: percentile(sorted, SPREAD_PERCENTILES.p90),
  };
}

function spreadOn(day: number): FrostDateSpread {
  return { p10_day_of_year: day, p50_day_of_year: day, p90_day_of_year: day };
}

function groupByYear(days: readonly ArchiveDay[]): Map<number, ArchiveDay[]> {
  const byYear = new Map<number, ArchiveDay[]>();
  for (const day of days) {
    const year = parseIsoDate(day.date).getUTCFullYear();
    const list = byYear.get(year) ?? [];
    list.push(day);
    byYear.set(year, list);
  }
  return byYear;
}

function southernLatitude(latitude: number): boolean {
  return latitude < 0;
}

function inSpringFrostHalf(day: number, latitude: number): boolean {
  return southernLatitude(latitude) ? day >= MIDSUMMER_DAY_OF_YEAR : day < MIDSUMMER_DAY_OF_YEAR;
}

function inAutumnFrostHalf(day: number, latitude: number): boolean {
  return !inSpringFrostHalf(day, latitude);
}

function lastSpringFrostDay(year: readonly ArchiveDay[], latitude: number): number | null {
  let last: number | null = null;
  for (const day of year) {
    const doy = dayOfYear(parseIsoDate(day.date));
    if (!inSpringFrostHalf(doy, latitude)) continue;
    if (day.temperatureMinC <= SPRING_FROST_DERIVATION_THRESHOLD_C) last = doy;
  }
  return last;
}

/**
 * Finds the first night in the autumn half cold enough for a ground frost, brought forward by a
 * safety margin. The archive reads air at two metres, and on a clear still night the ground
 * freezes while the air there is still above freezing.
 */
function firstAutumnFrostDay(year: readonly ArchiveDay[], latitude: number): number | null {
  for (const day of year) {
    const doy = dayOfYear(parseIsoDate(day.date));
    if (!inAutumnFrostHalf(doy, latitude)) continue;
    if (day.temperatureMinC <= AUTUMN_FROST_DERIVATION_THRESHOLD_C) {
      return Math.max(1, doy - AUTUMN_FROST_SAFETY_MARGIN_DAYS);
    }
  }
  return null;
}

function soilReadings(year: readonly ArchiveDay[]): ArchiveDay[] {
  return year.filter((day) => day.soilTemperatureC !== null);
}

function soilWarmAllYear(year: readonly ArchiveDay[], minimumC: number): boolean {
  const measured = soilReadings(year);
  return measured.length > 0 && measured.every((day) => (day.soilTemperatureC ?? 0) >= minimumC);
}

function soilDaysInWarmingHalf(
  year: readonly ArchiveDay[],
  latitude: number,
): readonly ArchiveDay[] {
  if (!southernLatitude(latitude)) return year;
  return year.filter((day) => dayOfYear(parseIsoDate(day.date)) >= MIDSUMMER_DAY_OF_YEAR);
}

function firstSoilReadingAtOrAbove(year: readonly ArchiveDay[], minimumC: number): number | null {
  for (const day of year) {
    if (day.soilTemperatureC === null) continue;
    if (day.soilTemperatureC >= minimumC) return dayOfYear(parseIsoDate(day.date));
  }
  return null;
}

function firstDaySoilReaches(
  year: readonly ArchiveDay[],
  minimumC: number,
  latitude: number,
): number | null {
  if (soilWarmAllYear(year, minimumC)) return FIRST_DAY_OF_THE_YEAR;
  return firstSoilReadingAtOrAbove(soilDaysInWarmingHalf(year, latitude), minimumC);
}

function soilGateDay(year: readonly ArchiveDay[], latitude: number): number | null {
  return firstDaySoilReaches(year, SOIL_TEMPERATURE_GATE_C, latitude);
}

function warmSoilDay(year: readonly ArchiveDay[], latitude: number): number | null {
  return firstDaySoilReaches(year, WARM_SOIL_TEMPERATURE_C, latitude);
}

function warmNightsDay(year: readonly ArchiveDay[], latitude: number): number {
  const lastColdNight = Math.max(
    0,
    ...year
      .filter((day) => day.temperatureMinC < TENDER_PLANT_OUT_MIN_NIGHT_C)
      .map((day) => dayOfYear(parseIsoDate(day.date)))
      .filter((doy) => inSpringFrostHalf(doy, latitude)),
  );
  return lastColdNight + 1;
}

function warmingHalfEnd(latitude: number): number {
  return southernLatitude(latitude) ? LAST_DAY_OF_A_COMMON_YEAR : MIDSUMMER_DAY_OF_YEAR - 1;
}

function medianWarmNightsDay(
  years: readonly (readonly ArchiveDay[])[],
  latitude: number,
): number | null {
  const median = medianOrNull(years.map((year) => warmNightsDay(year, latitude)));
  return median === warmingHalfEnd(latitude) + 1 ? null : median;
}

function hasSoilReadings(year: readonly ArchiveDay[]): boolean {
  return year.some((day) => day.soilTemperatureC !== null);
}

function warmSoilOf(
  years: readonly (readonly ArchiveDay[])[],
  latitude: number,
): Pick<ClimateCell, 'warm_soil_day_of_year' | 'warm_soil_never'> {
  const measured = years.filter(hasSoilReadings);
  if (measured.length === 0) return { warm_soil_day_of_year: null, warm_soil_never: null };
  const reached = presentDays(measured, (year) => warmSoilDay(year, latitude));
  const never = measured.length - reached.length > reached.length;
  return { warm_soil_day_of_year: never ? null : medianOrNull(reached), warm_soil_never: never };
}

function yearsInOrder(byYear: ReadonlyMap<number, ArchiveDay[]>): ArchiveDay[][] {
  return [...byYear.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, rows]) => rows.sort((left, right) => left.date.localeCompare(right.date)));
}

function presentDays(
  years: readonly (readonly ArchiveDay[])[],
  dayIn: (year: readonly ArchiveDay[]) => number | null,
): number[] {
  return years.map(dayIn).filter((day) => day !== null);
}

function medianOrNull(daysOfYear: readonly number[]): number | null {
  if (daysOfYear.length === 0) return null;
  return percentile(
    [...daysOfYear].sort((left, right) => left - right),
    SPREAD_PERCENTILES.p50,
  );
}

function frostSpreadOrFallback(days: readonly number[], fallbackDay: number): FrostDateSpread {
  return days.length === 0 ? spreadOn(fallbackDay) : toSpread(days);
}

type FrostHalf = 'frosted' | 'open';

function frostHalfOf(days: readonly number[]): FrostHalf {
  return days.length === 0 ? 'open' : 'frosted';
}

function springFallbackDay(latitude: number, autumn: FrostHalf): number {
  if (autumn === 'open') return FIRST_DAY_OF_THE_YEAR;
  return southernLatitude(latitude) ? MIDSUMMER_DAY_OF_YEAR : FIRST_DAY_OF_THE_YEAR;
}

function autumnFallbackDay(latitude: number, spring: FrostHalf): number {
  if (spring === 'open') return LAST_DAY_OF_A_COMMON_YEAR;
  return southernLatitude(latitude) ? MIDSUMMER_DAY_OF_YEAR - 1 : LAST_DAY_OF_A_COMMON_YEAR;
}

export interface DeriveInput {
  readonly latitude: number;
  readonly longitude: number;
  readonly days: readonly ArchiveDay[];
  readonly officialZone?:
    { readonly zone: string; readonly source: 'usda_phzm' | 'nrcan' } | undefined;
  readonly sourceNote: string;
  readonly computedAt: string;
}

function zoneOf(
  officialZone: DeriveInput['officialZone'],
  derivedZone: string,
): Pick<ClimateCell, 'hardiness_zone' | 'zone_source'> {
  if (officialZone === undefined) return { hardiness_zone: derivedZone, zone_source: 'derived' };
  return { hardiness_zone: officialZone.zone, zone_source: officialZone.source };
}

export function deriveClimateCell(input: DeriveInput): ClimateCell {
  const yearly = yearsInOrder(groupByYear(input.days));

  const springDays = presentDays(yearly, (year) => lastSpringFrostDay(year, input.latitude));
  const autumnDays = presentDays(yearly, (year) => firstAutumnFrostDay(year, input.latitude));
  const soilDays = presentDays(yearly, (year) => soilGateDay(year, input.latitude));
  const yearlyMinima = yearly
    .map((rows) => Math.min(...rows.map((row) => row.temperatureMinC)))
    .filter(Number.isFinite);

  const meanAnnualExtremeMinC =
    yearlyMinima.reduce((total, value) => total + value, 0) / yearlyMinima.length;
  const derivedZone = deriveHardinessZone(meanAnnualExtremeMinC);
  const lastSpringFrost = frostSpreadOrFallback(
    springDays,
    springFallbackDay(input.latitude, frostHalfOf(autumnDays)),
  );
  const firstAutumnFrost = frostSpreadOrFallback(
    autumnDays,
    autumnFallbackDay(input.latitude, frostHalfOf(springDays)),
  );

  return {
    cell_key: climateCellKey(input.latitude, input.longitude),
    latitude: input.latitude,
    longitude: input.longitude,
    ...zoneOf(input.officialZone, derivedZone),
    derived_hardiness_zone: derivedZone,
    mean_annual_extreme_min_c: Number(meanAnnualExtremeMinC.toFixed(1)),
    last_spring_frost: lastSpringFrost,
    first_autumn_frost: firstAutumnFrost,
    growing_season_days: growingSeasonLength(
      lastSpringFrost.p50_day_of_year,
      firstAutumnFrost.p50_day_of_year,
    ),
    soil_temp_10c_day_of_year: medianOrNull(soilDays),
    warm_nights_day_of_year: medianWarmNightsDay(yearly, input.latitude),
    ...warmSoilOf(yearly, input.latitude),
    source_note: input.sourceNote,
    computed_at: input.computedAt,
  };
}
