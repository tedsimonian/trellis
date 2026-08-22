import {
  NOTIFICATION_POLICY,
  taskWindowState,
  type Forecast,
  type ForecastDay,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { PROTECTIVE_FROST_BANDS, familyOf } from '@trellis/task-engine';

import { calendarDayIn, weekdayOfDate } from '../timezone.js';
import { bodyIfItFits, frostTitle, nightLow } from './copy.js';
import type { Notification } from './message.js';
import { firstBy } from './order.js';

/**
 * The frost interrupt, which is the only class allowed to break through.
 *
 * It is not scheduled at all. It fires on a change in the weather with an open
 * task about that weather, which is exactly why it can be trusted to mean
 * something: a channel that also carried anything on a timer would be muted
 * within a fortnight and would take the frost warning with it.
 *
 * So this runs at the end of a pass rather than on a clock, and it says nothing
 * unless the pass has left an open frost job behind it. Cancel the job and the
 * interrupt goes with it, because the pass that cancels is the pass that would
 * otherwise have raised one.
 */

/** What the interrupt needs to know about one space. */
export interface InterruptInput {
  /** Every released task in this space, after the pass has finished with it. */
  readonly tasks: readonly Task[];
  /** The forecast the pass planned against, which is where the night comes from. */
  readonly forecast: Forecast;
  /** The instant the pass ran at. */
  readonly at: Date;
  /** The gardener's two unit settings, because the title states a temperature. */
  readonly units: UnitPreferences;
}

/**
 * Whether this job is a frost job urgent enough to break through.
 *
 * Urgency 5 and nothing below it, which plan section 5.6 reaches only through
 * the high frost band: sixty percent or more within forty-eight hours. An
 * elevated-band job lands at 4 and rides the digest like everything else, which
 * is the whole difference between a warning and a nag.
 *
 * The window still has to be open. A frost job whose window closed is a job the
 * gardener can no longer act on, and an interrupt about it would be the product
 * shouting about something it is too late to do.
 */
function isBreakingThrough(task: Task, at: Date): boolean {
  if (familyOf(task.template_id) !== 'frost.protect') return false;
  if (task.urgency < NOTIFICATION_POLICY.interruptUrgency) return false;
  return taskWindowState(task, at) === 'open' || taskWindowState(task, at) === 'approaching';
}

/**
 * The night the warning is about.
 *
 * Read off the forecast rather than off the task, because the task carries the
 * night's low as a slot value and not the night itself, and because the
 * forecast is where the generator read both from. `PROTECTIVE_FROST_BANDS` is
 * the task engine's own list, exported rather than copied, so the night this
 * names can never be a night the generator would not have acted on.
 *
 * The first one, because a job is generated for the first night close enough to
 * act on and a second warning about a frost further out says nothing the first
 * has not.
 */
function frostNight(forecast: Forecast): ForecastDay | null {
  return forecast.days.find((day) => PROTECTIVE_FROST_BANDS.includes(day.frost_band)) ?? null;
}

/** The order the interrupt names its one job in: nearest end, then identity. */
function byNearerEnd(left: Task, right: Task): number {
  return left.window_end.getTime() - right.window_end.getTime() || left.id.localeCompare(right.id);
}

/**
 * The title, which is the one sentence the interrupt writes for itself.
 *
 * Tonight where the frost night is the garden's own today, and the weekday
 * otherwise. Both shapes are the design system's: the scenario card writes
 * "Frost tonight, low of -1" and the prototype's lock screen writes "Frost on
 * Thursday night". The high band reaches two days ahead, so both happen.
 */
function titleFor(
  night: ForecastDay,
  forecast: Forecast,
  at: Date,
  units: UnitPreferences,
): string {
  const tonight = night.date === calendarDayIn(forecast.timezone, at);
  return frostTitle(
    nightLow(night.temperature_min_c, units),
    tonight ? null : weekdayOfDate(night.date),
  );
}

/**
 * Composes the frost interrupt for one space, or nothing where none is owed.
 *
 * The message claims every frost job in the space at once, not only the one it
 * names. Plan section 2.4 allows at most one interrupt per space per frost
 * event, and a garden with three plantings under the same frost has three jobs:
 * claiming only the named one would let the second raise its own warning on the
 * next pass, about the same night, which is three pushes for one frost.
 *
 * @param input - The space's open work, the forecast, the instant and the units.
 * @returns The message, or null where nothing is owed.
 */
export function composeFrostInterrupt(input: InterruptInput): Notification | null {
  const breaking = input.tasks.filter((task) => isBreakingThrough(task, input.at));
  const night = frostNight(input.forecast);
  const named = firstBy(breaking, byNearerEnd);
  if (night === null || named === null) return null;

  const title = titleFor(night, input.forecast, input.at, input.units);
  return {
    channel: 'frost.interrupt',
    title,
    // The job's own headline, which names the plants and the action in the
    // words the gardener has already read on the card. The card body is the
    // fuller reason and it restates the same temperature the title now
    // carries, so the headline is both shorter here and less repetitive.
    body: bodyIfItFits(title, named.headline),
    taskIds: breaking.map((task) => task.id),
    gardenSpaceId: named.garden_space_id,
  };
}
