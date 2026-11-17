import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  differenceInDays,
  formatIsoDate,
  type GardenSpace,
  parseIsoDate,
  type Planting,
  type SlotValue,
} from '@trellis/domain';
import type { GenerationContext } from './context.js';
import { hardensOffIn } from './planting-out.js';
import { stageWanting } from './stage.js';

/** Michigan State starts transplants with one hour outdoors. https://www.canr.msu.edu/news/hardening-off-vegetable-transplants-is-easy */
export const HARDENING_FIRST_DAY_HOURS = 1;

/** Michigan State publishes the ramp as 1 to 2 hours more each day, so both rates here are published ones. */
const HARDENING_STEP_HOURS: readonly number[] = [1, 2];

/** Illinois Extension works the plants up to 10 to 12 hours a day before the nights out. https://extension.illinois.edu/blogs/good-growing/2020-04-06-starting-garden-hardening-indoor-seedlings */
const HARDENING_FULL_DAY_HOURS = { min: 10, max: 12 } as const;

/** Illinois Extension puts the overnight stretch at a couple of days, the only count either source gives. */
const HARDENING_OVERNIGHT_DAYS = 2;

/** NC State and Maryland both publish 45 F, which is 7.2 C, as the floor for putting tender seedlings out. https://content.ces.ncsu.edu/extension-gardener-handbook/13-propagation */
export const HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C = 7.2;

const HARDENING_MISSED_DAYS_BEFORE_ASKING = 3;

const HARDENING_DAYS_PAST_PLANT_OUT_BEFORE_ASKING_IF_PLANTED = 14;

export type HardeningPhase = 'sheltered' | 'open_sun' | 'overnight';

export interface HardeningStep {
  readonly day: number;
  readonly hours: number | null;
  readonly phase: HardeningPhase;
}

const HARDENING_SHORTEST_RUN_DAYS =
  HARDENING_OVERNIGHT_DAYS +
  1 +
  Math.ceil(
    (HARDENING_FULL_DAY_HOURS.max - HARDENING_FIRST_DAY_HOURS) / Math.max(...HARDENING_STEP_HOURS),
  );

/**
 * Picks the slower published step rate that still reaches a full day within the ramp, rather than
 * computing a rate of its own.
 *
 * @returns null where neither rate does.
 */
function rampRateHours(rampDays: number): number | null {
  const climb = HARDENING_FULL_DAY_HOURS.max - HARDENING_FIRST_DAY_HOURS;
  return HARDENING_STEP_HOURS.find((rate) => rate * (rampDays - 1) >= climb) ?? null;
}

function daytimePhase(hours: number): HardeningPhase {
  return hours >= HARDENING_FULL_DAY_HOURS.min ? 'open_sun' : 'sheltered';
}

/**
 * Draws a hardening run of this many days from published figures: an hour outdoors on the first day
 * and one or two hours more each day, from Michigan State, up to a full day of 10 to 12 hours, then
 * two nights out, from Illinois Extension. The plants stay shaded until they can take a full day in
 * the sun.
 *
 * @returns null where the days are too few for the ramp to reach a full day.
 */
export function hardeningSchedule(days: number): readonly HardeningStep[] | null {
  const rampDays = days - HARDENING_OVERNIGHT_DAYS;
  if (rampDays < 1) return null;
  const rate = rampRateHours(rampDays);
  if (rate === null) return null;

  const steps: HardeningStep[] = [];
  for (let day = 1; day <= rampDays; day += 1) {
    const hours = Math.min(
      HARDENING_FIRST_DAY_HOURS + rate * (day - 1),
      HARDENING_FULL_DAY_HOURS.max,
    );
    steps.push({ day, hours, phase: daytimePhase(hours) });
  }
  for (let day = rampDays + 1; day <= days; day += 1) {
    steps.push({ day, hours: null, phase: 'overnight' });
  }
  return steps;
}

function stepHoldingTheHoursShown(
  step: HardeningStep,
  today: number,
  hoursShown: number | null,
): HardeningStep {
  if (step.day !== today || step.hours === null) return step;
  const hours = Math.max(step.hours, hoursShown ?? 0);
  return { ...step, hours, phase: daytimePhase(hours) };
}

/**
 * Draws the run with the next step raised to the most hours a card in it has shown, so the hours a
 * run asks for never step down when it lengthens.
 */
export function hardeningScheduleHoldingTheHoursShown(
  days: number,
  hoursShown: number | null,
  daysDone: number,
): readonly HardeningStep[] | null {
  const schedule = hardeningSchedule(days);
  if (schedule === null) return null;
  return schedule.map((step) => stepHoldingTheHoursShown(step, daysDone + 1, hoursShown));
}

export interface HardeningChain {
  readonly speaker: string | null;
  readonly daysDone: number;
  readonly lastStepOn: Date | null;
  readonly missedDays: number;
}

function missedDaysSince(lastStepOn: Date | null, today: Date): number {
  return lastStepOn === null ? 0 : Math.max(0, differenceInDays(lastStepOn, today) - 1);
}

function furthestBehind(group: readonly Planting[]): Planting | null {
  let speaker: Planting | null = null;
  for (const planting of group) {
    if (speaker === null || planting.hardening_off_days_done < speaker.hardening_off_days_done) {
      speaker = planting;
    }
  }
  return speaker;
}

function lastStepOf(planting: Planting): Date | null {
  return planting.last_hardened_off_on === undefined
    ? null
    : parseIsoDate(planting.last_hardened_off_on);
}

export function hardeningChain(group: readonly Planting[], today: Date): HardeningChain {
  const speaker = furthestBehind(group);
  if (speaker === null) return { speaker: null, daysDone: 0, lastStepOn: null, missedDays: 0 };
  const lastStepOn = lastStepOf(speaker);
  return {
    speaker: speaker.id,
    daysDone: speaker.hardening_off_days_done,
    lastStepOn,
    missedDays: missedDaysSince(lastStepOn, today),
  };
}

/**
 * Reports whether a run under way has gone too many days without a confirmed step to resume on its
 * own, so the next card asks whether the gardener kept going.
 */
export function hardeningRunNeedsCheckingIn(chain: HardeningChain): boolean {
  return chain.daysDone > 0 && chain.missedDays > HARDENING_MISSED_DAYS_BEFORE_ASKING;
}

export function plantOutHasSlid(plantOut: Date, today: Date): boolean {
  return differenceInDays(plantOut, today) > HARDENING_DAYS_PAST_PLANT_OUT_BEFORE_ASKING_IF_PLANTED;
}

export const HARDENING_RUN_DAYS_SLOT = 'hardening_run_days';

export const HARDENING_HOURS_SHOWN_SLOT = 'hardening_hours_shown';

export function plantingStartingHardeningAgain(planting: Planting, on: CalendarDay): Planting {
  if (planting.status !== 'active') return planting;
  const dayBefore = formatIsoDate(addDays(parseIsoDate(on), -1));
  if (planting.last_hardened_off_on !== undefined && planting.last_hardened_off_on >= dayBefore) {
    return planting;
  }
  const restarted = { ...planting, hardening_off_days_done: 0, last_hardened_off_on: dayBefore };
  delete restarted.hardening_run_days;
  delete restarted.hardening_hours_shown;
  return restarted;
}

function raisedTo(stored: number | undefined, offered: number | null): number | undefined {
  if (offered === null) return stored;
  return stored === undefined ? offered : Math.max(stored, offered);
}

type RunShownColumn = 'hardening_run_days' | 'hardening_hours_shown';

function plantingRaising(
  planting: Planting,
  column: RunShownColumn,
  offered: number | null,
): Planting {
  const raised = raisedTo(planting[column], offered);
  return raised === undefined || raised === planting[column]
    ? planting
    : { ...planting, [column]: raised };
}

export interface HardeningRunShown {
  readonly runDays: number | null;
  readonly hoursShown: number | null;
}

/**
 * Records on a planting under way the run length and the hours a card showed. Both only rise: a run
 * keeps the length it started with and only lengthens, and the hours it asks for never step down.
 */
export function plantingOnARunOf(planting: Planting, shown: HardeningRunShown): Planting {
  if (planting.hardening_off_days_done === 0) return planting;
  const lengthened = plantingRaising(planting, 'hardening_run_days', shown.runDays);
  return plantingRaising(lengthened, 'hardening_hours_shown', shown.hoursShown);
}

export function hardeningRunShownOn(slots: Readonly<Record<string, SlotValue>>): HardeningRunShown {
  const runDays = slots[HARDENING_RUN_DAYS_SLOT];
  const hoursShown = slots[HARDENING_HOURS_SHOWN_SLOT];
  return {
    runDays: typeof runDays === 'number' ? runDays : null,
    hoursShown: typeof hoursShown === 'number' ? hoursShown : null,
  };
}

export function plantingHardenedOff(
  planting: Planting,
  on: CalendarDay,
  runLength: number,
): Planting {
  if (planting.status !== 'active' || planting.hardening_off_days_done >= runLength) {
    return planting;
  }
  return { ...planting, hardening_off_days_done: runLength, last_hardened_off_on: on };
}

export function plantingAfterHardeningDay(planting: Planting, on: CalendarDay): Planting {
  if (planting.status !== 'active') return planting;
  if (planting.last_hardened_off_on !== undefined && on <= planting.last_hardened_off_on)
    return planting;
  return {
    ...planting,
    hardening_off_days_done: planting.hardening_off_days_done + 1,
    last_hardened_off_on: on,
  };
}

export function plantingAfterCountedHardeningDays(
  planting: Planting,
  on: CalendarDay,
  counted: number,
  runLength: number,
): Planting {
  if (planting.status !== 'active') return planting;
  const done = Math.min(planting.hardening_off_days_done + counted, runLength);
  if (counted < 1 || done <= planting.hardening_off_days_done) return planting;
  return { ...planting, hardening_off_days_done: done, last_hardened_off_on: on };
}

export function plantingAfterHardeningDays(
  planting: Planting,
  on: CalendarDay,
  since: CalendarDay,
  runLength: number,
): Planting {
  const first =
    planting.last_hardened_off_on === undefined
      ? parseIsoDate(since)
      : addDays(parseIsoDate(planting.last_hardened_off_on), 1);
  const days = differenceInDays(first, parseIsoDate(on)) + 1;
  return plantingAfterCountedHardeningDays(planting, on, days, runLength);
}

type StatedHardeningDays = NonNullable<CropRecord['sowing']['hardening_off_days']>;

export function statedRunDays(stated: StatedHardeningDays): number {
  return Math.max(Math.round(stated.max), HARDENING_SHORTEST_RUN_DAYS);
}

export function hardeningRunLength(crop: CropRecord): number {
  const days = crop.sowing.hardening_off_days;
  return days === undefined ? 0 : (hardeningSchedule(statedRunDays(days))?.length ?? 0);
}

export function projectedPlantingOut(plantOut: Date, at: Date, stepsLeft: number): Date {
  const finishes = addDays(at, stepsLeft);
  return finishes.getTime() > plantOut.getTime() ? finishes : plantOut;
}

export function hardensOffHere(context: GenerationContext): boolean {
  return hardensOffIn(context.space.exposure);
}

export function plantingsHardeningOff(space: GardenSpace, crop: CropRecord): readonly Planting[] {
  return space.plantings.filter(
    (planting) =>
      planting.crop_slug === crop.slug && stageWanting(crop, planting, 'harden_off') !== null,
  );
}
