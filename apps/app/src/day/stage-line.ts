import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type Planting,
  type TaskCandidate,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import { stageObservedBy, type SeededDay } from '@trellis/task-engine';

import {
  addCalendarDays,
  calendarDayAndShortMonth,
  daysBetween,
  windowDateOf,
} from '../model/calendar';
import {
  daysFromSeed,
  firstPickAbout,
  nextStep,
  pickedTitle,
  plantedOutOn,
  plantedOutTitle,
  shootsTitle,
  sownOn,
  upOn,
} from './copy';

export interface StageLine {
  readonly title: string;
  readonly detail: string;
}

export type StageMoment = 'shoots' | 'planted-out' | 'first-pick';

type MovedMoment = Exclude<StageMoment, 'first-pick'>;

export type StageCandidate = Pick<TaskCandidate, 'family' | 'template_id' | 'planting_id'>;

export type StageCrop = Pick<CropRecord, 'common_name'> & {
  readonly sowing: Pick<
    CropRecord['sowing'],
    'days_to_maturity' | 'days_to_maturity_basis' | 'sow_indoor_weeks_before_transplant'
  >;
};

export interface NextStep {
  readonly headline: string;
  readonly opens: CalendarDay;
}

export function sowDateOf(planting: Pick<Planting, 'source' | 'started_on'>): CalendarDay | null {
  return planting.source === 'seed' ? (planting.started_on ?? null) : null;
}

function momentOfFamily(family: string, firstPick: boolean): StageMoment | null {
  if (family === 'harvest') return firstPick ? 'first-pick' : null;
  return family === 'transplant' ? 'planted-out' : null;
}

export function stageMomentOf(candidate: StageCandidate, firstPick: boolean): StageMoment | null {
  if (stageObservedBy(candidate.template_id) === 'germinated') return 'shoots';
  return momentOfFamily(candidate.family, firstPick);
}

function foodAfterPlantingOut(
  crop: StageCrop,
  sown: CalendarDay | null,
  plantedOut: CalendarDay | null,
): CalendarDay | null {
  const { min } = crop.sowing.days_to_maturity;
  if (plantedOut !== null) return addCalendarDays(plantedOut, min);
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (sown === null || lead === undefined) return null;
  return addCalendarDays(sown, Math.round(lead.min * DAYS_PER_WEEK) + min);
}

export function firstFoodOn(
  crop: StageCrop,
  sown: CalendarDay | null,
  plantedOut: CalendarDay | null,
): CalendarDay | null {
  const basis = crop.sowing.days_to_maturity_basis;
  if (basis === 'transplant') return foodAfterPlantingOut(crop, sown, plantedOut);
  if (basis !== 'sowing' || sown === null) return null;
  return addCalendarDays(sown, crop.sowing.days_to_maturity.min);
}

const STEP_FAMILIES: ReadonlySet<string> = new Set(['thin', 'transplant', 'harden_off', 'pot_on']);

export function nextStepAfter(
  days: readonly SeededDay[],
  plantingId: string,
  after: CalendarDay,
  headlineOf: (candidate: TaskCandidate) => string | null,
): NextStep | null {
  const later = days.filter((day) => day.date > after).flatMap((day) => day.released);
  const steps = later.filter(
    (candidate) => candidate.planting_id === plantingId && STEP_FAMILIES.has(candidate.family),
  );
  for (const candidate of steps) {
    const headline = headlineOf(candidate);
    if (headline !== null) return { headline, opens: windowDateOf(candidate.window_start) };
  }
  return null;
}

const MOVED_WORDS = {
  shoots: { title: shootsTitle, happened: upOn },
  'planted-out': { title: plantedOutTitle, happened: plantedOutOn },
} as const;

function daysSince(from: CalendarDay | null, to: CalendarDay): number | null {
  if (from === null) return null;
  const days = daysBetween(from, to);
  return days !== null && days >= 0 ? days : null;
}

interface MovedInput {
  readonly moment: MovedMoment;
  readonly crop: StageCrop;
  readonly sown: CalendarDay | null;
  readonly on: CalendarDay;
  readonly next: NextStep | null;
}

function written<T>(value: T | null, write: (value: T) => string): string | null {
  return value === null ? null : write(value);
}

function movedLine({ moment, crop, sown, on, next }: MovedInput): StageLine {
  const words = MOVED_WORDS[moment];
  const food = firstFoodOn(crop, sown, moment === 'planted-out' ? on : null);
  const sentences = [
    written(sown, (day) => sownOn(calendarDayAndShortMonth(day))),
    words.happened(calendarDayAndShortMonth(on)),
    written(next, (step) => nextStep(step.headline, calendarDayAndShortMonth(step.opens))),
    written(food, (day) => firstPickAbout(calendarDayAndShortMonth(day))),
  ];
  return {
    title: words.title(crop.common_name.toLowerCase()),
    detail: sentences.filter((sentence) => sentence !== null).join(' '),
  };
}

function pickedLine(crop: StageCrop, sown: CalendarDay | null, on: CalendarDay): StageLine {
  const days = daysSince(sown, on);
  return {
    title: pickedTitle(crop.common_name.toLowerCase()),
    detail: days === null ? '' : daysFromSeed(days),
  };
}

export function stageLineOf(input: {
  readonly moment: StageMoment;
  readonly crop: StageCrop;
  readonly sown: CalendarDay | null;
  readonly on: CalendarDay;
  readonly next: NextStep | null;
}): StageLine {
  if (input.moment === 'first-pick') return pickedLine(input.crop, input.sown, input.on);
  return movedLine({ ...input, moment: input.moment });
}
