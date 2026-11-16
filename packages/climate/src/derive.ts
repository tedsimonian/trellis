import {
  dayOfYear,
  parseIsoDate,
  SOIL_TEMPERATURE_GATE_C,
  TENDER_PLANT_OUT_MIN_NIGHT_C,
  WARM_SOIL_TEMPERATURE_C,
  type ClimateCell,
  type FrostDateBand,
} from '@trellis/domain';

import { climateCellKey } from './cell.js';
import { deriveHardinessZone } from './zone.js';

// The error has no fixed sign across stations, so nothing downstream may assume a direction.
const SPRING_FROST_DERIVATION_THRESHOLD_C = 0;

/** A grid cell reads air at two metres, and a still clear night is colder at ground level than that. */
export const AUTUMN_FROST_DERIVATION_THRESHOLD_C = 1.5;

export const AUTUMN_FROST_SAFETY_MARGIN_DAYS = 7;

// Day 182 is the start of July, past the last spring frost and before the first autumn frost everywhere the product runs.
const MIDSUMMER_DAY_OF_YEAR = 182;

export class PlaceNotCoveredError extends Error {
  constructor(reason: string) {
    super(`This place is outside what Trellis covers yet: ${reason}.`);
    this.name = 'PlaceNotCoveredError';
  }
}

export interface ArchiveDay {
  readonly date: string;
  readonly temperatureMinC: number;
  readonly soilTemperatureC: number | null;
}

const BAND_PERCENTILES = { p10: 0.1, p50: 0.5, p90: 0.9 } as const;

export function percentile(sortedAscending: readonly number[], fraction: number): number {
  if (sortedAscending.length === 0) throw new Error('A percentile needs at least one observation.');
  const rank = Math.ceil(fraction * sortedAscending.length);
  const index = Math.min(sortedAscending.length - 1, Math.max(0, rank - 1));
  const value = sortedAscending[index];
  if (value === undefined) throw new Error('Percentile index fell outside the sample.');
  return value;
}

function toBand(daysOfYear: readonly number[]): FrostDateBand {
  const sorted = [...daysOfYear].sort((left, right) => left - right);
  return {
    p10_day_of_year: percentile(sorted, BAND_PERCENTILES.p10),
    p50_day_of_year: percentile(sorted, BAND_PERCENTILES.p50),
    p90_day_of_year: percentile(sorted, BAND_PERCENTILES.p90),
  };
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

function lastSpringFrostDay(year: readonly ArchiveDay[]): number | null {
  let last: number | null = null;
  for (const day of year) {
    const doy = dayOfYear(parseIsoDate(day.date));
    if (doy >= MIDSUMMER_DAY_OF_YEAR) break;
    if (day.temperatureMinC <= SPRING_FROST_DERIVATION_THRESHOLD_C) last = doy;
  }
  return last;
}

// A grid cell reports air temperature at two metres, and on a clear still night 1.5 C there is a frost on the ground.
function firstAutumnFrostDay(year: readonly ArchiveDay[]): number | null {
  for (const day of year) {
    const doy = dayOfYear(parseIsoDate(day.date));
    if (doy < MIDSUMMER_DAY_OF_YEAR) continue;
    if (day.temperatureMinC <= AUTUMN_FROST_DERIVATION_THRESHOLD_C) {
      return Math.max(1, doy - AUTUMN_FROST_SAFETY_MARGIN_DAYS);
    }
  }
  return null;
}

function firstDaySoilReaches(year: readonly ArchiveDay[], minimumC: number): number | null {
  for (const day of year) {
    if (day.soilTemperatureC === null) continue;
    if (day.soilTemperatureC >= minimumC) return dayOfYear(parseIsoDate(day.date));
  }
  return null;
}

function soilGateDay(year: readonly ArchiveDay[]): number | null {
  return firstDaySoilReaches(year, SOIL_TEMPERATURE_GATE_C);
}

function warmSoilDay(year: readonly ArchiveDay[]): number | null {
  return firstDaySoilReaches(year, WARM_SOIL_TEMPERATURE_C);
}

// The day after the last night under the tender line before midsummer, so no night after it holds a plant back. A year still cold at midsummer counts as midsummer.
function warmNightsDay(year: readonly ArchiveDay[]): number {
  const lastColdNight = Math.max(
    0,
    ...year
      .filter((day) => day.temperatureMinC < TENDER_PLANT_OUT_MIN_NIGHT_C)
      .map((day) => dayOfYear(parseIsoDate(day.date)))
      .filter((doy) => doy < MIDSUMMER_DAY_OF_YEAR),
  );
  return lastColdNight + 1;
}

function medianWarmNightsDay(years: readonly (readonly ArchiveDay[])[]): number | null {
  const median = medianOrNull(years.map(warmNightsDay));
  return median === MIDSUMMER_DAY_OF_YEAR ? null : median;
}

function hasSoilReadings(year: readonly ArchiveDay[]): boolean {
  return year.some((day) => day.soilTemperatureC !== null);
}

function warmSoilOf(
  years: readonly (readonly ArchiveDay[])[],
): Pick<ClimateCell, 'warm_soil_day_of_year' | 'warm_soil_never'> {
  const measured = years.filter(hasSoilReadings);
  if (measured.length === 0) return { warm_soil_day_of_year: null, warm_soil_never: null };
  const reached = presentDays(measured, warmSoilDay);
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
    BAND_PERCENTILES.p50,
  );
}

export function refuseSouthernLatitude(latitude: number): void {
  if (latitude < 0) throw new PlaceNotCoveredError('it is in the southern hemisphere');
}

function refuseFrostFreeHalf(springDays: readonly number[], autumnDays: readonly number[]): void {
  if (springDays.length === 0 || autumnDays.length === 0) {
    throw new PlaceNotCoveredError('the archive holds no frost in one half of the year');
  }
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
  refuseSouthernLatitude(input.latitude);
  const yearly = yearsInOrder(groupByYear(input.days));

  const springDays = presentDays(yearly, lastSpringFrostDay);
  const autumnDays = presentDays(yearly, firstAutumnFrostDay);
  const soilDays = presentDays(yearly, soilGateDay);
  const yearlyMinima = yearly
    .map((rows) => Math.min(...rows.map((row) => row.temperatureMinC)))
    .filter(Number.isFinite);

  refuseFrostFreeHalf(springDays, autumnDays);

  const meanAnnualExtremeMinC =
    yearlyMinima.reduce((total, value) => total + value, 0) / yearlyMinima.length;
  const derivedZone = deriveHardinessZone(meanAnnualExtremeMinC);
  const lastSpringFrost = toBand(springDays);
  const firstAutumnFrost = toBand(autumnDays);

  return {
    cell_key: climateCellKey(input.latitude, input.longitude),
    latitude: input.latitude,
    longitude: input.longitude,
    ...zoneOf(input.officialZone, derivedZone),
    derived_hardiness_zone: derivedZone,
    mean_annual_extreme_min_c: Number(meanAnnualExtremeMinC.toFixed(1)),
    last_spring_frost: lastSpringFrost,
    first_autumn_frost: firstAutumnFrost,
    growing_season_days: firstAutumnFrost.p50_day_of_year - lastSpringFrost.p50_day_of_year,
    soil_temp_10c_day_of_year: medianOrNull(soilDays),
    warm_nights_day_of_year: medianWarmNightsDay(yearly),
    ...warmSoilOf(yearly),
    source_note: input.sourceNote,
    computed_at: input.computedAt,
  };
}
