import {
  FORECAST_HORIZON_DAYS,
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  defaultUnitPreferences,
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type HeldNote,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { generateCandidates, type HeldCandidate } from './generate.js';
import { settledSpace } from './end.js';
import {
  frostNightHasGone,
  supersededFrostTasks,
  supersessionsHonoured,
} from './frost-supersession.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';

/**
 * The scheduler, in the only form it exists in today: one generation pass per
 * space per day of a forecast, carrying what it released into the next day.
 *
 * There are two callers and they are the reason this sits in the engine rather
 * than beside either of them. `tools/season-seed` replays a committed recording
 * at build time into the season the app opens on, and the phone runs the same
 * function over a live forecast the moment onboarding has a space to run it for.
 * Two copies of a scheduler would be two answers to what a gardener is asked to
 * do, so there is one.
 *
 * **A gardener has one week, not one week per space.** So the pass walks days on
 * the outside and spaces on the inside, and the count the weekly time budget is
 * measured against is one ledger across every space. A space's own state stays
 * its own: which jobs are still open, and therefore which candidate is a
 * duplicate, is read per space out of that same ledger. Splitting the two is the
 * whole of what makes several spaces share one promise.
 *
 * Nothing here reads a clock. The first day being generated for comes from the
 * forecast and the last from the climate cell, which is the same rule the
 * generator itself is built on and the reason a season can be replayed at all.
 *
 * **A plan reaches as far as the words on it.** It used to walk the forecast and
 * nothing else, which is about a week, while the sign-in screen promised "one
 * thing at a time, all season" and the sheet was headed "Your first season". So
 * the pass now walks every day from the first of the forecast to the end of the
 * growing season, and the end of the growing season is the median first autumn
 * frost, which is one of the two figures `growing_season_days` is counted
 * between and therefore the same day the season sheet counts its own weeks to.
 * Inside the forecast nothing changes at all: each day still takes the slice of
 * it that a forecast issued that morning would have held. Past it the days carry
 * no weather, so a rule that needs weather holds and a rule that needs only the
 * calendar and the crop record goes ahead. Those later days are estimates and
 * they move as the forecast catches up with them, which the captain accepted on
 * 13 August 2026 as the cost of the plan meaning what it says.
 *
 * **The plants grow while the plan is being made.** Every day of the pass takes
 * each space with its plantings advanced to that day along the spine their own
 * records publish, which is `settledSpace` in `end.ts`. Only what time settles
 * moves, because this pass has nobody in the garden, so the plan reaches the
 * work a later stage asks for and stops where the spine waits on a person. The
 * same day that grows a plant is what ends a tender one: the first autumn frost
 * is a fact about the calendar and needs nobody either.
 *
 * The climate cell arrives already guarded. `guardFrostDates` lives in
 * `@trellis/climate`, which this package may not depend on, and the guard is a
 * judgement about a place rather than a step of the pass: the caller decides
 * what to plan against and this plans against it.
 */

/** One day of a replayed season, and what the engine released into it. */
export interface SeededDay {
  /** The calendar date, in the garden's own timezone. */
  readonly date: string;
  /**
   * Candidates the validator let through on this day, in generation order.
   *
   * Across every space, in the order the spaces are given, and each one carries
   * its own `garden_space_id`. A day is a day in the whole garden rather than in
   * one bed, which is what the Tasks screen has always drawn.
   */
  readonly released: readonly TaskCandidate[];
  /**
   * What the day decided not to ask for, filtered to the closed vocabulary.
   *
   * **The engine's own sentences are not on here and must never be.** A rule
   * that declines writes a reason for a log, and a sweep of every committed
   * fixture counted 17,881 of them in at least 102 shapes: one whole family is
   * the product admitting a curation hole, another is a fact about its own
   * pacing, and none of them passes a copy cap or the two measurement gates. So
   * a hold reaches a phone only through `HeldCandidate.note`, which is a value
   * from the set `@trellis/domain`'s `held.ts` closes, and a hold with no note
   * is dropped here rather than carried and ignored.
   *
   * Across every space, like `released`, and in generation order. Two rules can
   * hold the same kind for one planting on one day, which a crop with both a
   * tray and a bed sowing ahead of it does; the reader picks, because which of
   * the two the gardener is waiting for is a question about a surface rather
   * than about the plan.
   *
   * Nothing here changes what was released. It explains a wait; it does not
   * create or remove work.
   */
  readonly held: readonly HeldNote[];
}

/** Everything the replay needs, assembled by the caller that did the reading. */
export interface SeasonInput {
  /**
   * The gardener's spaces, in the order they were added.
   *
   * Order is load bearing where the shared weekly cap binds: the pass runs them
   * in this order on each day, so a cap that runs out part way through a day
   * runs out on the later spaces. The order a gardener added their spaces in is
   * the only order the product has ever known about, and it is the one the
   * carousel already draws them in.
   */
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** The cell the season is planned against, after the terrain guard has run. */
  readonly climate: ClimateCell;
  readonly forecast: Forecast;
  /**
   * How much time the gardener said they have in a week, or null where nobody
   * has been asked.
   *
   * Null for the seeded garden, which is a fixture with nobody behind it. A
   * gardener who has come through onboarding always has a band, because step 6
   * has no skip.
   */
  readonly timeBudget?: WeeklyTimeBudget | null;
  /**
   * What the garden was already carrying when this replay starts, or nothing.
   *
   * Adding a space re-plans from today across every space, and today is rarely
   * the first day of the season. The week before it is real: jobs were released
   * into it, and some of their windows are still open. Handed those days, the
   * replay starts with the weekly count and the open set the garden actually
   * has, so the shared budget stays a promise across the seam and a job already
   * open is not offered a second time.
   *
   * Empty for a first season, which by definition has nothing behind it.
   */
  readonly carried?: readonly SeededDay[];
  /**
   * The candidates the gardener has already settled, by identifier.
   *
   * Handed straight to `DayInput.answered`, which is where it is read and why.
   *
   * Empty for a walk with nobody in the garden, which is what a first season is.
   */
  readonly answered?: readonly string[];
}

/** A replayed season, and the units every figure in it was written in. */
export interface ReplayedSeason {
  readonly days: readonly SeededDay[];
  readonly units: UnitPreferences;
  /**
   * Candidates the walk retired, by identifier, which the caller must drop too.
   *
   * A frost card whose night or band moved under it is replaced rather than
   * repeated; see `supersededFrostTasks`. The replay drops the retired task out
   * of its own ledger so the fresh candidate is no longer a duplicate, and the
   * days it was released on are the caller's: `carried` names days this walk
   * does not emit, and the gardener must never hold both the stale card and the
   * one that replaced it.
   *
   * Empty for a first season, which carries nothing behind it. A walk over one
   * committed recording can still fill it, because the trigger is the night
   * rather than the band: the first protective night moves forward as nights are
   * used up. See `replaceableIn`, which is what keeps a card whose own night has
   * already gone out of it.
   */
  readonly retracted: readonly string[];
}

/**
 * Tasks in one space still worth suppressing a duplicate against, at an instant.
 *
 * A task whose window has closed is no longer open, so a candidate that would
 * repeat it is a new job rather than a duplicate. Keeping closed tasks in the
 * list would stall the season on day two.
 *
 * Filtered by space because that is the scope the check has: `openTasks` is what
 * one space is already carrying, and a watering job open in the greenhouse says
 * nothing about the same job in the back bed.
 *
 * An answered card stays, which is where this parts from both the scheduled
 * pass and the season simulator. The phone holds a released card from the
 * morning it is handed over to the moment its window shuts, whether or not it
 * was answered, and that is what stops a job the gardener has just done being
 * asked for again tomorrow morning. What an answer does change is that the card
 * may no longer be replaced; see `DayInput.answered`.
 *
 * @param tasks - Every task the replay has released so far.
 * @param spaceId - The space being generated for.
 * @param at - The instant the pass is running at.
 * @returns The tasks in that space whose windows are still open.
 */
function openIn(tasks: readonly Task[], spaceId: string, at: Date): readonly Task[] {
  return tasks.filter(
    (task) => task.garden_space_id === spaceId && task.window_end.getTime() >= at.getTime(),
  );
}

/**
 * How many tasks were released in the week ending at a given instant.
 *
 * The count the weekly time budget is measured against, over the trailing
 * window `WEEKLY_RELEASE_WINDOW_DAYS` names. Counted across every space, because
 * the budget is the gardener's time and a bed does not have any.
 *
 * @param tasks - Every task released so far, whether or not its window is open.
 * @param at - The instant the pass is running at.
 * @returns How many of them were released inside the window.
 */
function releasedInTheWeekBefore(tasks: readonly Task[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return tasks.filter((task) => task.created_at.getTime() > from).length;
}

/**
 * The forecast as it would have been issued on one of its own days.
 *
 * The engine reads `forecast.days` as the days ahead of it: it slices a cadence
 * off the front, and it looks for a run of hot days from the first row onward.
 * A forecast replayed a day at a time has to honour that, or day five plans
 * against weather that happened on day one and warns about a heat run that has
 * already passed.
 *
 * Two bounds, and the second one only became visible when a whole season was
 * replayed. The front of the slice is the day being generated for. The back is
 * `FORECAST_HORIZON_DAYS`, because a recording longer than a forecast would
 * otherwise hand the engine foresight no forecast could ever have had: a season
 * recording is 200 days of measured weather, and without this bound the day it
 * opens on would plan against every frost and every heat run until October.
 * With a seven day recording the bound never binds, which is why the seeded
 * season is unchanged by it.
 *
 * Inside the horizon the slice still shortens as the recording runs out, which
 * is honest. A forecast holds one issue, so the last day of it knows about one
 * day.
 */
function forecastFrom(forecast: Forecast, date: string): Forecast {
  const start = forecast.days.findIndex((day) => day.date === date);
  if (start < 0) return { ...forecast, days: [] };
  return { ...forecast, days: forecast.days.slice(start, start + FORECAST_HORIZON_DAYS) };
}

/**
 * Every day the plan covers, as `YYYY-MM-DD`, in order.
 *
 * From the first day of the forecast to the end of the growing season, and never
 * shorter than the forecast itself. The floor is what keeps the seven day case
 * exactly as it was: a garden set up after the season has already ended still
 * gets its week, because a week of real weather is the one thing the product can
 * always say something true about.
 *
 * The end of the growing season is the median first autumn frost. It is not a
 * choice: `growing_season_days` is counted between the median last spring frost
 * and this date, so the sheet's own "week 17 of 26" and the last day this plan
 * reaches are two readings of one pair of numbers and cannot disagree.
 *
 * **Nothing at all where the forecast holds no days**, which is the honest
 * answer and not a plan for a garden: a season starts from the first row of the
 * weather it was handed, so with no row there is no first day and nothing to
 * count from. A caller replacing a standing plan with what this returns has to
 * ask before it walks, because an empty plan drawn over a real one is a season
 * that reaches nothing. `forecastCarriesARebuild` in
 * `apps/app/src/season/replan.ts` is the phone's own asking, and refusing the
 * rebuild there is what keeps the gardener's plan.
 *
 * @param climate - The cell being planned against, guard already applied.
 * @param forecast - The forecast this plan starts from.
 * @returns The dates, in order, or nothing when the forecast holds no days.
 */
function planningDays(climate: ClimateCell, forecast: Forecast): readonly string[] {
  const first = forecast.days[0]?.date;
  if (first === undefined) return [];
  const start = parseIsoDate(first);
  const seasonEnd = endOfTheGrowingSeason(climate, start.getUTCFullYear());
  const forecastEnd = parseIsoDate(forecast.days[forecast.days.length - 1]?.date ?? first);
  const end = seasonEnd.getTime() > forecastEnd.getTime() ? seasonEnd : forecastEnd;

  const dates: string[] = [];
  for (let at = start; at.getTime() <= end.getTime(); at = addDays(at, 1)) {
    dates.push(formatIsoDate(at));
  }
  return dates;
}

/**
 * The days behind this replay, as the tasks they released.
 *
 * The wire a season is stored in holds candidates rather than tasks, because a
 * candidate carries no language and the phone writes the language in the
 * gardener's own units. The two things a replay needs from its own past are the
 * window and the day the job was released on, and both survive that: the window
 * is the candidate's and the release day is the day it sits in.
 *
 * @param days - The days already released, oldest first.
 * @param units - The units this replay is writing in.
 * @returns Every task those days released, in order.
 */
function carriedTasks(days: readonly SeededDay[], units: UnitPreferences): readonly Task[] {
  const tasks: Task[] = [];
  for (const day of days) {
    const at = parseIsoDate(day.date);
    for (const candidate of day.released) tasks.push(synthesise(candidate, at, units));
  }
  return tasks;
}

/**
 * The units a season is written in, which are the account's and not a space's.
 *
 * A gardener has one place, so every space carries the same country and the
 * first one answers for all of them. `garden-plot.html` states that as the
 * data model rule the second space rests on: where you live is account level
 * and is never asked twice.
 *
 * @param spaces - The gardener's spaces.
 * @returns The two settings.
 * @throws {Error} When there are no spaces, which is not a season.
 */
function unitsFor(spaces: readonly GardenSpace[]): UnitPreferences {
  const first = spaces[0];
  if (first === undefined) throw new Error('A season needs at least one garden space.');
  return defaultUnitPreferences(first.location.country);
}

/**
 * The holds a phone may be given, out of everything a day declined to raise.
 *
 * The whole of the filter, and it is one line because the decision was made
 * where the rule declined rather than here: a hold carries a note when the
 * closed vocabulary has a fact for it and null otherwise, so this drops the
 * developer's sentence and keeps the value. Reading the sentence to work out
 * what a hold meant is the thing this shape exists to make impossible.
 *
 * @param held - Every rule that declined in one space on one day.
 * @returns The ones with a fact behind them, in generation order.
 */
function speakableHolds(held: readonly HeldCandidate[]): readonly HeldNote[] {
  return held.flatMap((entry) =>
    entry.note === null ? [] : [{ planting_id: entry.planting_id, reason: entry.note }],
  );
}

/**
 * Runs the engine forward over every day of the season, in every space.
 *
 * @param input - The spaces, the crops, the guarded cell, the forecast, the band
 *        and whatever the garden was already carrying.
 * @returns The season and the units it was written in.
 * @throws {Error} When the input names no spaces.
 */
export function replaySeason(input: SeasonInput): ReplayedSeason {
  const units = unitsFor(input.spaces);
  const ledger: Task[] = [...carriedTasks(input.carried ?? [], units)];
  const answered = new Set(input.answered ?? []);
  const days: SeededDay[] = [];
  const retracted: string[] = [];

  for (const date of planningDays(input.climate, input.forecast)) {
    const at = parseIsoDate(date);
    const released: TaskCandidate[] = [];
    const held: HeldNote[] = [];
    for (const space of input.spaces) {
      const outcome = runDay({
        at,
        // The day being planned, which a replay reaches its instant from rather
        // than the other way round: `at` is that day's own UTC midnight.
        today: date,
        units,
        // Grown into the day being planned. The pass walks a whole season and a
        // plant does not stand still for it: until this ran, every planting was
        // handed to every day of the plan at the stage it held on the first
        // morning, so a radish that reaches its last stage in a fortnight was
        // planned as a seedling into October and sixteen of the nineteen rules
        // were gated on a stage nothing moved. Only what time settles moves
        // here, which is the same statement `unanswered` makes below: a replay
        // has nobody in the garden, so a stage entered by an observation or by
        // an answered job stays exactly where it is.
        //
        // The day ends a plant as well as growing one. A tender crop still
        // standing after the first autumn frost is over, and a plan that kept
        // it standing kept asking about it for the rest of the recording; see
        // `end.ts`.
        space: settledSpace(space, input.crops, input.climate, date),
        crops: input.crops,
        climate: input.climate,
        forecast: forecastFrom(input.forecast, date),
        timeBudget: input.timeBudget ?? null,
        openTasks: openIn(ledger, space.id, at),
        answered,
        // Empty, and it is a statement rather than a stub. This replay has nobody
        // in the garden: it walks a forecast forward to show what a season looks
        // like, and it is what a gardener's first season is built from the moment
        // they finish onboarding. A confirmation asks somebody what they did about
        // a job, so raising one here would be asking about a job that was never
        // offered to anybody, on a day before the garden existed. The season
        // simulator is the caller with a gardener in it, and it fills this.
        unanswered: [],
        // Read again for every space, because a space earlier in the day has
        // already spent part of the same week's budget. This is the one line
        // that makes several spaces share one promise rather than each getting
        // their own.
        releasedThisWeek: releasedInTheWeekBefore(ledger, at),
      });
      retract(ledger, outcome.superseded);
      retracted.push(...outcome.superseded.map((task) => task.id));
      ledger.push(...outcome.tasks);
      released.push(...outcome.released);
      held.push(...speakableHolds(outcome.held));
    }
    days.push({ date, released, held });
  }

  return { days, units, retracted };
}

/**
 * Drops every retired task out of the ledger, in place.
 *
 * The ledger is what `openIn` reads, so a task still on it after this walk
 * decided to replace it would refuse the replacement as a duplicate on every
 * remaining day of the season.
 *
 * Only the ledger, because the days this walk has already emitted cannot hold
 * one: a forecast row's band never moves between the days of a single walk, so
 * the only card a walk ever retires came in on `carried`, which is the caller's
 * to drop. `ReplayedSeason.retracted` is how it is told.
 *
 * @param ledger - Every task the replay is carrying, mutated in place.
 * @param superseded - The tasks this day replaced.
 */
function retract(ledger: Task[], superseded: readonly Task[]): void {
  const gone = new Set(superseded.map((task) => task.id));
  const kept = ledger.filter((task) => !gone.has(task.id));
  ledger.length = 0;
  ledger.push(...kept);
}

/** Everything one day of the pass needs. The caller holds the state between days. */
export interface DayInput {
  readonly at: Date;
  /**
   * The calendar day that instant falls on, where the garden is. See
   * `GenerationContext.today`, which this is handed straight to.
   */
  readonly today: string;
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  /** Already sliced to this day and capped at the forecast horizon. */
  readonly forecast: Forecast;
  readonly timeBudget: WeeklyTimeBudget | null;
  /** Tasks still open at the start of the day, for suppression and the cap. */
  readonly openTasks: readonly Task[];
  /**
   * Which of those the gardener has already answered, by identifier.
   *
   * A card that is finished with may not be replaced. `supersededFrostTasks`
   * retires the card it replaces, and retiring one somebody has already
   * answered takes their answer, and the diary entry written from it, off the
   * record for good; the scheduled pass cannot reach that state because
   * `readOpenTasks` filters on `status = 'released'`, and the season simulator
   * cannot because it drops a card from its own open set the moment it is
   * answered.
   *
   * It says nothing about suppression or about the caps, which read
   * `openTasks`. The phone deliberately holds an answered card open until its
   * window shuts, because that is what stops a job just done being asked for
   * again tomorrow morning.
   *
   * Empty for a caller with nobody in the garden.
   */
  readonly answered: ReadonlySet<string>;
  /**
   * Tasks whose window closed with nothing said, which is what the engine asks
   * about. See `GenerationContext.unanswered`.
   */
  readonly unanswered: readonly Task[];
  readonly releasedThisWeek: number;
}

/** What one day of the pass produced, before anybody has answered any of it. */
export interface DayOutcome {
  /** Candidates the validator let through, in generation order. */
  readonly released: readonly TaskCandidate[];
  /** The same candidates with their language written, which is what a gardener sees. */
  readonly tasks: readonly Task[];
  /** Every rule that declined to produce a candidate, and why. */
  readonly held: readonly HeldCandidate[];
  /** Every candidate the validator judged, released or refused, with its reason. */
  readonly judged: readonly JudgedCandidate[];
  /**
   * Open frost tasks this day replaced rather than repeated.
   *
   * See `supersededFrostTasks`. The caller holds the open set, so retiring them
   * is the caller's: the replay drops them from its own ledger, the scheduled
   * pass cancels them through `set_task_status`, and both reach the same garden
   * because the judgement behind them is one function.
   */
  readonly superseded: readonly Task[];
}

/**
 * One day of the pass for one space: generate, validate, write the language.
 *
 * Exported because three callers now need the day rather than the season.
 * `replaySeason` above walks a forecast with nobody in the garden,
 * `pnpm simulate:season` walks a whole recorded year with a scripted gardener
 * answering and ignoring what comes out, and `pnpm simulate` runs a single day.
 * All three have to be the same three steps in the same order against the same
 * context, or the season the simulator measures is not the season the product
 * would have produced.
 *
 * It holds no state at all. Which tasks are still open, how many were released
 * this week and what the gardener did about any of them are the caller's, which
 * is what lets the simulator take tasks out of the open set as they are
 * answered and lets the seeded replay leave them all in.
 *
 * @param input - The context for one day, with the state already worked out.
 * @returns What the day released, held and refused.
 */
/**
 * The open cards a fresher candidate is allowed to replace.
 *
 * Everything the gardener is still being asked about. A card they have answered
 * stays in `openTasks`, because the phone holds one until its window shuts, and
 * comes out here, because replacing it would take their answer off the record.
 *
 * A frost card whose night has already gone comes out too. On the morning after
 * a frost the card for last night is still in `openIn`, because a walk steps at
 * UTC midnight and a frost window ends at that same midnight, while the
 * generator's first protective night has moved on. Replacing it would retire
 * work the gardener was correctly shown, and nothing can usefully replace it
 * anyway.
 *
 * That reading is `frostNightHasGone` rather than this function's own
 * arithmetic, which compared the window's end against the walk instant. The two
 * agree on every day of a walk, because a walk's instant is always the UTC
 * midnight a frost window ends at, and they stop agreeing the moment a caller
 * runs at any other instant. The scheduled pass is exactly that caller, it runs
 * at five where the garden is, and it retired a spent card for every garden
 * from UTC+5 east. One definition, on the garden's own calendar, is what keeps
 * the device and the account from answering differently.
 */
function replaceableIn(input: DayInput): readonly Task[] {
  return input.openTasks.filter(
    (task) => !input.answered.has(task.id) && !frostNightHasGone(task, input.today),
  );
}

export function runDay(input: DayInput): DayOutcome {
  const { candidates, held } = generateCandidates({ ...input, releasedToday: 0 });
  // The generator reads nothing about which tasks are open, so what it proposes
  // is the honest test of what today would ask for and can be compared with what
  // the gardener is already holding. A frost card the fresh candidate replaces
  // comes out of the open set before validation, or `rejectForDuplicate` would
  // refuse the replacement against the very card it replaces.
  const proposed = supersededFrostTasks(input.space, replaceableIn(input), candidates);
  const retired = new Set(proposed.map((task) => task.id));
  const context = {
    ...input,
    releasedToday: 0,
    openTasks: input.openTasks.filter((task) => !retired.has(task.id)),
  };
  const { validated, judged } = validateCandidates(context, candidates, proposed);
  return {
    released: validated,
    tasks: validated.map((candidate) => synthesise(candidate, input.at, input.units)),
    held,
    judged,
    // Only the ones whose replacement is really out. The gardener must never
    // hold two cards about one night, and never fewer than one, so a proposal
    // whose replacement the validator refused leaves the stale card standing.
    superseded: supersessionsHonoured(input.space, proposed, validated),
  };
}
