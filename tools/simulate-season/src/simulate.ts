import {
  FORECAST_HORIZON_DAYS,
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  differenceInDays,
  formatIsoDate,
  lastUsableDate,
  minutesAWeekForBand,
  parseIsoDate,
  readForecast,
  withSupplyMark,
  type ClimateCell,
  type Forecast,
  type ForecastReading,
  type GardenSpace,
  type JudgedCandidate,
  type StageKey,
  type SupplyKind,
  type Task,
  type TaskFamily,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  confirmationOpportunityDays,
  plantingAfterAcquiring,
  plantingAfterCompletedTask,
  plantingAfterSowing,
  plantingAfterHarvest,
  plantingAfterHardeningDay,
  plantingAfterObservation,
  plantingAfterOneTimeJob,
  plantingAfterShading,
  plantingAfterWatering,
  plantingsCoveredBy,
  plantingsHardeningOff,
  runDay,
  settledSpace,
  spaceAfterSuccessionSowing,
  stageObservedBy,
  supplyAcquiredBy,
  type DayOutcome,
  type ForecastReach,
  type HeldCandidate,
} from '@trellis/task-engine';

import { dayOffset, skipsForTheWeekend, willDo, type BehaviourName } from './behaviour.js';

// `SeasonRun.behaviour` is a field of this package's own entry point, so the
// type naming its values has to be reachable from here or no caller outside
// this directory can state one.
export type { BehaviourName };

/**
 * A whole season, walked one day at a time with a scripted gardener in it.
 *
 * The pass itself is the engine's, through `runDay`, which is the same three
 * steps in the same order that the seeded season and the phone both run. What
 * this adds is the two things a single day cannot show: a gardener who answers
 * some of what they are handed and ignores the rest, and a count of what came
 * out over two hundred days rather than one.
 *
 * Nothing here reads a clock. The day being simulated comes from the recording,
 * which is what makes a run reproducible from its seed and its dates alone.
 */

/**
 * What one status change was, and who decided it.
 *
 * Four, because a card the pass took back is neither answered nor still standing
 * and both of the other two readings would be a false measurement. See
 * `Resolution.outcome` for what each one is counted as.
 */
export type Outcome = 'completed' | 'expired' | 'superseded' | 'withdrawn';

/** One task and what became of it. */
export interface Resolution {
  readonly task: Task;
  readonly family: TaskFamily;
  /**
   * The rule that produced it, or null for a confirmation.
   *
   * A released task carries the template it was written from and not the rule
   * that raised it, and the acquisition family is the one place the difference
   * matters: which supply a job is about is on the rule identifier. So it is
   * kept here beside the family, from the candidate the day released, rather
   * than read back off a sentence.
   */
  readonly ruleId: string | null;
  /** The day it was released. */
  readonly releasedOn: string;
  /**
   * What became of it, or null while its window is still open at the end of the run.
   *
   * **A card the pass took back is a third thing, and neither of the other
   * two.** It is not completed, because nobody did the work and every answer-rate
   * share in the report is built on that count. It is not expired either: an
   * engine expiry is plan section 5.10's measure of the product talking to
   * itself, a window that closed with nothing said, and this is the opposite of
   * silence, because the engine spoke; a user expiry is `user_declined`, a fact
   * the gardener stated, and nobody stated anything here. Adding it to either
   * would report a cadence problem, or a gardener declining work, where there is
   * neither.
   *
   * **Two of the four are that third thing, and they are different events.** The
   * scheduled pass has a word for each and `Cancellation.statusReason` is
   * emphatic they are not one: `superseded` is `superseded_by_new_task`, which
   * `data/enums/status_reason.yaml` defines as a later task covering the same
   * work, so the job is still needed and is being restated; `withdrawn` is
   * `precondition_false`, which is the job no longer being needed at all,
   * because the frost walked back out of the forecast or the rain covered the
   * watering. Counting them as one would hide which of the two a run really did.
   *
   * **The row stays, rather than being dropped.** `replaySeason` moves such a
   * task off the plan it draws, because a card the product took back must not be
   * drawn. This ledger is a record of what a season did, and what it did was
   * release the card: it went out, it was on the gardener's screen, and it spent
   * a slot of that week. Deleting the row would take it out of `tasks released`
   * and out of the per-family counts, which are the figures this tool exists to
   * produce, and would hand the week's budget back days after it was really
   * spent. `SeededDay.withdrawn` in the engine is the same answer on the plan.
   */
  readonly outcome: Outcome | null;
  /**
   * Who decided, in the vocabulary `task_status_events.actor` already uses.
   *
   * A completion is always the gardener. An expiry is either, and the difference
   * is the whole point of counting it. An engine expiry is an assumption: the
   * window closed, the confirmation went unanswered too, and the product is
   * talking to itself. A user expiry is a fact the gardener stated, which is
   * `user_declined` in `data/enums/status_reason.yaml` and the thing the
   * `observe.confirm` family exists to hear.
   *
   * A supersession and a withdrawal are always the engine, because the
   * judgements behind them are `supersededWeatherTasks` and
   * `unjustifiedWeatherTasks` and a gardener is never asked about either.
   */
  readonly actor: 'user' | 'engine' | null;
  /** The day the outcome landed. */
  readonly on: string | null;
}

/** Everything a run needs, assembled by the caller that did the reading. */
export interface SeasonRun {
  /**
   * Every space the gardener has, in the order they were added.
   *
   * A run walks days on the outside and spaces on the inside, exactly as
   * `replaySeason` does, because a gardener has one week and not one week per
   * space. The weekly budget is counted across all of them and the open set is
   * read per space, which is the same split the engine makes.
   */
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** The cell to plan against, after the terrain guard has run. */
  readonly climate: ClimateCell;
  /** A whole-season recording, longer than any forecast. */
  readonly recording: Forecast;
  readonly units: UnitPreferences;
  /**
   * The band `--time-budget` named, or null where the flag was left off.
   *
   * A band and not the figure the engine reads, because the flag is a
   * shorthand: five words a person can type, each of which stands for a real
   * investment. `minutesAWeekForBand` is the crossing, made once per run in
   * `simulateSeason`, so the arms this repository quotes a figure from and the
   * committed reading beside them go on naming the same five words.
   */
  readonly timeBudget: WeeklyTimeBudget | null;
  readonly behaviour: BehaviourName;
  readonly seed: string;
  /** The first day to simulate, or the recording's own first day. */
  readonly from?: string | undefined;
  /** The last day to simulate, or the recording's own last day. */
  readonly to?: string | undefined;
}

/** What a whole run produced. */
export interface SeasonResult {
  readonly days: readonly string[];
  readonly resolutions: readonly Resolution[];
  readonly held: readonly HeldCandidate[];
  /** Every candidate the validator refused, with the reason it gave. */
  readonly rejections: readonly { readonly family: TaskFamily; readonly reason: string }[];
  /** How many candidates the generator produced in total, released or not. */
  readonly candidates: number;
  /**
   * The garden as the run left it.
   *
   * The same spaces it was given, with every plant standing where the scripted
   * gardener's answers put it. It is the only part of a run that is not a count,
   * and it is here because a season in which nothing grew and a season in which
   * everything did produce the same ledger shape and very different gardens.
   */
  readonly spaces: readonly GardenSpace[];
}

/** Milliseconds in one day, for turning a window length into whole days. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** One day's slice of the recording, and how far the recording itself reached. */
interface ForecastOnADay {
  readonly forecast: ForecastReading;
  readonly reach: ForecastReach;
}

/**
 * The recording as a forecast issued on one of its own days.
 *
 * The same slice `replaySeason` takes, and it has to be: a season recording is
 * hundreds of days of measured weather, and the engine reads `forecast.days` as
 * the days ahead of it. Handed the lot, the first day of the run would plan
 * against every frost between March and October.
 *
 * Bounded by a span of calendar days rather than by a count of rows, for the
 * reason `forecastFrom` in `packages/task-engine/src/replay.ts` states: a
 * recording missing a day in the middle reaches further into the calendar than
 * its rows are counted, and the day being replayed would see weather no forecast
 * issued that morning could have carried.
 *
 * It answers the reach beside the slice for that same function's reason: a day
 * with no row of its own is the recording having answered short about a day it
 * covered, up until the recording runs out, and after that it is the plan
 * reaching past the weather. See `ForecastReach`.
 */
function forecastOn(recording: ForecastReading, date: string): ForecastOnADay {
  const lastRow = recording.days.lastDateHeld();
  const reach: ForecastReach =
    lastRow !== undefined && date <= lastRow ? 'reaches_today' : 'stops_short_of_today';
  if (recording.days.on(date) === undefined) {
    return { forecast: { ...recording, days: recording.days.narrowedTo(date, date) }, reach };
  }
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return { forecast: { ...recording, days: recording.days.narrowedTo(date, last) }, reach };
}

/** The dates a run covers, bounded by the recording and by whatever was asked for. */
export function datesOf(run: SeasonRun): readonly string[] {
  const all = run.recording.days.map((day) => day.date);
  const from = run.from ?? all[0] ?? '';
  const to = run.to ?? all.at(-1) ?? '';
  return all.filter((date) => date >= from && date <= to);
}

/** How many whole days a task's window spans, at least one. */
function windowDays(task: Task): number {
  const span = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_DAY;
  return Math.max(1, Math.round(span));
}

/**
 * A task still worth suppressing a duplicate against, and still worth answering.
 *
 * Any outcome at all takes a row out, which is what makes recording a
 * supersession one write rather than four: the retired card leaves `openIn`, so
 * it stops refusing its own replacement as a duplicate; it leaves the set
 * `applyAnswers` walks, so the scripted gardener cannot answer a card that is no
 * longer on any screen; and `unanswered` and `expireClosed` read the same
 * `outcome === null`, so no confirmation is asked about a withdrawn card and no
 * engine expiry is filed for one.
 */
function stillOpen(entry: Resolution, at: Date): boolean {
  return entry.outcome === null && entry.task.window_end.getTime() >= at.getTime();
}

/** The tasks one space is still carrying, which is the scope suppression has. */
function openIn(resolutions: readonly Resolution[], spaceId: string, at: Date): readonly Task[] {
  return resolutions
    .filter((entry) => entry.task.garden_space_id === spaceId && stillOpen(entry, at))
    .map((entry) => entry.task);
}

/**
 * How many tasks were released in the trailing week, which is what the budget counts.
 *
 * Every row released inside the window, whatever became of it, which is the
 * account's own reading: `countReleasedThisWeek` in `apps/engine/src/read/tasks.ts`
 * counts `tasks` rows by `created_at` and asks nothing about their status. So a
 * superseded card goes on spending the week it spent, exactly as a completed or
 * an expired one does, and the tool cannot come to disagree with the product
 * about how much of a gardener's week has gone.
 */
function releasedInTheWeekBefore(resolutions: readonly Resolution[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return resolutions.filter((entry) => entry.task.created_at.getTime() > from).length;
}

/**
 * Whether the gardener does this task today.
 *
 * Two questions and they are asked in this order on purpose. The first is
 * whether they ever get to it, which is decided once for the task. The second
 * is whether today is the day, which spreads the work across the window. The
 * weekend rule sits last because it is about the day rather than about the
 * task: a watering job whose chosen day lands on a Saturday is not done at all,
 * which is exactly the shape plan section 12.4 describes.
 */
function doesItToday(run: SeasonRun, entry: Resolution, at: Date): boolean {
  if (!willDo(run.behaviour, run.seed, entry.task)) return false;
  const offset = dayOffset(run.behaviour, run.seed, entry.task, windowDays(entry.task));
  const chosen = addDays(parseIsoDate(entry.releasedOn), offset);
  if (formatIsoDate(chosen) !== formatIsoDate(at)) return false;
  return !skipsForTheWeekend(run.behaviour, entry.task, at);
}

/**
 * Marks every task the gardener did today, in place, and grows what they looked at.
 *
 * Answering a confirmation is doing it, so the question resolves exactly like
 * any other job. What it says about the job underneath is settled separately,
 * because the two are different acts on different rows.
 *
 * A question about a plant is the other of the two, and it is the only answer
 * that changes the garden rather than the ledger. Every curated record gates its
 * second stage on one, so a run that resolved the question and left the plant
 * where it was would ask it again every time the window ran out and would
 * measure a season in which nothing ever grows. That is what this returns.
 *
 * @param run - The garden, the recording, the profile and the seed.
 * @param resolutions - The run's ledger, amended in place.
 * @param spaces - The garden as it stands this morning.
 * @param when - The day being simulated, as an instant and as a date.
 * @returns The garden, with whatever the gardener saw today in it.
 */
function applyAnswers(
  run: SeasonRun,
  resolutions: Resolution[],
  spaces: readonly GardenSpace[],
  when: { readonly at: Date; readonly date: string },
): readonly GardenSpace[] {
  let grown = spaces;
  resolutions.forEach((entry, index) => {
    if (!stillOpen(entry, when.at)) return;
    if (!doesItToday(run, entry, when.at)) return;
    resolutions[index] = { ...entry, outcome: 'completed', actor: 'user', on: when.date };
    settleSubject(resolutions, entry.task, when.date);
    grown = afterALook(run, grown, entry.task, when.date);
    grown = afterGettingIt(grown, entry, when.date);
    grown = afterDoingIt(run, grown, entry, when.date);
    grown = afterFinishingItForGood(grown, entry, when.date);
    grown = afterWatering(grown, entry, when.date);
    grown = afterShading(grown, entry);
  });
  return grown;
}

/**
 * The garden after the gardener watered a plant.
 *
 * The fifth of the answers that change the garden rather than the ledger, and
 * the last to arrive. Both watering rules hold their card back while the plant
 * was watered fewer days ago than its own stage's `task_cadence_days`, and both
 * read `planting.last_watered_on`; nothing here wrote it, so the hold could only
 * ever fire off whatever opening value a space fixture happened to carry and
 * never off anything the scripted gardener did.
 *
 * `plantingAfterWatering` is the engine's own move, reading
 * `WATERS_THE_PLANT_BY_FAMILY` in the domain, so a job of any other family folds
 * through here and comes back untouched, and the phone's own bridge in
 * `apps/app/src/season/watered.ts` means exactly the same thing by a watering.
 *
 * The one plant the card names and never a group, which is what
 * `onThePlantNamed` below is: two beans in one bed are two plants with two cans
 * of water. A supply job is the opposite and settles every plant sharing a crop.
 *
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the water went on.
 * @returns The garden, with the day written on the plant it was about.
 */
function afterWatering(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: string,
): readonly GardenSpace[] {
  return onThePlantNamed(spaces, entry, (one) => plantingAfterWatering(one, entry.family, date));
}

/**
 * The garden after the gardener shaded a bed.
 *
 * The sixth of the answers that change the garden rather than the ledger, and
 * the twin of the watering above. `ruleHeatProtect` holds its next card back
 * while the shade over that crop in that container is still standing and reads
 * `planting.shade_up_until`; nothing here wrote it, so a scripted gardener who
 * shaded a bed on Monday was asked to shade it again on Tuesday and every
 * morning the run was still forecast.
 *
 * The day written is the card's own last usable day rather than today, because
 * the card names a spell and its window runs to the end of it. That is what
 * makes the hold exact rather than a guess at how long a cloth stays out.
 *
 * `plantingAfterShading` is the engine's own move, reading
 * `PUTS_SHADE_UP_BY_FAMILY` in the domain, so a job of any other family folds
 * through here untouched and the phone's own bridge in
 * `apps/app/src/season/shaded.ts` means exactly the same thing by shading a bed.
 *
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @returns The garden, with the day written on the plant the card named.
 */
function afterShading(spaces: readonly GardenSpace[], entry: Resolution): readonly GardenSpace[] {
  const until = lastUsableDate(entry.task);
  return onThePlantNamed(spaces, entry, (one) => plantingAfterShading(one, entry.family, until));
}

/**
 * The garden with one move applied to the single plant a card named.
 *
 * The shape two of the answers above share and nothing else does: a job that
 * settles the one plant it speaks for rather than the group it belongs to.
 * Watering is that, and so is a job finished for good, for the same reason: two
 * beans in one bed are two plants with two cans of water and two stakes. A
 * supply job is the opposite and goes through `plantingsCoveredBy`, and a day of
 * a hardening-off run is the opposite and goes through `plantingsHardeningOff`.
 *
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param move - What the answer does to that one plant.
 * @returns The garden, with the move applied where the card named a plant.
 */
function onThePlantNamed(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  move: (planting: GardenSpace['plantings'][number]) => GardenSpace['plantings'][number],
): readonly GardenSpace[] {
  const plantingId = entry.task.planting_id;
  if (plantingId === null) return spaces;
  return spaces.map((space) =>
    space.id === entry.task.garden_space_id
      ? {
          ...space,
          plantings: space.plantings.map((one) => (one.id === plantingId ? move(one) : one)),
        }
      : space,
  );
}

/**
 * The garden after the gardener finished a job the plant itself was waiting on.
 *
 * The third of the answers that change the garden rather than the ledger, and
 * the one that arrived last. Nine of the thirty-five curated records gate
 * `vegetative` on a completed planting-out job, and until 20 August 2026 nothing
 * read one: a run measured a season in which the job was released every morning,
 * answered every morning, and the plant stood at `seedling` from March to
 * October. A day of a hardening-off run is the same shape and the same silence,
 * and it is what held the planting-out job behind it shut all summer.
 *
 * Both moves are the engine's own, beside the rules that raised the cards, so
 * the scripted gardener and the real one mean the same thing by finishing a job.
 * The hardening-off day reaches the whole group the card spoke for, through the
 * engine's own `plantingsHardeningOff`, because the plants go out together.
 *
 * @param run - The run, for the crop records.
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the work happened.
 * @returns The garden, with what the gardener did written on it.
 */
function afterDoingIt(
  run: SeasonRun,
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: string,
): readonly GardenSpace[] {
  const { task } = entry;
  if (task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id ? workedOn(run, space, entry, date) : space,
  );
}

/**
 * One space, with whatever one finished job settled about the plants in it.
 *
 * @param run - The run, for the crop records.
 * @param space - The space as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the work happened.
 * @returns The space.
 */
function workedOn(
  run: SeasonRun,
  space: GardenSpace,
  entry: Resolution,
  date: string,
): GardenSpace {
  const named = space.plantings.find((one) => one.id === entry.task.planting_id);
  const crop = named === undefined ? undefined : run.crops.get(named.crop_slug);
  if (named === undefined || crop === undefined) return space;
  return settledBy(space, crop, entry, date);
}

/**
 * One space, with what one finished job of this family settles about it.
 *
 * Three shapes and they reach three different sets of plants. A succession
 * sowing puts a batch in that nobody had chosen, so the space comes back
 * carrying one more plant. A hardening-off day counts a day onto every plant
 * that goes out with the one the card named. Everything else settles the one
 * plant the job speaks for.
 *
 * @param space - The space as it stands.
 * @param crop - The curated record behind the plant the job names.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the work happened.
 * @returns The space.
 */
function settledBy(
  space: GardenSpace,
  crop: CropRecord,
  entry: Resolution,
  date: string,
): GardenSpace {
  if (entry.family === 'sow.succession') {
    return spaceAfterSuccessionSowing(space, crop, {
      dueOn: formatIsoDate(entry.task.window_start),
      afterPlantingId: entry.task.planting_id ?? '',
      on: date,
    });
  }
  if (entry.family === 'harden_off') {
    const group = new Set(plantingsHardeningOff(space, crop).map((one) => one.id));
    return {
      ...space,
      plantings: space.plantings.map((one) =>
        group.has(one.id) ? plantingAfterHardeningDay(one, date) : one,
      ),
    };
  }
  return {
    ...space,
    plantings: space.plantings.map((one) =>
      one.id === entry.task.planting_id ? finishedWork(crop, one, entry.family, date) : one,
    ),
  };
}

/**
 * One plant, with everything one finished job settles about it.
 *
 * Three facts and they are asked in this order because each reads the status the
 * one before it may have written. A completed sowing job puts a planting the
 * gardener had chosen into the ground, which is `plantingAfterSowing` and the
 * one answer this file did not read until 20 August 2026: a run measured a
 * season in which every sowing was answered and every planting stayed `planned`,
 * so the whole spine behind it, the succession chain included, could never
 * fire. A completed job of the family a stage waits on moves the plant onto that
 * stage. A completed harvest ends the plant where the crop's own record says one
 * picking is the whole harvest, which is `plantingAfterHarvest` and the reason a
 * radish stops being asked for.
 *
 * The answer given is always `the_usual`. The other one is the gardener saying
 * that was the last of it on a crop picked again and again, and how often
 * somebody says that is a share this file has no honest source for; it is the
 * same refusal `settleSubject` makes about the other question. What it means is
 * that these counts are the floor of what the change is worth rather than the
 * whole of it.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The plant as it stands.
 * @param family - The kind of job that was answered.
 * @param date - The day the work happened.
 * @returns The plant, with what the gardener did written on it.
 */
function finishedWork(
  crop: CropRecord,
  planting: GardenSpace['plantings'][number],
  family: TaskFamily,
  date: string,
): GardenSpace['plantings'][number] {
  const sown = plantingAfterSowing(crop, planting, family, date);
  const moved = plantingAfterCompletedTask(crop, sown, family, date);
  return family === 'harvest' ? plantingAfterHarvest(crop, moved, 'the_usual') : moved;
}

/**
 * The garden after the gardener finished a job that only ever happens once.
 *
 * The fourth of the answers that change the garden rather than the ledger, and
 * the one that keeps a finished job finished. `REPEAT_BY_FAMILY` says which
 * families those are and `plantingAfterOneTimeJob` is the engine's own move, so
 * a repeating job folds through here and comes back untouched.
 *
 * Until it existed a cherry tomato walked alone was told to put a stake in
 * twenty-six times over one season and answered Done twenty-six times, because
 * `ruleSupport` fires on the stage and nothing the gardener could do changed the
 * stage.
 *
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the work happened.
 * @returns The garden, with the finished job written on the plant it was about.
 */
function afterFinishingItForGood(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: string,
): readonly GardenSpace[] {
  return onThePlantNamed(spaces, entry, (one) =>
    plantingAfterOneTimeJob(one, entry.task.template_id, date),
  );
}

/**
 * The garden after the gardener said they now have what a job asked them to get.
 *
 * The second of the two answers that change the garden rather than the ledger,
 * and it arrived on 20 August 2026 with the mark that closes an acquisition job.
 * The engine reads `supply_marks` off the planting and refuses to raise a job for
 * a supply already marked; nothing wrote one, so a run measured a season in which
 * every seed job was re-offered every morning of its window whatever the gardener
 * did about it.
 *
 * The grouping is the engine's own `plantingsCoveredBy`, so the simulated
 * gardener and the real one mean the same thing by marking one job off: a crop's
 * seed is bought once, however many sowings of it are planned.
 *
 * **Where the thing is the plant itself, the answer also starts the plant.** A
 * plant somebody else raised is offered no sowing job, so nothing else in a
 * whole season can carry it out of `planned`: before 22 August 2026 a run
 * measured a bought courgette that was fetched on the day its hardening-off run
 * opened and then stood chosen and untouched for 223 days. The move is the
 * engine's `plantingAfterAcquiring`, which is the same one the device folds.
 *
 * @param spaces - The garden as it stands.
 * @param entry - The ledger row of the job that was just answered.
 * @param date - The day the gardener says they got it.
 * @returns The garden, with what the gardener now has written on it.
 */
function afterGettingIt(
  spaces: readonly GardenSpace[],
  entry: Resolution,
  date: string,
): readonly GardenSpace[] {
  const supply = supplyAcquiredBy({ rule_id: entry.ruleId ?? '' });
  const plantingId = entry.task.planting_id;
  if (supply === null || plantingId === null) return spaces;
  return spaces.map((space) =>
    space.id === entry.task.garden_space_id ? stocked(space, plantingId, supply, date) : space,
  );
}

/**
 * One space, with the mark on every plant that one job spoke for, and any bought
 * plant among them in the garden.
 *
 * @param space - The space as it stands.
 * @param plantingId - The plant the job names.
 * @param supply - The kind of thing the gardener now has.
 * @param date - The day they say it arrived.
 * @returns The space.
 */
function stocked(
  space: GardenSpace,
  plantingId: string,
  supply: SupplyKind,
  date: string,
): GardenSpace {
  const covered = new Set(plantingsCoveredBy(space, plantingId, supply).map((one) => one.id));
  return {
    ...space,
    plantings: space.plantings.map((planting) =>
      covered.has(planting.id)
        ? plantingAfterAcquiring(withSupplyMark(planting, supply, 'have_it'), supply, date)
        : planting,
    ),
  };
}

/**
 * The garden after the gardener answered one question about one plant.
 *
 * The stage is read off the template that asked, which is the same table
 * `season/observed.ts` reads backwards, and the move itself is the engine's own
 * `plantingAfterObservation`, so the simulated gardener and the real one mean
 * the same thing by an answer.
 *
 * The scripted gardener answers truthfully and this simulator's only truth about
 * a plant is where the record says it should be by now, so an answered question
 * is a plant that has arrived. The other answer, "not yet", is a share this file
 * has no honest source for; see `settleSubject` for the same refusal about the
 * other question.
 *
 * @param run - The run, for the crop records.
 * @param spaces - The garden as it stands.
 * @param task - The job that was just answered.
 * @param date - The day they looked.
 * @returns The garden, with that plant where they say it is.
 */
function afterALook(
  run: SeasonRun,
  spaces: readonly GardenSpace[],
  task: Task,
  date: string,
): readonly GardenSpace[] {
  const stageKey = stageObservedBy(task.template_id);
  if (stageKey === null || task.planting_id === null) return spaces;
  return spaces.map((space) =>
    space.id === task.garden_space_id
      ? { ...space, plantings: space.plantings.map((one) => grownIn(run, one, stageKey, date)) }
      : space,
  );
}

/**
 * One plant, moved on where the answer was about it and it is still waiting.
 *
 * @param run - The run, for the crop records.
 * @param planting - The plant as it stands.
 * @param stageKey - The stage the answered question asked about.
 * @param date - The day they looked.
 * @returns The plant, where they say it is.
 */
function grownIn(
  run: SeasonRun,
  planting: GardenSpace['plantings'][number],
  stageKey: StageKey,
  date: string,
): GardenSpace['plantings'][number] {
  const crop = run.crops.get(planting.crop_slug);
  return crop === undefined ? planting : plantingAfterObservation(crop, planting, stageKey, date);
}

/**
 * Writes the gardener's answer onto the job the question was about.
 *
 * The scripted gardener answers truthfully, and what this simulator knows is
 * that the job did not happen: nothing marked it done inside its window, which
 * is the only reason there is a question at all. So the answer is "no, and I
 * will not", which is `user_declined` and an expiry with `actor = 'user'`.
 *
 * The other answer, "I did it and never said so", is the case a confirmation
 * rescues in a real garden, and this file has no honest source for how often it
 * happens. That is the same refusal `behaviour.ts` already makes about a
 * greenhouse interior temperature: a share invented here would be a measurement
 * of nothing, and every count downstream would inherit it. The completion half
 * of the loop is proved in `confirm.test.ts` and in the database probes instead.
 *
 * @param resolutions - The run's ledger, amended in place.
 * @param confirmation - The question that was just answered.
 * @param date - The day the answer landed.
 */
function settleSubject(resolutions: Resolution[], confirmation: Task, date: string): void {
  const subject = confirmation.subject_task_id;
  if (subject === null) return;
  const index = resolutions.findIndex((entry) => entry.task.id === subject);
  const entry = resolutions[index];
  if (entry?.outcome !== null) return;
  resolutions[index] = { ...entry, outcome: 'expired', actor: 'user', on: date };
}

/**
 * Tasks whose window has closed with nothing said about them.
 *
 * The engine's input for the `observe.confirm` family, and the same set this
 * file expires from once the question has been asked and missed. One definition
 * of "nothing said" for both, because two would let the simulator ask about a
 * job it had already given up on.
 */
function unanswered(
  resolutions: readonly Resolution[],
  spaceId: string,
  at: Date,
): readonly Task[] {
  return resolutions
    .filter(
      (entry) =>
        entry.task.garden_space_id === spaceId &&
        entry.outcome === null &&
        entry.task.window_end.getTime() < at.getTime(),
    )
    .map((entry) => entry.task);
}

/**
 * Expires every task whose window closed and whose question has run out too.
 *
 * Plan section 5.10 step 3: no answer inside the window is an assumption rather
 * than a fact, so it is written with `actor = 'engine'` and the reason
 * `window_elapsed_no_response`. Counting these is the metric section 5.10 asks
 * for, which is how often the product is talking to itself.
 *
 * The wait is what makes that count honest. Before the confirmation family
 * existed every closed window became an engine expiry the same morning, so the
 * metric measured the product's silence rather than the gardener's.
 */
function expireClosed(resolutions: Resolution[], at: Date, date: string): void {
  resolutions.forEach((entry, index) => {
    if (entry.outcome !== null) return;
    const closed = differenceInDays(entry.task.window_end, at);
    if (closed <= confirmationOpportunityDays(entry.task)) return;
    resolutions[index] = { ...entry, outcome: 'expired', actor: 'engine', on: date };
  });
}

/** Files every candidate the validator refused, with the reason it gave. */
function recordRejections(
  into: { family: TaskFamily; reason: string }[],
  judged: readonly JudgedCandidate[],
): void {
  for (const item of judged) {
    if (item.status !== 'rejected') continue;
    into.push({ family: item.candidate.family, reason: item.reason ?? 'no reason recorded' });
  }
}

/**
 * Marks every card this pass took back, in place.
 *
 * Two callers and one body, because what the ledger does with a retired row is
 * the same either way and only the word differs. See `Resolution.outcome` for
 * why the two words are kept apart.
 *
 * A row that already carries an outcome is left exactly as it is. Writing over
 * a completion would take the gardener's answer off the record, which is the
 * failure `DayInput.answered` exists to prevent, and this walk cannot reach it
 * anyway because `openIn` drops a card the moment it is answered. It is one line
 * and it keeps that a property of the ledger rather than of the caller.
 *
 * @param resolutions - The run's ledger, amended in place.
 * @param taken - The tasks this pass took back.
 * @param outcome - Which of the two it was.
 * @param date - The day it landed.
 */
function recordTakenBack(
  resolutions: Resolution[],
  taken: readonly Task[],
  outcome: Extract<Outcome, 'superseded' | 'withdrawn'>,
  date: string,
): void {
  const retired = new Set(taken.map((task) => task.id));
  if (retired.size === 0) return;
  resolutions.forEach((entry, index) => {
    if (entry.outcome !== null) return;
    if (!retired.has(entry.task.id)) return;
    resolutions[index] = { ...entry, outcome, actor: 'engine', on: date };
  });
}

/**
 * Retires every card this pass replaced rather than repeated, in place.
 *
 * `supersededWeatherTasks` in the engine is the judgement and nothing here repeats
 * it: `runDay` has already made it, has already checked through
 * `supersessionsHonoured` that the replacement really came out, and hands back
 * only the tasks whose fresh card is on the gardener's screen. This is the
 * ledger's half, which is the same half `replaySeason` does with
 * `SeededDay.withdrawn` and the scheduled pass does with `cancellationsToFile`.
 *
 * Until it ran, a retired card sat in this ledger with no outcome at all: it
 * went on refusing its own replacement as a duplicate for the rest of its
 * window, the scripted gardener could answer a card that had been withdrawn,
 * and whatever was left of it became an `observe.confirm` question and then an
 * engine expiry, which is section 5.10's count of the product talking to
 * itself. So every one of those figures counted work that no longer existed.
 *
 * **Exported for its own test, which cannot go through `simulateSeason`.** A
 * frost supersession fires when the forecast moves between two passes, and a
 * season recording is one fixed series of rows that never does; see "What a
 * recording cannot show" in the README for why that is a proof rather than an
 * absence of evidence. So the ledger's own rule is proved here and the judgement
 * behind it is proved in `packages/task-engine`.
 *
 * @param resolutions - The run's ledger, amended in place.
 * @param superseded - The tasks this pass retired, from `DayOutcome.superseded`.
 * @param date - The day the replacement landed.
 */
export function recordSupersessions(
  resolutions: Resolution[],
  superseded: readonly Task[],
  date: string,
): void {
  recordTakenBack(resolutions, superseded, 'superseded', date);
}

/**
 * Withdraws every card this pass no longer has a reason for, in place.
 *
 * `unjustifiedWeatherTasks` in the engine is the judgement and nothing here
 * repeats it: `runDay` has already made it, against the candidates the generator
 * proposed rather than against what the validator released, so a card is never
 * withdrawn because the gardener's week was full.
 *
 * Unlike a supersession there is no replacement to wait for, so this is filed
 * unconditionally. The job is not needed, and holding the card until something
 * stands in for it would hold it for ever.
 *
 * Until it ran, such a card sat in this ledger with no outcome at all: it went
 * on refusing its own re-proposal as a duplicate for the rest of its window, the
 * scripted gardener could answer a card the product had taken back, and whatever
 * was left of it became an `observe.confirm` question and then an engine expiry,
 * which is section 5.10's count of the product talking to itself.
 *
 * @param resolutions - The run's ledger, amended in place.
 * @param withdrawn - The tasks this pass took back, from `DayOutcome.withdrawn`.
 * @param date - The day it decided.
 */
export function recordWithdrawals(
  resolutions: Resolution[],
  withdrawn: readonly Task[],
  date: string,
): void {
  recordTakenBack(resolutions, withdrawn, 'withdrawn', date);
}

/** Files everything one space's pass released into the run's ledger. */
function recordReleases(into: Resolution[], outcome: DayOutcome, date: string): void {
  for (const [index, task] of outcome.tasks.entries()) {
    into.push({
      task,
      family: outcome.released[index]?.family ?? 'observe.confirm',
      ruleId: outcome.released[index]?.rule_id ?? null,
      releasedOn: date,
      outcome: null,
      actor: null,
      on: null,
    });
  }
}

/**
 * Runs the engine forward over a whole recorded season, with a gardener in it.
 *
 * @param run - The garden, the recording, the profile and the seed.
 * @returns Every task the season released and what became of each one.
 */
export function simulateSeason(run: SeasonRun): SeasonResult {
  const dates = datesOf(run);
  // The one crossing from the recording to the series every rule reads, made
  // here so nothing past this line holds a list of rows to index; see
  // `readForecast` in `@trellis/domain`.
  const recording = readForecast(run.recording);
  // The flag's own band as the figure the cap counts, once for the whole walk:
  // a gardener's answer does not move while a season is being planned.
  const minutesAWeek = minutesAWeekForBand(run.timeBudget);
  const resolutions: Resolution[] = [];
  const held: HeldCandidate[] = [];
  const rejections: { family: TaskFamily; reason: string }[] = [];
  let candidates = 0;

  // The garden as it stands, which a question about a plant moves. Everything
  // else about a run is fixed, so this is the one thing that is folded rather
  // than read from `run`.
  let spaces = run.spaces;

  for (const date of dates) {
    const at = parseIsoDate(date);
    expireClosed(resolutions, at, date);
    // The plants grow while the plan is being made, which is the same statement
    // `replaySeason` makes and for the same reason: a stage entered by time
    // alone needs nobody, and a run that left every planting where the fixture
    // put it measured a season in which time never passed. Only what time
    // settles moves here; the gardener's own answers are folded at the foot of
    // the day. The same day ends a tender plant the first autumn frost has
    // reached, which needs nobody either; see `end.ts` in the engine.
    spaces = spaces.map((space) => settledSpace(space, run.crops, run.climate, date));
    // Once for the day rather than once per space, because the weather is the
    // garden's and not a bed's.
    const weather = forecastOn(recording, date);

    for (const space of spaces) {
      const outcome = runDay({
        at,
        today: date,
        units: run.units,
        space,
        crops: run.crops,
        climate: run.climate,
        forecast: weather.forecast,
        forecastReach: weather.reach,
        minutesAWeek,
        openTasks: openIn(resolutions, space.id, at),
        // Nothing, because `openIn` here already drops a card the moment it is
        // answered. See `DayInput.answered`, which is the phone's problem alone.
        answered: new Set(),
        unanswered: unanswered(resolutions, space.id, at),
        // Read again for every space, so a space earlier in the day has already
        // spent part of the same week. One gardener, one week.
        releasedThisWeek: releasedInTheWeekBefore(resolutions, at),
      });

      candidates += outcome.judged.length;
      held.push(...outcome.held);
      recordRejections(rejections, outcome.judged);
      // Before the releases, so the replacement is filed into a ledger the card
      // it replaces has already left. The order is what stops the pair being
      // read for one moment as two live cards about one night.
      recordSupersessions(resolutions, outcome.superseded, date);
      recordWithdrawals(resolutions, outcome.withdrawn, date);
      recordReleases(resolutions, outcome, date);
    }

    spaces = applyAnswers(run, resolutions, spaces, { at, date });
  }

  // One last sweep, so the ledger states an outcome for every job the season had
  // finished with. A job whose confirmation was still live on the last day stays
  // open, and that is the honest answer: the season ended mid-question, and
  // calling it an engine expiry would count an assumption the engine never made.
  const lastDate = dates.at(-1);
  if (lastDate !== undefined)
    expireClosed(resolutions, addDays(parseIsoDate(lastDate), 1), lastDate);

  return { days: dates, resolutions, held, rejections, candidates, spaces };
}

/** The Monday-anchored week a date falls in, for the busiest and quietest counts. */
export function weekOf(date: string): string {
  const at = parseIsoDate(date);
  // `getUTCDay` counts Sunday as zero, and a week that starts on Sunday would
  // split a weekend across two buckets, which is the one thing the realistic
  // profile is about.
  const backToMonday = (at.getUTCDay() + 6) % 7;
  return formatIsoDate(addDays(at, -backToMonday));
}

/** How many days apart two dates are, for the run's own summary line. */
export function spanDays(from: string, to: string): number {
  return differenceInDays(parseIsoDate(from), parseIsoDate(to)) + 1;
}
