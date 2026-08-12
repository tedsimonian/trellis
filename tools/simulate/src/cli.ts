import { climateCellKey } from '@trellis/climate';
import { argument, loadEnv, required } from '@trellis/config';
import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  formatMeasurement,
  fromDayOfYear,
  parseIsoDate,
  taskWindowState,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import {
  generateCandidates,
  synthesise,
  validateCandidates,
  type HeldCandidate,
} from '@trellis/task-engine';
import {
  loadGuardedCell,
  loadSpaceFile,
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
 * `--now 2027-04-15 --date 2027-04-15` asks for a forecast of a date years away,
 * gets today's instead, and every weather-derived figure silently falls back to
 * zero: the soil reads 0°C and the sowing sentence says the ground is warm enough.
 * A run that has no weather for its own date is a mistake in the command, so it
 * says so rather than printing a season built on zeros.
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

function printHeader(
  space: GardenSpace,
  climate: ClimateCell,
  forecast: Forecast,
  at: Date,
  units: UnitPreferences,
  warning: string | null,
): void {
  const today = forecast.days.find((day) => day.date === required('date'));
  const year = at.getUTCFullYear();
  const parts = [
    required('date'),
    space.location.label,
    `zone ${climate.hardiness_zone}`,
    `last frost p50 ${shortDate(year, climate.last_spring_frost.p50_day_of_year)}`,
  ];
  if (today !== undefined) {
    parts.push(
      `tmin ${formatMeasurement({ value: today.temperature_min_c, unit: 'C' }, units)}`,
      `P(frost) ${String(Math.round(today.frost_probability * PERCENT))}%`,
    );
  }
  console.log(parts.join('  '));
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

const space = await loadSpaceFile(required('space'));
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate, warning: climateWarning } = await loadGuardedCell(space, dateArgument);
// The recording cache is filed under the cell rather than under the garden, so
// two gardens in one cell replay the same weather.
const cellKey = climateCellKey(space.location.latitude, space.location.longitude);

const { forecast } = await resolveForecast(
  {
    host: env.TRELLIS_FORECAST_HOST,
    latitude: space.location.latitude,
    longitude: space.location.longitude,
    timezone: space.location.timezone,
    cellKey,
    timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
    provider: frostProviderFor(env.TRELLIS_FROST_PROVIDER),
    apiKey: env.TRELLIS_OPEN_METEO_API_KEY,
  },
  { source: env.TRELLIS_WEATHER_SOURCE, today: now, requested: at },
);

requireForecastFor(forecast, dateArgument);

const units = unitPreferencesFrom(space);
// One pass on one day for one space, so nothing has been released before it:
// both counts start at zero and the caps are measured from there.
const context = {
  at,
  units,
  space,
  crops,
  climate,
  forecast,
  timeBudget: timeBudgetFrom(),
  openTasks: [],
  // Nothing has been released before this pass, so nothing can have gone
  // unanswered either. A confirmation needs a job whose window closed with
  // nothing said, and a single day for a single space has no such history.
  // `pnpm simulate:season` is the command that walks one.
  unanswered: [],
  releasedToday: 0,
  releasedThisWeek: 0,
};
const { candidates, held } = generateCandidates(context);
const { validated, judged } = validateCandidates(context, candidates);

printHeader(space, climate, forecast, at, units, climateWarning);

const slugFor = (plantingId: string | null): string =>
  space.plantings.find((planting) => planting.id === plantingId)?.crop_slug ?? 'unknown';

for (const candidate of validated) {
  printTask(synthesise(candidate, at, units), candidate, at, slugFor(candidate.planting_id));
}
for (const item of held) printHeld(item);
for (const item of judged) {
  if (item.status === 'rejected') printRejected(item);
}

const rejected = judged.filter((item) => item.status === 'rejected').length;
console.log(
  `${String(validated.length)} released, ${String(held.length)} held, ${String(rejected)} rejected, ` +
    `from ${String(candidates.length)} candidates over ${String(space.plantings.length)} plantings.`,
);
