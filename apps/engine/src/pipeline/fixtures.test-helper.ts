import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  readForecast,
  type ForecastReading,
  type FrostAnsweredDay,
  type GardenSpace,
  type Planting,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';

/**
 * The two shapes the pipeline tests are written against.
 *
 * Both carry every field the domain declares, because a partial cast would let
 * a field the pipeline reads go missing without the compiler saying so.
 */

/** The space every fixture belongs to. */
export const SPACE_ID = '11111111-1111-4111-8111-111111111111';

/** A window wide enough that a test decides whether it is open, not the clock. */
const WINDOW_START = new Date('2027-04-14T00:00:00Z');
const WINDOW_END = new Date('2027-04-20T00:00:00Z');

/** What one candidate looks like, before anything has judged it. */
export function candidate(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return {
    id: 'candidate-1',
    garden_space_id: SPACE_ID,
    planting_id: 'planting-1',
    // A watering job asks about a plant. Only `observe.confirm` names a task.
    subject_task_id: null,
    family: 'water.outdoor',
    rule_id: 'ruleWater',
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    urgency: 3,
    weather_dependent: true,
    window_start: WINDOW_START,
    window_end: WINDOW_END,
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'four days with no rain in them',
    },
    ...overrides,
  };
}

/** What one released task looks like. */
export function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    garden_space_id: SPACE_ID,
    planting_id: 'planting-1',
    subject_task_id: null,
    candidate_id: 'candidate-1',
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    crop_version: 1,
    headline: 'Water the tomatoes',
    card_body: 'Nothing has fallen for four days.',
    instructions: 'Water at the base until the soil is damp a finger deep.',
    diary_headline: 'Watered the tomatoes',
    diary_note: 'Four dry days, so they were watered at the base.',
    success_criterion: 'The soil is damp a finger deep an hour later.',
    urgency: 3,
    weather_dependent: true,
    window_start: WINDOW_START,
    window_end: WINDOW_END,
    status: 'released',
    created_at: WINDOW_START,
    ...overrides,
  };
}

/** The bed both `planting-1` and `planting-2` stand in. */
const BED_ID = 'container-bed';

/** A second bed, which one sheet of fleece and one watering can do not reach. */
const OTHER_BED_ID = 'container-other-bed';

/** One plant, with the fields the pipeline reads and nothing else invented. */
function plant(id: string, cropSlug: string, containerId: string): Planting {
  return {
    id,
    crop_slug: cropSlug,
    container_id: containerId,
    cultivar: undefined,
    quantity: 4,
    source: 'seed',
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: '2027-04-10',
    started_on: '2027-04-05',
    last_watered_on: undefined,
    shade_up_until: undefined,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

/**
 * The space the pipeline fixtures belong to, with two beds in it.
 *
 * Revalidation pairs an open task with today's candidate through
 * `jobSubjectKey`, which is the same call the duplicate rule makes, and only a
 * space can answer it: two plants of different crops in one bed are one frost
 * job and two watering jobs, and a plant in the other bed is neither.
 */
export function space(): GardenSpace {
  return {
    id: SPACE_ID,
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
        id: BED_ID,
        kind: 'raised_bed',
        label: 'test bed',
        depth_cm: 30,
        volume_l: 340,
        quantity: 1,
      },
      {
        id: OTHER_BED_ID,
        kind: 'raised_bed',
        label: 'other bed',
        depth_cm: 30,
        volume_l: 340,
        quantity: 1,
      },
    ],
    plantings: [
      plant('planting-1', 'cherry-tomato', BED_ID),
      plant('planting-2', 'radish', BED_ID),
      plant('planting-3', 'lettuce', OTHER_BED_ID),
    ],
  };
}

/** The cell every forecast fixture here is for, which is the fixture garden's own. */
export const CELL_KEY = '44.98_-93.26';

/**
 * One ordinary April day, well clear of freezing, with every model answering.
 *
 * Answered on purpose. A day the models were silent about is a fact a reader has
 * to narrow before it can read a band at all, so a fixture that carried one by
 * default would quietly change what several judgements do.
 *
 * @param date - The calendar day, as `YYYY-MM-DD`.
 * @returns The row.
 */
export function answeredDay(date: string): FrostAnsweredDay {
  return {
    date,
    temperature_min_c: 7,
    temperature_max_c: 15,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 11,
    sunshine_fraction: 0,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'multi_model',
    frost_member_count: 4,
  };
}

/**
 * A run of those days, from a first date.
 *
 * @param from - The first day, as `YYYY-MM-DD`.
 * @param days - How many consecutive days to write.
 * @returns The forecast.
 */
export function answeredForecast(from: string, days: number): ForecastReading {
  const first = parseIsoDate(from);
  return readForecast({
    cell_key: CELL_KEY,
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    issued_at: `${from}T00:00:00.000Z`,
    provenance: 'Test fixture.',
    days: Array.from({ length: days }, (_, index) =>
      answeredDay(formatIsoDate(addDays(first, index))),
    ),
  });
}
