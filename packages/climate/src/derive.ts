import {
  AUTUMN_FROST_DERIVATION_THRESHOLD_C,
  AUTUMN_FROST_SAFETY_MARGIN_DAYS,
  SPRING_FROST_DERIVATION_THRESHOLD_C,
  dayOfYear,
  parseIsoDate,
  type ClimateCell,
  type FrostDateBand,
} from '@trellis/domain';

import { climateCellKey } from './cell.js';
import { deriveHardinessZone } from './zone.js';

/**
 * The day of year that separates the spring half of the year from the autumn
 * half, in the northern hemisphere.
 *
 * The spring search runs forward to this day and the autumn search runs forward
 * from it. Without a divider, a warm October night would be mistaken for the
 * end of the spring frost season. Day 182 is the start of July, which is past
 * the last spring frost and before the first autumn frost everywhere the
 * product runs.
 */
const MIDSUMMER_DAY_OF_YEAR = 182;

/** The soil temperature that a warm-soil crop waits for, in Celsius. */
const SOIL_TEMPERATURE_GATE_C = 10;

/** One daily row of the reanalysis archive. */
export interface ArchiveDay {
  readonly date: string;
  readonly temperatureMinC: number;
  readonly soilTemperatureC: number | null;
}

/** The percentiles a frost band carries, as fractions. */
const BAND_PERCENTILES = { p10: 0.1, p50: 0.5, p90: 0.9 } as const;

/**
 * The value at a percentile of a sorted sample, by nearest rank.
 *
 * Nearest rank rather than linear interpolation, because a frost date is a day
 * that actually happened in one of the years in the sample. Interpolating
 * between two of them would produce a date on which no frost was ever recorded,
 * which is the same synthesis the crop records are forbidden from doing.
 *
 * @param sortedAscending - The sample, already sorted.
 * @param fraction - The percentile, 0 to 1.
 * @returns The observed value at that rank.
 */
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

/**
 * The last spring frost of one year, as a day of year.
 *
 * Defined as the last day before midsummer whose minimum temperature crossed
 * the freezing threshold. Zero Celsius is the right threshold in spring because
 * a spring frost kills tissue outright, and because the number a gardener knows
 * as "the last frost date" is a freezing date.
 *
 * @returns The day of year, or null when the year saw no spring frost at all.
 */
function lastSpringFrostDay(year: readonly ArchiveDay[]): number | null {
  let last: number | null = null;
  for (const day of year) {
    const doy = dayOfYear(parseIsoDate(day.date));
    if (doy >= MIDSUMMER_DAY_OF_YEAR) break;
    if (day.temperatureMinC <= SPRING_FROST_DERIVATION_THRESHOLD_C) last = doy;
  }
  return last;
}

/**
 * The first autumn frost of one year, as a day of year.
 *
 * Two things differ from the spring calculation, and both are deliberate.
 *
 * The threshold is 1.5 C rather than 0 C, because a grid cell reports the air
 * temperature at two metres and a clear still night is colder at ground level
 * than at the thermometer. A reading of 1.5 C at two metres is a frost on the
 * ground, and in autumn the cost of missing one is a whole crop rather than a
 * delayed sowing.
 *
 * The result then has a further safety margin subtracted, for the same reason.
 * Plan section 7.7 point 4: the conservative end for irreversible actions.
 *
 * @returns The day of year, or null when the year saw no autumn frost.
 */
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

/** The first day of the year on which soil at the reference depth reached the gate. */
function soilGateDay(year: readonly ArchiveDay[]): number | null {
  for (const day of year) {
    if (day.soilTemperatureC === null) continue;
    if (day.soilTemperatureC >= SOIL_TEMPERATURE_GATE_C) return dayOfYear(parseIsoDate(day.date));
  }
  return null;
}

/** Everything the derivation needs that is not in the archive itself. */
export interface DeriveInput {
  readonly latitude: number;
  readonly longitude: number;
  readonly days: readonly ArchiveDay[];
  /** The official zone, where one exists. The derived zone never overwrites it. */
  readonly officialZone?:
    { readonly zone: string; readonly source: 'usda_phzm' | 'nrcan' } | undefined;
  readonly sourceNote: string;
  readonly computedAt: string;
}

/**
 * Turns a reanalysis archive into a precomputed climate cell.
 *
 * Every number in the result is measured or counted. Nothing is assumed from a
 * zone map, a published table, or a rule of thumb, which is what makes the
 * result checkable: re-running the derivation on the same archive must produce
 * the same cell.
 *
 * @param input - The archive and the metadata that describes where it came from.
 * @returns The cell, ready to be written to `data/climate`.
 */
export function deriveClimateCell(input: DeriveInput): ClimateCell {
  const byYear = groupByYear(input.days);
  const years = [...byYear.keys()].sort((left, right) => left - right);

  const springDays: number[] = [];
  const autumnDays: number[] = [];
  const soilDays: number[] = [];
  const yearlyMinima: number[] = [];

  for (const year of years) {
    const rows = (byYear.get(year) ?? []).sort((left, right) =>
      left.date.localeCompare(right.date),
    );
    const spring = lastSpringFrostDay(rows);
    const autumn = firstAutumnFrostDay(rows);
    const soil = soilGateDay(rows);
    if (spring !== null) springDays.push(spring);
    if (autumn !== null) autumnDays.push(autumn);
    if (soil !== null) soilDays.push(soil);
    const minimum = Math.min(...rows.map((row) => row.temperatureMinC));
    if (Number.isFinite(minimum)) yearlyMinima.push(minimum);
  }

  if (springDays.length === 0 || autumnDays.length === 0) {
    throw new Error(
      'The archive holds no frost in one half of the year. The location is outside the range this derivation covers.',
    );
  }

  const meanAnnualExtremeMinC =
    yearlyMinima.reduce((total, value) => total + value, 0) / yearlyMinima.length;
  const derivedZone = deriveHardinessZone(meanAnnualExtremeMinC);
  const lastSpringFrost = toBand(springDays);
  const firstAutumnFrost = toBand(autumnDays);
  const sortedSoil = [...soilDays].sort((left, right) => left - right);

  return {
    cell_key: climateCellKey(input.latitude, input.longitude),
    latitude: input.latitude,
    longitude: input.longitude,
    hardiness_zone: input.officialZone?.zone ?? derivedZone,
    zone_source: input.officialZone?.source ?? 'derived',
    derived_hardiness_zone: derivedZone,
    mean_annual_extreme_min_c: Number(meanAnnualExtremeMinC.toFixed(1)),
    last_spring_frost: lastSpringFrost,
    first_autumn_frost: firstAutumnFrost,
    growing_season_days: firstAutumnFrost.p50_day_of_year - lastSpringFrost.p50_day_of_year,
    soil_temp_10c_day_of_year:
      sortedSoil.length === 0 ? null : percentile(sortedSoil, BAND_PERCENTILES.p50),
    source_note: input.sourceNote,
    computed_at: input.computedAt,
  };
}
