import {
  NOTIFICATION_POLICY,
  differenceInDays,
  parseIsoDate,
  taskWindowState,
  type Forecast,
  type ForecastDay,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { PROTECTIVE_FROST_BANDS, familyOf, frostUrgencyForBand } from '@trellis/task-engine';

import { calendarDayIn } from '../timezone.js';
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
 *
 * **It speaks on the night of the frost and on no other night.** A frost task
 * now spans every night of the warning, and one task is claimed on this channel
 * exactly once, so the pass that raises the task is not the pass that should
 * spend the claim. See `INTERRUPT_ON_THE_NIGHT`.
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
 * Whether this is a frost job the gardener can still act on.
 *
 * The window has to be open. A frost job whose window closed is a job the
 * gardener can no longer act on, and an interrupt about it would be the product
 * shouting about something it is too late to do.
 *
 * How hard the frost is is deliberately not asked here; see `bandBreaksThrough`.
 */
function isOpenFrostJob(task: Task, at: Date): boolean {
  if (familyOf(task.template_id) !== 'frost.protect') return false;
  return taskWindowState(task, at) === 'open' || taskWindowState(task, at) === 'approaching';
}

/**
 * Whether tonight's frost is hard enough to earn the one channel that breaks
 * through.
 *
 * Urgency 5 and nothing below it, which plan section 5.6 reaches only through
 * the high frost band: sixty percent or more within forty-eight hours. An
 * elevated-band job lands at 4 and rides the digest like everything else, which
 * is the whole difference between a warning and a nag.
 *
 * **Breaking through is a question about tonight's weather**, so the band is
 * read off the forecast the pass planned against rather than off the urgency
 * frozen onto the task. A frost task now spans every night of a warning, so a
 * cold snap first seen at the elevated band and sharpening to high carries the
 * urgency it was minted with, and reading that would let a forecast three days
 * old decide whether the gardener is woken on the night the plants die.
 *
 * `frostUrgencyForBand` and `NOTIFICATION_POLICY.interruptUrgency` are the same
 * two figures the generator already reads, asked in the same order, so which
 * band earns the channel has one definition rather than a second threshold
 * written here.
 *
 * @param night - The forecast day the frost falls on.
 * @returns True where that night's band raises an interrupting urgency.
 */
function bandBreaksThrough(night: ForecastDay): boolean {
  const urgency = frostUrgencyForBand(night.frost_band);
  return urgency !== null && urgency >= NOTIFICATION_POLICY.interruptUrgency;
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
 * How many nights ahead the frost falls, counted on the garden's own calendar.
 *
 * The garden's own timezone and never the engine's: a forecast day is keyed on
 * the calendar date where the bed is standing, and the UTC date of the pass
 * instant is a different date for half the world at five in the morning.
 * `packages/task-engine/src/generate.ts` counts the same nights the same way off
 * `context.today`, which is what stops the card and the push naming two
 * different nights for one frost.
 *
 * @param forecast - The forecast the pass planned against, which carries the timezone.
 * @param at - The instant the pass ran at.
 * @param night - The forecast day the frost falls on.
 * @returns Whole calendar days from now to that night.
 */
function nightsUntil(forecast: Forecast, at: Date, night: ForecastDay): number {
  return differenceInDays(
    parseIsoDate(calendarDayIn(forecast.timezone, at)),
    parseIsoDate(night.date),
  );
}

/**
 * How many nights away a frost has to be for the interrupt to speak.
 *
 * None. The one breakthrough a frost gets is on the night of the frost, which
 * is what `deliver.ts` already assumes when it exempts this channel from quiet
 * hours on the stated grounds of "a frost that is tonight".
 *
 * It became a decision on 22 August 2026, when the frost window was corrected to
 * close on the frosty night. A task now spans every night of the warning rather
 * than one, `task_notifications` is keyed on the task and the channel, and
 * `record_notification` grants that claim exactly once, so the interrupt landed
 * on the first morning of a cold snap and the frost night itself was silent. The
 * early warning is not lost with it: the card is on the day screen from the
 * morning the task is raised, which is where the two or three nights of notice
 * this product promises actually live.
 */
const INTERRUPT_ON_THE_NIGHT = 0;

/**
 * The title, which is the one sentence the interrupt writes for itself.
 *
 * The night's own name comes from `frostNightPhrase` through `frostTitle`,
 * which is the one place a frost's own night becomes words, and since 23 August
 * 2026 this title is the only thing that says one at all: the task headline
 * travelling in the body under it names no night, because a card's words are
 * frozen at promotion and read on whatever later day the card is still
 * standing. So the two cannot call one night two things, which is what they did
 * until 22 August 2026.
 */
function titleFor(night: ForecastDay, nightsAway: number, units: UnitPreferences): string {
  return frostTitle(nightLow(night.temperature_min_c, units), nightsAway, parseIsoDate(night.date));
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
 * The three gates in it answer different questions and all of them have to
 * hold. Whether there is anything to shout about is `isOpenFrostJob`, whether
 * the frost is hard enough to be worth shouting is `bandBreaksThrough`, and
 * whether tonight is the night to shout is `INTERRUPT_ON_THE_NIGHT`. A frost
 * three nights out with an open card is the ordinary case for all three: the
 * card says so on the day screen and nothing breaks through until the evening
 * it matters.
 *
 * @param input - The space's open work, the forecast, the instant and the units.
 * @returns The message, or null where nothing is owed.
 */
export function composeFrostInterrupt(input: InterruptInput): Notification | null {
  const breaking = input.tasks.filter((task) => isOpenFrostJob(task, input.at));
  const night = frostNight(input.forecast);
  const named = firstBy(breaking, byNearerEnd);
  if (night === null || named === null) return null;
  if (!bandBreaksThrough(night)) return null;

  const nightsAway = nightsUntil(input.forecast, input.at, night);
  if (nightsAway > INTERRUPT_ON_THE_NIGHT) return null;

  const title = titleFor(night, nightsAway, input.units);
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
