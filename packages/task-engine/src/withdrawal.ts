import {
  lastUsableDate,
  type ForecastReading,
  type GardenSpace,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';

import { theCardsDayWasAnswered } from './answered-day.js';
import { isTheSameJob } from './subject.js';

/**
 * When a card the generator no longer proposes is taken back off the plan.
 *
 * The other half of what a fresh generator run says about a card the gardener
 * is already holding. `supersededWeatherTasks` answers the case where the job
 * still holds and the card has gone stale about the event; this answers the
 * case where the job does not hold at all, because the frost walked back out of
 * the forecast, the heat run broke, the rain covered the watering, or the day
 * stopped being sunny enough to vent a greenhouse.
 *
 * **Nothing here re-implements a rule.** The test is the generator run the pass
 * has already done: the generator is a pure function of the assembled context,
 * so running it against today's forecast asks exactly "would this job be
 * proposed now". The generator reads nothing about which tasks are open, so a
 * task cannot suppress its own re-proposal and withdraw itself.
 *
 * **It was `apps/engine` alone until 29 August 2026**, as three lines inside
 * `revalidate`, and the phone therefore never made the judgement at all. A card
 * released on Tuesday for a frost on Thursday survived the thaw and was drawn on
 * Thursday night, stating a probability and a low off a forecast row that no
 * longer existed; it displaced real work under the four-card day cap, spent a
 * slot of the gardener's week for the whole of its window, and on the one
 * family that has a push it spent the one channel the product cannot get back.
 * The judgement moved here so the device replay and the scheduled pass ask one
 * question rather than two spellings of it, which is the same argument
 * `isTheSameJob` and `supply.ts` already make.
 *
 * It is a judgement rather than a write, exactly as the supersession beside it
 * is. The engine turns it into a `Cancellation` with `precondition_false`; the
 * device replay takes the card off the plan it draws and leaves it counted in
 * the week it was released into.
 *
 * **A withdrawal is filed unconditionally and a supersession is not.** There is
 * no replacement to wait for, so nothing here has the shape
 * `supersessionsHonoured` has: the job is not needed, and keeping the card until
 * something stands in for it would keep it for ever. `cancellationsToFile`
 * already draws that line on the account.
 *
 * **What a caller must decide before asking** is not here, because both of those
 * are facts about the caller rather than about the job.
 *
 * A card the gardener has settled is never withdrawn. The scheduled pass cannot
 * reach one, because `readOpenTasks` filters on `status = 'released'`; the
 * phone deliberately holds a released card until its window shuts whether or
 * not it was answered, so it has to say so explicitly. The failure is silent and
 * cannot be undone: the diary is written from the cards on the days behind
 * today, so dropping an answered one takes the record of real work off the book
 * for good. Three of the five weather-dependent families make that trap
 * concrete, because answering the card writes the very fact that then holds the
 * rule: `shade_up_until` for heat, `last_watered_on` for outdoor watering and
 * `hardening_off_days_done` for a hardening-off run.
 *
 * And the day being judged has to be a day the pass could really judge, which
 * is `theDayCanBeJudged` below, beside the question every rule that takes a card
 * away asks first, which is `theCardsDayWasAnswered` in `answered-day.ts`.
 */

/**
 * Whether today's candidates still hold this job.
 *
 * `isTheSameJob` is the pairing, which is the same call the duplicate rule and
 * the supersession both make. Keying on the planting instead read a job that had
 * simply moved to another plant of the same group as a job that had lost its
 * weather: a frost card names the least frost-tolerant plant in its container at
 * the stage that plant is standing on, so as stages advance the card moves, and
 * the pass cancelled the old one with `precondition_false` and filed a diary
 * entry saying the work was cancelled beside a live warning about the same bed.
 *
 * @param space - The space both the task and the candidates belong to.
 * @param task - The open task.
 * @param candidates - What the generator proposes today, before validation.
 * @returns True where one of them is the same job.
 */
export function stillProposed(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): boolean {
  return candidates.some((candidate) => isTheSameJob(space, candidate, task));
}

/**
 * The open weather tasks today's pass no longer has a reason for.
 *
 * Only weather-dependent tasks are tested, which is plan section 5.4's own
 * table: every weather-independent family's "invalidated by" column reads
 * "nothing weather-related", so re-testing one would withdraw a sowing job
 * because the gardener moved a planting on. `weather_dependent` is a fact the
 * candidate carries and never a list held here, so the five families it covers
 * today are the five the templates declare.
 *
 * **It must be asked of the generator's own candidates and never of what the
 * validator released.** `WITHHOLDING_COST_BY_FAMILY` gives both weather
 * interrupts `the_plant_but_the_week_costs_more` rather than `the_plant`, so
 * `unwithholdableIn` does not exempt them and `rejectForVolume` really can
 * withhold a fresh weather candidate. Reading the released list would withdraw a
 * card because the gardener's week was full, which is the opposite of what the
 * cap is for.
 *
 * **A card whose own day the pass has no answer about is never taken back**,
 * which is `theCardsDayWasAnswered` in `answered-day.ts`. The generator
 * proposing nothing is only evidence the job has gone where the pass really had
 * something to judge it on; where the figure the family turns on went
 * unanswered, the same silence produces the same absence of a candidate and
 * means the opposite thing.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param openTasks - The open tasks in it the gardener has not settled.
 * @param candidates - What the generator proposes today, before validation.
 * @param forecast - The forecast today's pass was planned against.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns The tasks to take back, in the order they were given.
 */
export function unjustifiedWeatherTasks(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  forecast: ForecastReading,
  today: string,
): readonly Task[] {
  return openTasks.filter(
    (task) =>
      task.weather_dependent &&
      aDayIsLeftAfterToday(task, today) &&
      theCardsDayWasAnswered(task, forecast) &&
      !stillProposed(space, task, candidates),
  );
}

/**
 * Whether the gardener still has a day after today to act on this card.
 *
 * The one thing a withdrawal is held back by, and it is the same shape as
 * `frostNightHasGone`: two calendar dates on the garden's own calendar, so the
 * answer is the same in every timezone. The card's last day is `lastUsableDate`,
 * the window's own final day, and the garden's day is `GenerationContext.today`.
 *
 * **A card is never taken back on its own last day**, whatever the pass now
 * thinks of the weather. That is the argument `cancellationsToFile` and
 * `supersessionsHonoured` already make one step along: a card naming the wrong
 * event is worth more than no card at all on the day the plants are lost, and a
 * withdrawal on the last day is the one mistake in this whole road that the
 * gardener cannot recover from, because there is no later pass to put the card
 * back before the window shuts.
 *
 * **It is also what keeps a heat card alive through the spell it warns about.**
 * `firstHeatRun` reads the forecast from the pass's own day forward and reports
 * a run only once `HEAT_RUN_DAYS` of it are in front of it, so on the last hot
 * day of any spell there is one hot day left, the rule reports nothing, and the
 * card about the spell the gardener is standing in looks exactly like a card
 * whose weather went away. Measured on the committed Minneapolis recording on
 * 29 August 2026: without this the whole-season replay withdrew every
 * `heat.protect` card it ever released, on every fixture, because that replay
 * walks a season through with nobody answering anything.
 *
 * The frost family loses almost nothing to it. A thaw that reaches the forecast
 * on any day before the frosty night still withdraws the card, which is the
 * defect this whole judgement was built for; only a thaw first seen on the
 * morning of the night itself leaves the warning standing, and the cost of that
 * is one covering the gardener did not need.
 *
 * @param task - An open task, of any family.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns True where the card's last usable day is still ahead of today.
 */
export function aDayIsLeftAfterToday(task: Task, today: string): boolean {
  return lastUsableDate(task) > today;
}

/**
 * Whether this pass has weather of its own to judge a weather job against.
 *
 * A plan reaches as far as the words on it, which is the autumn frost, and a
 * forecast reaches about a week, so most days of a plan carry no weather at all.
 * On such a day every weather rule holds for want of a row rather than because
 * the weather changed, and reading that silence as "the job is no longer needed"
 * would take back every weather card the gardener holds the moment the plan
 * walked past its own forecast.
 *
 * The coarse form of the same fault is a rebuild whose forecast is entirely
 * behind today. Nothing is withdrawn there either, and by two routes: the phone
 * refuses the rebuild outright through `forecastCarriesARebuild`, and
 * `planningDays` would return nothing anyway, so `runDay` is never called. This
 * is the fine form and needs a guard of its own, because the day really was
 * planned and really was handed the weather it had.
 *
 * **Only the device replay asks it.** Both readers are in `replay.ts`, inside
 * `runDay`, and the scheduled pass does not go through `runDay`: `runSpacePass`
 * calls `generateCandidates` and then `revalidate` directly, and neither of
 * those asks this question. The forecast is no longer what is missing, because
 * `revalidate` and `unjustifiedWeatherTasks` both take one now and
 * `runSpacePass` passes `context.forecast` through to them; what is missing is
 * the call. So the guard is the device's and the scheduled pass has none, which
 * is an asymmetry this module's own header says the judgement was moved here to
 * remove. It is recorded rather than closed, because closing it is a change to
 * the engine pipeline rather than to this rule.
 *
 * What reaches it is narrow either way. A live forecast carries a row for every
 * day the aggregate gave a complete reading for, today included, and a night no
 * national model answered for keeps its place rather than being dropped, so the
 * fine form is reached through a recording or an incomplete aggregate reading
 * rather than through the ordinary silence of a model.
 *
 * @param forecast - The forecast the day is being planned against.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns True where the day being planned has a forecast row of its own.
 */
export function theDayCanBeJudged(forecast: ForecastReading, today: string): boolean {
  return forecast.days.on(today) !== undefined;
}
