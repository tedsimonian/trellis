import {
  type CalendarDay,
  type DateOrder,
  differenceInDays,
  type ForecastDay,
  type ForecastReading,
  frostWasAnswered,
  lastUsableDate,
  NOTIFICATION_POLICY,
  parseIsoDate,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import {
  familyOf,
  frostNightHasGone,
  frostUrgencyForBand,
  retell,
  templateIdOf,
} from '@trellis/task-engine';

import { calendarDayIn } from '../timezone.js';
import { bodyIfItFits, frostTitle, nightLow } from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

export interface InterruptInput {
  readonly tasks: readonly Task[];
  readonly forecast: ForecastReading;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
}

function frostJobsStillToCome(tasks: readonly Task[], today: CalendarDay): readonly Task[] {
  return tasks.filter(
    (task) => familyOf(templateIdOf(task)) === 'frost.protect' && !frostNightHasGone(task, today),
  );
}

function bandBreaksThrough(night: ForecastDay): boolean {
  if (!frostWasAnswered(night)) return false;
  const urgency = frostUrgencyForBand(night.frost_band);
  return urgency !== null && urgency >= NOTIFICATION_POLICY.interruptUrgency;
}

function frostNightOf(task: Task): CalendarDay {
  return lastUsableDate(task);
}

function forecastRowFor(forecast: ForecastReading, night: CalendarDay): ForecastDay | null {
  return forecast.days.on(night) ?? null;
}

function byNearerEnd(left: Task, right: Task): number {
  return left.window_end.getTime() - right.window_end.getTime() || left.id.localeCompare(right.id);
}

function nightsUntil(today: CalendarDay, night: CalendarDay): number {
  return differenceInDays(parseIsoDate(today), parseIsoDate(night));
}

const INTERRUPT_ON_THE_NIGHT = 0;

function titleFor(night: ForecastDay, nightsAway: number, units: UnitPreferences): string {
  return frostTitle(nightLow(night.temperature_min_c, units), nightsAway, parseIsoDate(night.date));
}

function nightWorthWakingFor(
  forecast: ForecastReading,
  night: CalendarDay,
  today: CalendarDay,
): ForecastDay | null {
  const row = forecastRowFor(forecast, night);
  if (row === null || !bandBreaksThrough(row)) return null;
  if (nightsUntil(today, night) > INTERRUPT_ON_THE_NIGHT) return null;
  return row;
}

export function composeFrostInterrupt(input: InterruptInput): Notification | null {
  const today = calendarDayIn(input.forecast.timezone, input.at);
  const open = frostJobsStillToCome(input.tasks, today);
  const named = firstBy(open, byNearerEnd);
  if (named === null) return null;

  const night = frostNightOf(named);
  const row = nightWorthWakingFor(input.forecast, night, today);
  if (row === null) return null;

  const title = titleFor(row, nightsUntil(today, night), input.units);
  return {
    channel: 'frost.interrupt',
    title,
    body: bodyIfItFits(title, retell(named, input.units, input.dateOrder).headline),
    taskIds: open.filter((task) => frostNightOf(task) === night).map((task) => task.id),
    gardenSpaceId: named.garden_space_id,
  };
}
