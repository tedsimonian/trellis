import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  type ClimateCell,
  type ForecastReading,
  formatIsoDate,
  type GardenSpace,
  lastUsableDate,
  parseIsoDate,
  recentRainAsOf,
  type TaskCandidate,
} from '@trellis/domain';
import {
  contextFromLedger,
  type DayInput,
  type DayOutcome,
  familyOf,
  forecastOnADay,
  isFrostCheck,
  isHardeningCheckIn,
  isStageAssumption,
  isStageExit,
  type LedgerCard,
  runDay,
  type TemplateId,
  templateIdOf,
} from '@trellis/task-engine';

import { isSettled, type ShownJob } from './job-history.js';
import type { StoredGarden } from './stored-garden.js';
import { type Reader, writtenFor } from './written-task.js';

const FIRST_DAY_KEPT = calendarDay('0001-01-01');

const UNANSWERABLE_FAMILIES: ReadonlySet<string> = new Set(['end_of_life', 'sow.succession']);

export interface DayAsked {
  readonly today: CalendarDay;
  readonly reader: Reader;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: ForecastReading;
  readonly jobs: readonly ShownJob[];
  readonly leftAlone: ReadonlySet<string>;
  readonly withdrawnToday: ReadonlySet<string>;
}

const ASKS_FOR_MORE_THAN_DONE: readonly ((templateId: TemplateId) => boolean)[] = [
  (templateId) => UNANSWERABLE_FAMILIES.has(familyOf(templateId)),
  isHardeningCheckIn,
  isStageExit,
  isStageAssumption,
  isFrostCheck,
];

/**
 * Reports whether a job would thin a plant that came as a young plant. Thinning rests on crowded
 * seedlings, and nobody has said a bought pot holds more than one.
 */
export function thinsAYoungPlant(candidate: TaskCandidate, garden: StoredGarden): boolean {
  if (candidate.family !== 'thin') return false;
  const planting = garden.plantings.find(({ id }) => id === candidate.planting_id);
  return planting?.started_as === 'young_plant';
}

/**
 * Reports whether the journal can take the answer a job asks for. The page offers done and not
 * done, so a question whose no ends the plant, or whose answer is a choice, is not asked.
 */
export function canBeAnsweredOnThePage(candidate: TaskCandidate): boolean {
  const templateId = templateIdOf(candidate);
  return !ASKS_FOR_MORE_THAN_DONE.some((asksForMore) => asksForMore(templateId));
}

function isWithdrawnToday(job: ShownJob, asked: DayAsked): boolean {
  return asked.withdrawnToday.has(job.key);
}

function ledgerOf(asked: DayAsked): readonly LedgerCard[] {
  return asked.jobs
    .filter((job) => !isWithdrawnToday(job, asked))
    .map((job) => ({
      task: writtenFor(asked.reader, job.candidate, job.firstShownOn),
      standing: job.withdrawnOn === null ? 'open' : 'taken_back',
    }));
}

function weatherOf({ forecast, today }: DayAsked) {
  const onTheDay = forecastOnADay(forecast, today);
  const yesterday = formatIsoDate(addDays(parseIsoDate(today), -1));
  return {
    forecast: { ...onTheDay.forecast, recent_rain: recentRainAsOf(forecast, today) },
    forecastReach: onTheDay.reach,
    weatherBefore: {
      days: forecast.days.narrowedTo(FIRST_DAY_KEPT, yesterday),
      rows: 'as_issued' as const,
    },
  };
}

function nightsWithdrawnToday(asked: DayAsked): ReadonlyMap<string, CalendarDay> {
  return new Map(
    asked.jobs
      .filter((job) => isWithdrawnToday(job, asked))
      .map((job) => [job.key, lastUsableDate(job.candidate)]),
  );
}

function saidNotYet(job: ShownJob): boolean {
  return job.answers.some(({ outcome }) => outcome === 'not-yet');
}

function keysOf(jobs: readonly ShownJob[]): ReadonlySet<string> {
  return new Set(jobs.map((job) => job.key));
}

function dayInputFor(space: GardenSpace, asked: DayAsked): DayInput {
  const at = parseIsoDate(asked.today);
  const { reader, jobs } = asked;
  return {
    at,
    today: asked.today,
    units: reader.units,
    space,
    crops: asked.crops,
    climate: asked.climate,
    ...weatherOf(asked),
    minutesAWeek: null,
    ...contextFromLedger(ledgerOf(asked), space.id, at),
    answered: keysOf(jobs.filter(isSettled)),
    notYet: keysOf(jobs.filter(saidNotYet)),
    unanswered: [],
    takenIds: keysOf(jobs),
    remakeable: nightsWithdrawnToday(asked),
    leftAlone: asked.leftAlone,
    draw: (candidate) => writtenFor(reader, candidate, asked.today),
  };
}

/** Asks the task engine for one space's day, given every job already shown to this gardener. */
export function runSpaceDay(space: GardenSpace, asked: DayAsked): DayOutcome {
  return runDay(dayInputFor(space, asked));
}
