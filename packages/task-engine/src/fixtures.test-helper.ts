import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import type {
  ClimateCell,
  Forecast,
  ForecastDay,
  GardenSpace,
  Planting,
  UnitPreferences,
} from '@trellis/domain';
import { parseIsoDate } from '@trellis/domain';

import type { GenerationContext } from './context.js';

/**
 * Test helpers, kept out of the package's public surface.
 *
 * The crop records are the real curated ones rather than invented ones, because
 * a generator test against a made-up record proves the generator agrees with
 * the test author and nothing else.
 */
export async function realCrops(): Promise<
  ReadonlyMap<string, Awaited<ReturnType<typeof loadCropRecords>>['records'][number]>
> {
  const { records, failures } = await loadCropRecords(CROP_DIR);
  if (failures.length > 0)
    throw new Error(`Crop records failed to load: ${failures[0]?.problem ?? ''}`);
  return indexCropsBySlug(records);
}

/**
 * A climate cell with the real Minneapolis numbers, stated inline.
 *
 * Inline rather than read from `data/climate`, so a test asserting "a tender
 * crop waits for the ninetieth percentile" still fails loudly if the
 * derivation changes those percentiles, rather than quietly following them.
 */
export const MINNEAPOLIS: ClimateCell = {
  cell_key: '44.98,-93.26',
  latitude: 44.98,
  longitude: -93.26,
  hardiness_zone: '5a',
  zone_source: 'usda_phzm',
  derived_hardiness_zone: '5a',
  mean_annual_extreme_min_c: -28.8,
  // 9 April, 21 April and 3 May.
  last_spring_frost: { p10_day_of_year: 99, p50_day_of_year: 111, p90_day_of_year: 123 },
  first_autumn_frost: { p10_day_of_year: 268, p50_day_of_year: 287, p90_day_of_year: 299 },
  growing_season_days: 176,
  soil_temp_10c_day_of_year: 101,
  source_note: 'Inline test fixture matching the derived Minneapolis cell.',
  computed_at: '2026-08-07T00:00:00.000Z',
};

/** Builds a forecast day with sensible neutral values, overridden as a test needs. */
export function day(date: string, overrides: Partial<ForecastDay> = {}): ForecastDay {
  return {
    date,
    temperature_min_c: 7,
    temperature_max_c: 15,
    precipitation_mm: 0,
    precipitation_probability: null,
    soil_temperature_c: 11,
    // Dull by default, so a test that says nothing about the sun never trips the
    // ventilation rule by accident. A greenhouse test states its own share.
    sunshine_fraction: 0,
    frost_probability: 0,
    frost_band: 'none',
    frost_probability_resolution: 'multi_model',
    frost_member_count: 4,
    ...overrides,
  };
}

/** Builds a seven day forecast starting on a date. */
export function forecastFrom(
  dates: readonly string[],
  overrides: Partial<ForecastDay>[] = [],
): Forecast {
  return {
    cell_key: MINNEAPOLIS.cell_key,
    latitude: MINNEAPOLIS.latitude,
    longitude: MINNEAPOLIS.longitude,
    timezone: 'America/Chicago',
    issued_at: '2027-04-15T00:00:00.000Z',
    provenance: 'Test fixture.',
    days: dates.map((date, index) => day(date, overrides[index] ?? {})),
  };
}

/** A planting with the fields every test needs and nothing else. */
export function planting(
  overrides: Partial<Planting> & Pick<Planting, 'id' | 'crop_slug'>,
): Planting {
  return {
    container_id: 'bed',
    cultivar: undefined,
    quantity: 10,
    source: 'seed',
    status: 'planned',
    current_stage_key: 'sown',
    stage_entered_on: '2027-04-15',
    started_on: undefined,
    last_watered_on: undefined,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
    supply_marks: [],
    ...overrides,
  };
}

/**
 * An outdoor space in Minneapolis, under a name of its own.
 *
 * Exported because a garden of two spaces needs two of them and they have to
 * differ by identifier: every check the engine makes about which space a job
 * belongs to is made on that field.
 *
 * @param id - The space's identity.
 * @param plantings - What is growing in it.
 * @returns The space.
 */
export function outdoorSpaceNamed(id: string, plantings: readonly Planting[]): GardenSpace {
  return { ...outdoorSpace(plantings), id };
}

/** An outdoor space in Minneapolis holding whatever plantings a test supplies. */
function outdoorSpace(plantings: readonly Planting[]): GardenSpace {
  return {
    id: 'space-test',
    name: 'Test bed',
    exposure: 'outdoor',
    placement: 'backyard',
    location: {
      label: 'Minneapolis, MN',
      latitude: 44.98,
      longitude: -93.26,
      timezone: 'America/Chicago',
      country: 'US',
      admin1: 'Minnesota',
      source: 'manual',
    },
    aspect_degrees: 180,
    sun_hours_estimate: 7,
    shade_level: 'light',
    grow_light: 'none',
    greenhouse: undefined,
    greenhouse_readings: [],
    containers: [
      {
        id: 'bed',
        kind: 'raised_bed',
        label: 'test bed',
        depth_cm: 30,
        volume_l: 340,
        quantity: 1,
      },
    ],
    plantings: [...plantings],
  };
}

/**
 * The unit settings every generator test reads in unless it says otherwise.
 *
 * Metric on purpose, even though the fixture space is in the United States and
 * amendment A6 would default that account to imperial. An assertion about a
 * curated figure is clearest when the figure reads as the record states it, and
 * the tests that are actually about the gardener's choice set this themselves.
 */
export const METRIC_UNITS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** The same account reading the amendment's default for its own country. */
export const IMPERIAL_UNITS: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** The seven forecast dates a simulator run on 2027-04-15 covers. */
export const APRIL_DATES: readonly string[] = [
  '2027-04-15',
  '2027-04-16',
  '2027-04-17',
  '2027-04-18',
  '2027-04-19',
  '2027-04-20',
  '2027-04-21',
];

/** Assembles a context at a supplied date, with the clock injected and never read. */
export async function contextAt(
  isoDate: string,
  plantings: readonly Planting[],
  overrides: Partial<GenerationContext> = {},
): Promise<GenerationContext> {
  return {
    at: parseIsoDate(isoDate),
    units: METRIC_UNITS,
    space: outdoorSpace(plantings),
    crops: await realCrops(),
    climate: MINNEAPOLIS,
    forecast: forecastFrom(APRIL_DATES),
    // No budget by default, so every test that is not about the budget sees the
    // caps it always saw. A test about it states the band and the count.
    timeBudget: null,
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
    ...overrides,
  };
}
