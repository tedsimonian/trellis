import {
  type CalendarDay,
  differenceInDays,
  facesTheOutdoorNight,
  type ForecastDay,
  type ForecastReading,
  type GardenSpace,
  hasEnded,
  lastUsableDate,
  nightWasAnswered,
  parseIsoDate,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import { frostNightPhrase, frostProtectionOf, plantingIdsWateredBy } from '@trellis/task-engine';

import {
  decideFrostJob,
  type FrostDecision,
  type FrostPlace,
  type FrostPlants,
} from './frost-decision.js';
import { isFrostJob, type ShownJob, wasDone } from './job-history.js';
import type { StoredGarden, StoredPlanting } from './stored-garden.js';

const WHOLE_PERCENT = 100;

const CELL_ROW_PREFIX = 'cell:';

export interface FrostView {
  readonly today: CalendarDay;
  readonly cellKey: string;
  readonly place: Extract<FrostPlace, 'same_place' | 'frost_free'>;
  readonly garden: Pick<StoredGarden, 'spaces' | 'plantings'>;
  readonly spaces: readonly GardenSpace[];
  readonly forecast: ForecastReading | null;
}

/** Reads the plants a frost job names, which its slots list when it covers more than one. */
function plantsNamedBy(candidate: TaskCandidate): readonly string[] {
  return plantingIdsWateredBy(candidate);
}

function placeOfJob(candidate: TaskCandidate, view: FrostView): FrostPlace {
  if (view.place === 'frost_free') return 'frost_free';
  const here = `${CELL_ROW_PREFIX}${view.cellKey}:`;
  const rows = candidate.justification.weather_rows;
  return rows.every((row) => row.startsWith(here)) ? 'same_place' : 'another_place';
}

function hasFinished(planting: Planting | undefined): boolean {
  return (
    planting !== undefined && hasEnded(planting.status) && planting.ending_awaits_answer !== true
  );
}

function facesTheNight(stored: StoredPlanting, view: FrostView): boolean {
  const setting = view.garden.spaces.find((space) => space.id === stored.space_id)?.setting;
  return facesTheOutdoorNight(setting === 'indoors' ? 'indoor' : 'outdoor');
}

/**
 * Reports whether a plant is still where the frost can reach it. A plant the engine cannot
 * describe today counts as out while it is in the garden and not indoors, so a missing crop record
 * never uncovers it.
 */
function isStillOut(plantingId: string, view: FrostView): boolean {
  const stored = view.garden.plantings.find((planting) => planting.id === plantingId);
  if (stored === undefined || !facesTheNight(stored, view)) return false;
  const described = view.spaces
    .flatMap((space) => space.plantings)
    .find((planting) => planting.id === plantingId);
  return !hasFinished(described);
}

function plantsOfJob(candidate: TaskCandidate, view: FrostView): FrostPlants {
  return plantsNamedBy(candidate).some((id) => isStillOut(id, view)) ? 'some_out' : 'none_out';
}

/** Gathers the facts about a shown frost job and hands them to {@link decideFrostJob}. */
export function judgeFrostJob(job: ShownJob, view: FrostView): FrostDecision {
  const night = lastUsableDate(job.candidate);
  return decideFrostJob({
    night,
    today: view.today,
    answeredDone: wasDone(job),
    place: placeOfJob(job.candidate, view),
    plants: plantsOfJob(job.candidate, view),
    forecastForTheNight: view.forecast?.days.on(night),
  });
}

function figuresOf(day: ForecastDay | undefined): Partial<TaskCandidate['slot_values']> {
  if (day === undefined || !nightWasAnswered(day)) return {};
  return {
    frost_probability_percent: Math.round(day.night_ahead.frost_probability * WHOLE_PERCENT),
    temperature_min: day.night_ahead.temperature_min_c,
  };
}

/**
 * Rewrites a kept frost job for today: which night it means, counted from today, and the newest
 * figures for that night where the forecast gave them.
 */
export function frostJobAsToldToday(
  candidate: TaskCandidate,
  today: CalendarDay,
  forecast: ForecastReading | null,
): TaskCandidate {
  const night = lastUsableDate(candidate);
  const nightDate = parseIsoDate(night);
  const nightsAway = differenceInDays(parseIsoDate(today), nightDate);
  return {
    ...candidate,
    slot_values: {
      ...candidate.slot_values,
      ...figuresOf(forecast?.days.on(night)),
      frost_night: frostNightPhrase(nightsAway, nightDate),
    },
  };
}

function protectsThePlant(candidate: TaskCandidate): boolean {
  return frostProtectionOf(candidate.template_id) !== null;
}

function doesTheSameWork(done: TaskCandidate, asked: TaskCandidate): boolean {
  return (
    done.template_id === asked.template_id || (protectsThePlant(done) && protectsThePlant(asked))
  );
}

function coversTheSameNight(done: TaskCandidate, asked: TaskCandidate): boolean {
  if (lastUsableDate(done) !== lastUsableDate(asked) || !doesTheSameWork(done, asked)) return false;
  const covered = new Set(plantsNamedBy(done));
  return plantsNamedBy(asked).every((id) => covered.has(id));
}

/**
 * Reports whether a new frost job may go on the page: never in a place with no frost, and never
 * for plants already protected for that night.
 */
export function mayAskAboutFrost(
  candidate: TaskCandidate,
  jobs: readonly ShownJob[],
  place: FrostPlace,
): boolean {
  if (!isFrostJob(candidate)) return true;
  if (place === 'frost_free') return false;
  return !jobs.some(
    (job) =>
      isFrostJob(job.candidate) && wasDone(job) && coversTheSameNight(job.candidate, candidate),
  );
}

/** Reports whether a frost job on the page covers the plants of one whose own night came clear. */
export function frostMovedTo(dropped: TaskCandidate, onThePage: readonly TaskCandidate[]): boolean {
  const plants = new Set(plantsNamedBy(dropped));
  return onThePage.some(
    (candidate) => isFrostJob(candidate) && plantsNamedBy(candidate).some((id) => plants.has(id)),
  );
}
