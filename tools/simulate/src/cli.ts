import { climateCellKey } from '@trellis/climate';
import { argument, argumentList, loadEnv, required } from '@trellis/config';
import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  formatMeasurement,
  fromDayOfYear,
  minutesAWeekForBand,
  parseIsoDate,
  readForecast,
  taskWindowState,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { runDay, type HeldCandidate } from '@trellis/task-engine';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  timeBudgetFrom,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { frostProviderFor, resolveForecast } from '@trellis/weather';

/** Column width for the status word at the start of each block, so the output lines up. */
const STATUS_COLUMN_WIDTH = 10;

/** Percent, for printing a probability the way a person reads one. */
const PERCENT = 100;

/** The span the resolved forecast covers, in words, for the refusal below. */
function forecastCoverage(forecast: Forecast): string {
  const covered = forecast.days.map((day) => day.date);
  const first = covered[0];
  const last = covered.at(-1);
  return first === undefined || last === undefined ? 'no days at all' : `${first} to ${last}`;
}

/**
 * Refuses a forecast that says nothing about the day being simulated.
 *
 * The weather source picks a live forecast whenever `--now` and `--date` are close
 * enough for one to reach, and a live forecast is about the real next few days. So
 * `--now 2027-04-15 --date 2027-04-15` asks for a forecast of a date years away and
 * gets today's instead, which leaves every rule that reads the weather with nothing
 * to read on the day being simulated. No frost warning and no heat warning can
 * fire, no rain can cover a watering, and the greenhouse holds for want of a
 * sunshine share, so the printed day is one where the weather never happened rather
 * than the day that date would really produce. A run that has no weather for its
 * own date is a mistake in the command, so it says so rather than printing it.
 *
 * @param forecast - The resolved forecast.
 * @param date - The simulated date, as it was written on the command line.
 * @throws {Error} When the forecast carries no row for that date.
 */
function requireForecastFor(forecast: Forecast, date: string): void {
  if (forecast.days.some((day) => day.date === date)) return;
  throw new Error(
    `The resolved weather says nothing about ${date}. It covers ${forecastCoverage(forecast)}.\n` +
      'Drop --now, or set it to a real date near --date, so a committed recording is replayed instead of a live forecast.',
  );
}

function pad(word: string): string {
  return word.padEnd(STATUS_COLUMN_WIDTH, ' ');
}

/** Formats a day of year as the month and day a gardener would say. */
function shortDate(year: number, dayOfYearValue: number): string {
  const date = fromDayOfYear(year, dayOfYearValue);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}`;
}

function windowLabel(task: Task): string {
  const format = (date: Date): string =>
    `${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  return `${format(task.window_start)} -> ${format(task.window_end)}`;
}

/** The garden's own place, which is an account fact and identical on every space. */
function placeLabel(spaces: readonly GardenSpace[]): string {
  return spaces[0]?.location.label ?? 'nowhere';
}

/** How many spaces this run covers, in the words a person would read. */
function spaceCount(spaces: readonly GardenSpace[]): string {
  return `${String(spaces.length)} ${spaces.length === 1 ? 'space' : 'spaces'}`;
}

/** The two weather figures the run's own day carries, where the forecast has it. */
function weatherParts(forecast: Forecast, units: UnitPreferences): readonly string[] {
  const today = forecast.days.find((day) => day.date === required('date'));
  if (today === undefined) return [];
  return [
    `tmin ${formatMeasurement({ value: today.temperature_min_c, unit: 'C' }, units)}`,
    // A day no national model answered for states no probability, and the run's
    // own header says so rather than printing a figure nobody supplied.
    `P(frost) ${today.frost_probability === null ? 'unanswered' : `${String(Math.round(today.frost_probability * PERCENT))}%`}`,
  ];
}

function printHeader(
  spaces: readonly GardenSpace[],
  climate: ClimateCell,
  forecast: Forecast,
  at: Date,
  units: UnitPreferences,
  warning: string | null,
): void {
  const year = at.getUTCFullYear();
  console.log(
    [
      required('date'),
      placeLabel(spaces),
      spaceCount(spaces),
      `zone ${climate.hardiness_zone}`,
      `last frost p50 ${shortDate(year, climate.last_spring_frost.p50_day_of_year)}`,
      ...weatherParts(forecast, units),
    ].join('  '),
  );
  console.log('');
  if (warning !== null) {
    console.log(warning);
    console.log('');
  }
  console.log(`units: ${units.length} lengths, ${units.temperature} temperatures`);
  console.log('');
  console.log(`weather: ${forecast.provenance}`);
  console.log('');
}

function printTask(task: Task, candidate: TaskCandidate, at: Date, slug: string): void {
  console.log(
    `${pad('RELEASED')}urgency ${String(task.urgency)}  window ${windowLabel(task)}  ${taskWindowState(task, at)}`,
  );
  console.log(`  ${task.headline}`);
  // The card's two lines first, then the full instruction below them, which is
  // the order the two surfaces put them in.
  console.log(`  ${task.card_body}`);
  console.log('');
  for (const line of task.instructions.split('\n')) console.log(`  ${line}`);
  console.log(
    `  [ template ${task.template_id} | crop ${slug} v${String(candidate.justification.crop_version)} ` +
      `| ${candidate.justification.precondition} ]`,
  );
  console.log('');
}

function printHeld(held: HeldCandidate): void {
  console.log(`${pad('HELD')}${held.family} ${held.crop_slug}`);
  console.log(`  ${held.reason}`);
  console.log('');
}

function printRejected(judged: JudgedCandidate): void {
  console.log(`${pad('REJECTED')}${judged.candidate.rule_id}`);
  console.log(`  ${judged.reason ?? 'no reason recorded'}`);
  console.log('');
}

const env = loadEnv();
const dateArgument = required('date');
const at = parseIsoDate(dateArgument);
// The wall clock is read exactly once, here at the edge, and injected
// everywhere below. Nothing inside the engine reads it, which is what makes a
// season replayable and what an ESLint rule enforces.
const now = argument('now') === undefined ? new Date() : parseIsoDate(required('now'));

// `--space` once per space. A gardener has one hour a week and not one hour per
// space, so a run that names two of them shows the shared weekly cap doing its
// job: the second pass sees what the first one already released.
const spaces = await loadSpaceFiles(argumentList('space'));
const [account] = spaces;
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate, warning: climateWarning } = await loadGuardedCell(account, dateArgument);
// The recording cache is filed under the cell rather than under the garden, so
// two gardens in one cell replay the same weather.
const cellKey = climateCellKey(account.location.latitude, account.location.longitude);

const { forecast } = await resolveForecast(
  {
    host: env.TRELLIS_FORECAST_HOST,
    latitude: account.location.latitude,
    longitude: account.location.longitude,
    timezone: account.location.timezone,
    cellKey,
    timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
    provider: frostProviderFor(env.TRELLIS_FROST_PROVIDER),
    apiKey: env.TRELLIS_OPEN_METEO_API_KEY,
  },
  { source: env.TRELLIS_WEATHER_SOURCE, today: now, requested: at },
);

requireForecastFor(forecast, dateArgument);

const units = unitPreferencesFrom(account);
// The band `--time-budget` named as the figure the cap counts. The flag stays a
// band because five words a person can type is what a command line wants, and
// this is the one crossing from what they typed to what the planner reads.
const minutesAWeek = minutesAWeekForBand(timeBudgetFrom());

printHeader(spaces, climate, forecast, at, units, climateWarning);

/** What one space's pass produced, kept so the run can total it at the end. */
interface SpaceRun {
  readonly space: GardenSpace;
  readonly released: readonly TaskCandidate[];
  readonly tasks: readonly Task[];
  readonly held: readonly HeldCandidate[];
  readonly judged: readonly JudgedCandidate[];
}

const runs: SpaceRun[] = [];
// One shared week across every space, which is the whole reason the passes run
// in a loop rather than side by side. It counts what has already been released
// today, because on a single simulated day nothing was released before it.
let releasedThisWeek = 0;

for (const space of spaces) {
  const outcome = runDay({
    at,
    today: dateArgument,
    units,
    space,
    crops,
    climate,
    // The one crossing from the recording the weather source answered with to
    // the series every rule reads; see `readForecast` in `@trellis/domain`.
    forecast: readForecast(forecast),
    // `requireForecastFor` above stops the run where the resolved weather says
    // nothing about the day being simulated, so by here it reaches that day.
    forecastReach: 'reaches_today',
    minutesAWeek,
    openTasks: [],
    // Nothing is open, so nothing can have been answered either.
    answered: new Set(),
    // Nothing has been released before this pass, so nothing can have gone
    // unanswered either. A confirmation needs a job whose window closed with
    // nothing said, and a single day for a single garden has no such history.
    // `pnpm simulate:season` is the command that walks one.
    unanswered: [],
    releasedThisWeek,
  });
  releasedThisWeek += outcome.released.length;
  runs.push({ space, ...outcome });
}

/** The crop a job is about, read off the space the job belongs to. */
function slugIn(space: GardenSpace, plantingId: string | null): string {
  return space.plantings.find((planting) => planting.id === plantingId)?.crop_slug ?? 'unknown';
}

/** Every job one space released, each with the crop it is about. */
function printReleases(run: SpaceRun): void {
  for (const [index, candidate] of run.released.entries()) {
    const task = run.tasks[index];
    if (task !== undefined)
      printTask(task, candidate, at, slugIn(run.space, candidate.planting_id));
  }
}

/** Every candidate the validator refused, with the reason it gave. */
function printRejections(run: SpaceRun): void {
  for (const item of run.judged) {
    if (item.status === 'rejected') printRejected(item);
  }
}

/** One space's whole pass, under its own name where a garden holds more than one. */
function printRun(run: SpaceRun, named: boolean): void {
  if (named) {
    console.log(`--- ${run.space.name} (${run.space.id})`);
    console.log('');
  }
  printReleases(run);
  for (const item of run.held) printHeld(item);
  printRejections(run);
}

for (const run of runs) printRun(run, spaces.length > 1);

const totals = runs.reduce(
  (running, run) => ({
    released: running.released + run.released.length,
    held: running.held + run.held.length,
    rejected: running.rejected + run.judged.filter((item) => item.status === 'rejected').length,
    candidates: running.candidates + run.judged.length,
    plantings: running.plantings + run.space.plantings.length,
  }),
  { released: 0, held: 0, rejected: 0, candidates: 0, plantings: 0 },
);

console.log(
  `${String(totals.released)} released, ${String(totals.held)} held, ` +
    `${String(totals.rejected)} rejected, from ${String(totals.candidates)} candidates over ` +
    `${String(totals.plantings)} plantings in ${String(spaces.length)} ` +
    `${spaces.length === 1 ? 'space' : 'spaces'}.`,
);
