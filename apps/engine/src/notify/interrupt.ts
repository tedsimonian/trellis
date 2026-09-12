import {
  NOTIFICATION_POLICY,
  differenceInDays,
  frostWasAnswered,
  lastUsableDate,
  parseIsoDate,
  type ForecastDay,
  type ForecastReading,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { familyOf, frostNightHasGone, frostUrgencyForBand, retell } from '@trellis/task-engine';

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
 *
 * **Which night that is is read off the card, and never off the forecast.**
 * `frostNightOf` is the whole of that decision and says what it rejects.
 */

/** What the interrupt needs to know about one space. */
export interface InterruptInput {
  /** Every released task in this space, after the pass has finished with it. */
  readonly tasks: readonly Task[];
  /** The forecast the pass planned against, which is where the night's figures come from. */
  readonly forecast: ForecastReading;
  /** The instant the pass ran at. */
  readonly at: Date;
  /** The gardener's two unit settings, because the title states a temperature. */
  readonly units: UnitPreferences;
}

/**
 * The frost jobs in this space the gardener can still act on.
 *
 * A frost job whose night has gone is a job the gardener can no longer act on,
 * and an interrupt about it would be the product shouting about something it is
 * too late to do. `frostNightHasGone` is the task engine's own reading of that,
 * asked here rather than restated, so the pass that declines to retire such a
 * card and the push that declines to shout about it agree on which cards those
 * are.
 *
 * **It replaces a reading taken off `taskWindowState`, which compared
 * instants.** A frost window ends at the UTC end of the frosty day, and a
 * `trellis/forecast.changed` pass fires whenever the forecast moves. So west of
 * UTC the garden's own frosty evening is already past that instant: every open
 * frost card read as closed, the interrupt found nothing to shout about, and
 * the one breakthrough this product has went unspent on the night the plants
 * died. Two calendar dates on the garden's own calendar cannot disagree that
 * way, because neither of them is an instant.
 *
 * How hard the frost is is deliberately not asked here; see `bandBreaksThrough`.
 *
 * @param tasks - Every released task in the space.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns The frost cards whose night is today or ahead of it.
 */
function frostJobsStillToCome(tasks: readonly Task[], today: string): readonly Task[] {
  return tasks.filter(
    (task) => familyOf(task.template_id) === 'frost.protect' && !frostNightHasGone(task, today),
  );
}

/**
 * Whether that night's frost is hard enough to earn the one channel that breaks
 * through.
 *
 * Urgency 5 and nothing below it, which plan section 5.6 reaches only through
 * the high frost band: sixty percent or more within forty-eight hours. An
 * elevated-band job lands at 4 and rides the digest like everything else, which
 * is the whole difference between a warning and a nag.
 *
 * **Breaking through is a question about that night's weather**, so the band is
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
 * @param night - The forecast row for the night the card is about.
 * @returns True where that night's band raises an interrupting urgency.
 */
function bandBreaksThrough(night: ForecastDay): boolean {
  // A night no national model answered for has no band, so nothing says this
  // frost is the hard kind. The answer is silence rather than a guess either
  // way, which is the answer the row-less case above already gives and for the
  // same reason: the one channel that breaks through quiet hours is spent on a
  // claim about a night's weather, and there is no claim to make. The card
  // itself is untouched and the gardener still meets it on the day.
  if (!frostWasAnswered(night)) return false;
  const urgency = frostUrgencyForBand(night.frost_band);
  return urgency !== null && urgency >= NOTIFICATION_POLICY.interruptUrgency;
}

/**
 * The night a frost card is about, on the garden's own calendar.
 *
 * **This is the one reading of that fact, and the card's own window is where it
 * is made.** `frostWindow` in the generator runs the window to the end of the
 * frosty day, so the window's final day is the night, and `lastUsableDate`
 * reads it back the same way. `weather-supersession.ts` already read exactly this
 * to decide which card a fresher warning replaces, three times over; the push
 * reads the same fact from the same place, so the two halves of one warning
 * cannot name two nights.
 *
 * **What it rejects is reading the night off the forecast.** This module walked
 * the forecast for the first protective row until 29 August 2026, with no
 * lookahead and no window test in front of it, and that row is not a statement
 * about any card. Where the two came apart the push named one night, stated
 * that night's low, and spent the claim of a card about another: a card about a
 * later night standing beside a fresh protective row for tonight, which is
 * exactly what a pass leaves behind when a supersession's replacement fails to
 * land and `supersessionsHonoured` keeps the stale card rather than filing
 * nothing at all. `task_notifications` grants one claim per task, so the night
 * that card really was about then went by in silence.
 *
 * It also rejects reading the night off the task's words. A card names no night
 * at all, deliberately: its sentence is frozen at promotion and read on
 * whichever later day it is still standing.
 *
 * @param task - The frost card the warning is about.
 * @returns That night, as `YYYY-MM-DD` on the garden's own calendar.
 */
function frostNightOf(task: Task): string {
  return lastUsableDate(task);
}

/** The forecast's own row for a night, or nothing where it holds none. */
function forecastRowFor(forecast: ForecastReading, night: string): ForecastDay | null {
  return forecast.days.on(night) ?? null;
}

/** The order the interrupt names its one job in: nearest end, then identity. */
function byNearerEnd(left: Task, right: Task): number {
  return left.window_end.getTime() - right.window_end.getTime() || left.id.localeCompare(right.id);
}

/**
 * How many nights ahead the card's own night falls, on the garden's calendar.
 *
 * The garden's own timezone and never the engine's: a forecast day is keyed on
 * the calendar date where the bed is standing, and the UTC date of the pass
 * instant is a different date for half the world at five in the morning. Both
 * sides of the subtraction are calendar dates rather than instants, which is
 * what makes the answer the same at every offset; `frostNightHasGone` in
 * `packages/task-engine` compares the same two dates for the same reason.
 *
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @param night - The night the card is about, as `YYYY-MM-DD`.
 * @returns Whole calendar days from the garden's own day to that night.
 */
function nightsUntil(today: string, night: string): number {
  return differenceInDays(parseIsoDate(today), parseIsoDate(night));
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
 *
 * The figure is the low of that same night, off the forecast row this warning
 * was judged against, so the number and the night in one sentence are one
 * night's.
 */
function titleFor(night: ForecastDay, nightsAway: number, units: UnitPreferences): string {
  return frostTitle(nightLow(night.temperature_min_c, units), nightsAway, parseIsoDate(night.date));
}

/**
 * The forecast row for a card's own night, where that night earns a breakthrough.
 *
 * Both remaining questions about the weather, asked of the one row the card's
 * window names. Whether the forecast still holds that night at all is the first
 * of them: a card can outlive the row it was raised from, and a warning has to
 * state the low, so the honest answer to a night the forecast no longer covers
 * is to say nothing rather than to reach for a neighbouring row's figure.
 *
 * @param forecast - The forecast the pass planned against.
 * @param night - The night the named card is about.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns That night's forecast row, or null where nothing is owed for it.
 */
function nightWorthWakingFor(
  forecast: ForecastReading,
  night: string,
  today: string,
): ForecastDay | null {
  const row = forecastRowFor(forecast, night);
  if (row === null || !bandBreaksThrough(row)) return null;
  if (nightsUntil(today, night) > INTERRUPT_ON_THE_NIGHT) return null;
  return row;
}

/**
 * Composes the frost interrupt for one space, or nothing where none is owed.
 *
 * The message claims every frost job in the space that is about the night it
 * names, not only the one it names. Plan section 2.4 allows at most one
 * interrupt per space per frost event, and a garden with three plantings under
 * the same frost has three jobs: claiming only the named one would let the
 * second raise its own warning on the next pass, about the same night, which is
 * three pushes for one frost.
 *
 * **A card about another night is not claimed**, which is the other half of the
 * same rule. It claimed every open frost job in the space until 29 August 2026,
 * and a claim is granted once per task, so a space holding a card for tonight
 * and a stale one for Sunday spent both claims on tonight and had nothing left
 * to say on Sunday. See `frostNightOf`.
 *
 * The three gates in it answer different questions and all of them have to
 * hold. Whether there is anything to shout about is `frostJobsStillToCome`, whether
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
    // The job's own headline, which names the plants and the action in the
    // words the gardener has already read on the card. The card body is the
    // fuller reason and it restates the same temperature the title now
    // carries, so the headline is both shorter here and less repetitive.
    //
    // Written again from the task's own figures rather than read off
    // `tasks.headline`, which is `retell`'s whole subject. Both frost templates
    // were corrected on 23 August 2026 to name no night, and every frost card
    // promoted before that still carries "tonight" in the stored sentence this
    // line used to send. A card cannot be rewritten; it can be read again.
    body: bodyIfItFits(title, retell(named, input.units).headline),
    taskIds: open.filter((task) => frostNightOf(task) === night).map((task) => task.id),
    gardenSpaceId: named.garden_space_id,
  };
}
