import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  differenceInDays,
  HARDENING_FIRST_DAY_HOURS,
  HARDENING_FULL_DAY_HOURS,
  HARDENING_OVERNIGHT_DAYS,
  HARDENING_STEP_HOURS,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';

export type HardeningPhase = 'sheltered' | 'open_sun' | 'overnight';

export interface HardeningStep {
  readonly day: number;
  readonly hours: number | null;
  readonly phase: HardeningPhase;
}

// The step rates are published, so the ramp picks one rather than computing a rate of its own.
function rampRateHours(rampDays: number): number | null {
  const climb = HARDENING_FULL_DAY_HOURS.max - HARDENING_FIRST_DAY_HOURS;
  return HARDENING_STEP_HOURS.find((rate) => rate * (rampDays - 1) >= climb) ?? null;
}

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
    // Michigan State's guidance keeps the plants shaded until they can take a full day in the sun.
    steps.push({
      day,
      hours,
      phase: hours >= HARDENING_FULL_DAY_HOURS.min ? 'open_sun' : 'sheltered',
    });
  }
  for (let day = rampDays + 1; day <= days; day += 1) {
    steps.push({ day, hours: null, phase: 'overnight' });
  }
  return steps;
}

export interface HardeningChain {
  readonly speaker: string | null;
  readonly daysDone: number;
  readonly lastStepOn: Date | null;
}

export function hardeningChain(group: readonly Planting[]): HardeningChain {
  let speaker: Planting | null = null;
  for (const planting of group) {
    if (speaker === null || planting.hardening_off_days_done < speaker.hardening_off_days_done) {
      speaker = planting;
    }
  }
  if (speaker === null) return { speaker: null, daysDone: 0, lastStepOn: null };
  return {
    speaker: speaker.id,
    daysDone: speaker.hardening_off_days_done,
    lastStepOn:
      speaker.last_hardened_off_on === undefined
        ? null
        : parseIsoDate(speaker.last_hardened_off_on),
  };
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

export function plantingAfterHardeningDays(
  planting: Planting,
  on: CalendarDay,
  since: CalendarDay,
  runLength: number,
): Planting {
  if (planting.status !== 'active') return planting;
  const first =
    planting.last_hardened_off_on === undefined
      ? parseIsoDate(since)
      : addDays(parseIsoDate(planting.last_hardened_off_on), 1);
  const days = differenceInDays(first, parseIsoDate(on)) + 1;
  const done = Math.min(planting.hardening_off_days_done + days, runLength);
  if (days < 1 || done <= planting.hardening_off_days_done) return planting;
  return { ...planting, hardening_off_days_done: done, last_hardened_off_on: on };
}

export function hardeningRunLength(crop: CropRecord): number {
  const days = crop.sowing.hardening_off_days;
  return days === undefined ? 0 : (hardeningSchedule(Math.round(days.max))?.length ?? 0);
}

export function projectedPlantingOut(plantOut: Date, at: Date, stepsLeft: number): Date {
  const finishes = addDays(at, stepsLeft);
  return finishes.getTime() > plantOut.getTime() ? finishes : plantOut;
}
