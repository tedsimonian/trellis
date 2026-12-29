import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import {
  addDays,
  type CalendarDay,
  calendarDay,
  type ClimateCell,
  type ForecastDay,
  forecastDaySchema,
  type ForecastReading,
  formatIsoDate,
  FORECAST_HORIZON_DAYS,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';

import { type DayPage, type PlaceClimate, planDayPage } from './day-page.js';
import {
  type AnswerOutcome,
  placeOf,
  type StoredGarden,
  type StoredTask,
} from './stored-garden.js';
import type { PageTask } from './written-task.js';

export const MINNEAPOLIS = { latitude: 44.98, longitude: -93.26 };

const MILD_NIGHT_C = 9;

const MILD_DAY_C = 19;

const FROSTY_NIGHT_C = -1.5;

const ENSEMBLE_MEMBERS = 51;

const crops = indexCropsBySlug((await loadCropRecords()).records);

const cells = await loadClimateCells();

export function cellAt({ latitude, longitude }: typeof MINNEAPOLIS): ClimateCell {
  const cell = cells.get(climateCellKey(latitude, longitude));
  if (cell === undefined) throw new Error('The sample place has no derived climate.');
  return cell;
}

export type Night = 'clear' | 'watch' | 'elevated' | 'frosty' | 'no_answer' | 'no_row';

const FROST_BY_NIGHT = {
  clear: { frost_probability: 0, frost_band: 'none', frost_member_count: ENSEMBLE_MEMBERS },
  watch: { frost_probability: 0.15, frost_band: 'watch', frost_member_count: ENSEMBLE_MEMBERS },
  elevated: {
    frost_probability: 0.45,
    frost_band: 'elevated',
    frost_member_count: ENSEMBLE_MEMBERS,
  },
  frosty: { frost_probability: 0.9, frost_band: 'high', frost_member_count: ENSEMBLE_MEMBERS },
  no_answer: { frost_probability: null, frost_band: null, frost_member_count: 0 },
} as const;

function forecastDayFor(date: CalendarDay, night: Exclude<Night, 'no_row'>): ForecastDay {
  return forecastDaySchema.parse({
    date,
    temperature_min_c: night === 'frosty' ? FROSTY_NIGHT_C : MILD_NIGHT_C,
    temperature_max_c: MILD_DAY_C,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: MILD_DAY_C,
    reference_evapotranspiration_mm: 3,
    frost_probability_resolution: 'ensemble',
    ...FROST_BY_NIGHT[night],
  });
}

export type Nights = Readonly<Record<string, Night>>;

/** Builds a forecast whose nights are clear unless `nights` says otherwise. */
export function forecastFrom(
  today: CalendarDay,
  nights: Nights,
  place = MINNEAPOLIS,
): ForecastReading {
  const days = Array.from({ length: FORECAST_HORIZON_DAYS }, (_, ahead) =>
    formatIsoDate(addDays(parseIsoDate(today), ahead)),
  ).flatMap((date) => {
    const night = nights[date] ?? 'clear';
    return night === 'no_row' ? [] : [forecastDayFor(date, night)];
  });
  return readForecast({
    cell_key: climateCellKey(place.latitude, place.longitude),
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: 'America/Chicago',
    issued_at: `${today}T06:00:00Z`,
    provenance: 'a sample forecast',
    days,
    recent_rain: [],
  });
}

export interface PageAsked {
  readonly today: string;
  readonly nights?: Nights | 'the_read_failed';
  readonly forecast?: ForecastReading;
  readonly climate?: ClimateCell | 'the_read_failed';
  readonly crops?: 'no_record_was_read';
}

function placeAsked(garden: StoredGarden): typeof MINNEAPOLIS {
  return placeOf(garden) ?? MINNEAPOLIS;
}

function forecastRead(
  place: typeof MINNEAPOLIS,
  today: CalendarDay,
  nights: PageAsked['nights'] = {},
): ForecastReading | null {
  return nights === 'the_read_failed' ? null : forecastFrom(today, nights, place);
}

function climateRead(climate: PageAsked['climate'] = cellAt(MINNEAPOLIS)): PlaceClimate | null {
  if (climate === 'the_read_failed') return null;
  return { stored: climate, guarded: guardFrostDates(climate).cell };
}

export function pageFor(garden: StoredGarden, asked: PageAsked): DayPage {
  const today = calendarDay(asked.today);
  const place = placeAsked(garden);
  return planDayPage({
    garden,
    today,
    crops: asked.crops === undefined ? crops : new Map(),
    cellKey: climateCellKey(place.latitude, place.longitude),
    climate: climateRead(asked.climate),
    forecast: asked.forecast ?? forecastRead(place, today, asked.nights),
  });
}

function isSameRow(row: StoredTask, task: PageTask, today: CalendarDay): boolean {
  return row.local_date === today && row.job_key === task.job_key && row.asking === task.asking;
}

function rowFor(task: PageTask, today: CalendarDay): StoredTask {
  const { job_key, asking, candidate, withdrawn_reason } = task;
  return { local_date: today, job_key, asking, candidate, withdrawn_reason, outcome: null };
}

/** Stores a page the way the database does: one row a job a day, and never over an answered row. */
export function gardenWithPage(
  garden: StoredGarden,
  page: DayPage,
  today: CalendarDay,
): StoredGarden {
  const fresh = page.tasks.filter(
    (task) => !garden.tasks.some((row) => isSameRow(row, task, today) && row.outcome !== null),
  );
  const kept = garden.tasks.filter((row) => !fresh.some((task) => isSameRow(row, task, today)));
  return { ...garden, tasks: [...kept, ...fresh.map((task) => rowFor(task, today))] };
}

export function gardenAfterPage(garden: StoredGarden, asked: PageAsked): StoredGarden {
  return gardenWithPage(garden, pageFor(garden, asked), calendarDay(asked.today));
}

export function openRows(garden: StoredGarden, today: string): readonly StoredTask[] {
  return garden.tasks.filter(
    (row) => row.local_date === today && row.outcome === null && row.withdrawn_reason === null,
  );
}

export type WhichRow = (row: StoredTask) => boolean;

export function gardenAfterAnswer(
  garden: StoredGarden,
  outcome: AnswerOutcome,
  which: WhichRow,
): StoredGarden {
  return {
    ...garden,
    tasks: garden.tasks.map((row) =>
      row.outcome === null && row.withdrawn_reason === null && which(row)
        ? { ...row, outcome }
        : row,
    ),
  };
}

export const SAMPLE_GARDEN: StoredGarden = {
  person_id: 'person',
  place_name: 'Minneapolis',
  ...MINNEAPOLIS,
  timezone: 'America/Chicago',
  country_code: 'US',
  length_unit: null,
  temperature_unit: null,
  spaces: [
    { id: 'garden', name: 'Back garden', setting: 'outdoors' },
    { id: 'kitchen', name: 'Kitchen', setting: 'indoors' },
  ],
  containers: [
    { id: 'bed', space_id: 'garden', name: null, shape: 'Raised bed', material: 'Wood' },
    { id: 'pot', space_id: 'garden', name: null, shape: 'Round', material: 'Terracotta' },
    { id: 'sill', space_id: 'kitchen', name: null, shape: 'Long', material: 'Plastic' },
  ],
  plantings: [
    plantingRow('corn', 'bed', { plant_id: 'sweetcorn', started_as: 'seed' }),
    plantingRow('courgette', 'pot', { plant_id: 'courgette', started_as: 'young_plant' }),
    plantingRow('basil', 'sill', { plant_id: 'basil', started_as: 'young_plant' }),
  ],
  tasks: [],
};

function plantingRow(
  id: string,
  containerId: string,
  start: Pick<StoredGarden['plantings'][number], 'plant_id' | 'started_as'>,
): StoredGarden['plantings'][number] {
  return {
    id,
    space_id: containerId === 'sill' ? 'kitchen' : 'garden',
    container_id: containerId,
    catalogue_version: '1',
    added_on: calendarDay('2027-04-20'),
    ...start,
  };
}
