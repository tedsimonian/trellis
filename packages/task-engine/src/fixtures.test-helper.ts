import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import { HARDENING_OFF_DAYS_BOUND } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Forecast,
  ForecastDay,
  GardenSpace,
  Planting,
  SlotValue,
  Task,
  TaskCandidate,
  UnitPreferences,
} from '@trellis/domain';
import {
  FORECAST_HORIZON_DAYS,
  HARDENING_FULL_DAY_HOURS,
  HEAT_RELIEF_VALUES,
  addDays,
  parseIsoDate,
} from '@trellis/domain';

import type { GenerationContext } from './context.js';
import { frostNightPhrase } from './frost-night.js';
import { heatReliefSteps, type TaskTemplate } from './templates.js';

/**
 * Test helpers, kept out of the package's public surface.
 *
 * The crop records are the real curated ones rather than invented ones, because
 * a generator test against a made-up record proves the generator agrees with
 * the test author and nothing else.
 */
/**
 * The curated catalogue, keyed by slug, as every helper here hands it over.
 *
 * Exported because `realCrops` returns it: a public signature naming a private
 * type is a caller that cannot write the type of what it was handed.
 */
export type CropIndex = ReadonlyMap<
  string,
  Awaited<ReturnType<typeof loadCropRecords>>['records'][number]
>;

/**
 * The catalogue, read from disk once for the life of the process.
 *
 * `data/crops` is thirty-five committed files that no test writes, so reading
 * and validating them again per call was thirty-five parses to reach a map that
 * could not have changed. `contextAt` awaits this on every context it builds,
 * and the tests that walk a whole sowing window build one per day: `seedAcross`
 * over the radish window is 188 of them, which is 6,580 parses to answer one
 * question about one bed. That file timed out against the 120 s per-test
 * ceiling on a loaded machine on 2026-08-22 and passed at 79 s on an idle one,
 * which is a ceiling too tight for the work rather than a defect in it.
 *
 * The promise is held rather than the map, so concurrent callers share one read
 * instead of racing several. Nothing mutates what comes back: the records are
 * readonly and the map is handed out as a `ReadonlyMap`.
 */
let catalogue: Promise<CropIndex> | null = null;

/**
 * Every curated crop record, keyed by slug.
 *
 * @returns The catalogue.
 */
export async function realCrops(): Promise<CropIndex> {
  catalogue ??= readCatalogue();
  return catalogue;
}

/**
 * The catalogue, actually read.
 *
 * Separate from the memo above so that the failure is thrown from the read
 * rather than from whichever caller happened to be first, and so the memo is
 * one line that a reader can see is a memo.
 *
 * @returns The catalogue.
 */
async function readCatalogue(): Promise<CropIndex> {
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
    // Null because no rule reads either yet: the two came back so a threshold
    // can be derived from recordings, and deriving one is a design decision.
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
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
    shade_up_until: undefined,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
    supply_marks: [],
    jobs_done: [],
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
    today: isoDate,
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

/** A Monday, so a week counted from it spells every weekday exactly once. */
const A_MONDAY = parseIsoDate('2027-04-12');

/** Days in a week, which is how many the sweep below has to spell. */
const DAYS_IN_A_WEEK = 7;

/**
 * The fewest nights ahead at which a frost is named by its weekday.
 *
 * One, because `frostNightPhrase` calls only the night of the pass tonight and
 * names every night past it by its weekday. Named so the sweep below asks for a
 * count the generator can really produce rather than one past the band's own
 * lookahead.
 */
const WEEKDAY_SHAPE_FROM_NIGHTS = 1;

/**
 * The longest phrase a frost task can name its own night with.
 *
 * Swept rather than typed, for the reason every other figure in the table below
 * is at the top of its own range: the caps have to be measured against the
 * widest thing the slot can hold. That is a weekday today, and it is
 * `frostNightPhrase` that decides which shapes exist, so a change there moves
 * this rather than leaving a gate measuring a phrase the product stopped
 * writing.
 */
const WIDEST_FROST_NIGHT = [
  frostNightPhrase(0, A_MONDAY),
  ...Array.from({ length: DAYS_IN_A_WEEK }, (_unused, day) =>
    frostNightPhrase(WEEKDAY_SHAPE_FROM_NIGHTS, addDays(A_MONDAY, day)),
  ),
].reduce((widest, phrase) => (phrase.length > widest.length ? phrase : widest));

/**
 * Every slot any template asks for, at a value that slot may really hold.
 *
 * One table rather than one per gate, because two gates now synthesise every
 * template in the catalogue and a template that gains a slot must fail both on
 * the same day. `copy-length.test.ts` reads it for the longest values a slot can
 * carry and overrides the three that come from curated records with the real
 * longest ones; `container-plurality.test.ts` reads it to render a sentence and
 * cares about none of the figures.
 *
 * The figures sit at the top of the range a curated record states, in the units
 * the records use. They are here to make the rendered string long rather than to
 * be right about any one crop: a spacing of 45 cm reads `18 in`, and a sowing
 * depth of 6 mm reads `1/4 in`, so a gate sees what the conversion layer will
 * actually print on both settings. The generator's own figures are checked
 * against the crop records by `validate.ts`, which is a different job.
 */
const TEMPLATE_SLOT_VALUES: Readonly<Record<string, SlotValue>> = {
  sow_depth: 6,
  spacing: 45,
  soil_temp_min: 10,
  weeks_to_planting_out: 6,
  days_since_last_sowing: 10,
  // The longest hardening-off run the crop schema's own bound permits, so the
  // card is measured against the longest day number and day count a curated
  // record could ever put on it rather than against the fourteen days every
  // record states today.
  hardening_days: HARDENING_OFF_DAYS_BOUND.max,
  hardening_day: HARDENING_OFF_DAYS_BOUND.max,
  // The most hours a day of the run can ever ask for, which is where the ramp
  // stops climbing.
  outdoor_hours: HARDENING_FULL_DAY_HOURS.max,
  // A date slot as the generator actually writes one, which is an ISO date and
  // not a friendlier short form. Measuring the short form would let a template
  // pass a length gate and overflow the card in the simulator.
  planting_out_date: '2027-05-12',
  needed_by: '2027-04-19',
  // Every plant of one crop in a space, because the acquisition task counts
  // across plantings rather than per planting. Forty is the largest planting
  // quantity in the committed fixture gardens.
  plant_count: 40,
  // The whole of a raised bed, which is the largest container volume the
  // committed fixture gardens hold.
  medium_volume: 340,
  water_depth: 25,
  water_per_area: 25,
  rain_depth: 2,
  frost_night: WIDEST_FROST_NIGHT,
  frost_probability_percent: 65,
  temperature_min: -1,
  day_temp_min: 21,
  day_temp_max: 27,
  night_temp_min: 16,
  night_temp_max: 18,
  damage_temp_min: 10,
  // The two figures the ventilation task states, both at their widest reading.
  // 37.8 C is 100 F, the only three-digit figure the imperial reading of an
  // outdoor maximum can produce, and the ceiling is the highest ventilation
  // trigger any curated greenhouse target carries.
  outdoor_max: 37.8,
  crop_ceiling: 27,
  run_days: FORECAST_HORIZON_DAYS,
  peak_temperature: 37.8,
  onset_temperature: 26.7,
  relief_steps: heatReliefSteps(HEAT_RELIEF_VALUES),
  // The day the missed job's window closed, written the way the generator
  // writes every other date slot, which is an ISO date.
  closed_on: '2027-04-19',
  // The three a gate that measures length reads from the curated records
  // instead. Stated here so a gate that does not care about length still has
  // something to render, and so a template that gains one of them fails on the
  // missing slot rather than on a blank.
  plant_name: 'radish',
  container_label: 'raised bed by the porch',
  // A fourth read from the curated records by the gate that measures length: the
  // question a stage's own entry condition asks. Stated here so a gate that does
  // not care about length still has something to render.
  observation: 'Can you see a line of small green shoots along the row?',
  support_kind: 'cane',
  medium_name: 'potting compost',
  fault_names: 'splitting',
  ripeness_detail: 'The root shoulders stand proud of the soil.',
  job: 'sow',
};

/**
 * A candidate carrying nothing but what synthesis reads, so the copy is the only
 * variable.
 *
 * Every slot the template asks for and not one more, taken from
 * `TEMPLATE_SLOT_VALUES` unless the caller overrides it. A template asking for a
 * slot neither side names throws here rather than rendering a blank, which is
 * how a new slot reaches both gates the day it lands.
 *
 * @param template - The template being rendered.
 * @param overrides - Slot values this gate supplies for itself.
 * @returns The candidate to hand to `synthesise`.
 */
export function candidateForTemplate(
  template: TaskTemplate,
  overrides: Readonly<Record<string, SlotValue>> = {},
): TaskCandidate {
  const source: Readonly<Record<string, SlotValue>> = { ...TEMPLATE_SLOT_VALUES, ...overrides };
  const slot_values: Record<string, SlotValue> = {};
  for (const slot of template.required_slots) {
    const value = source[slot];
    if (value === undefined) {
      throw new Error(
        `Template ${template.id} needs a ${slot} slot and the test fixtures have no value for it. ` +
          'Add one to TEMPLATE_SLOT_VALUES, at the longest value that slot may hold.',
      );
    }
    slot_values[slot] = value;
  }
  return {
    id: `candidate-${template.id}`,
    garden_space_id: 'space-test',
    planting_id: 'planting-test',
    subject_task_id: null,
    family: template.family,
    rule_id: `rule-${template.id}`,
    template_id: template.id,
    slot_values,
    urgency: 3,
    weather_dependent: false,
    window_start: parseIsoDate('2027-04-15'),
    window_end: parseIsoDate('2027-04-22'),
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'A gate that renders every template does not re-test a precondition.',
    },
  };
}

/** Every line of a synthesised task a gardener ever reads. */
export function taskProse(task: Task): readonly string[] {
  return [
    task.headline,
    task.card_body,
    task.instructions,
    task.diary_headline ?? '',
    task.diary_note ?? '',
    task.success_criterion,
  ];
}
