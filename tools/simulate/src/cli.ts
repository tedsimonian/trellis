import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { DATA_DIR, argument, loadEnv, required } from '@trellis/config';
import { indexCropsBySlug, lintCropSet, loadCropRecords } from '@trellis/crop-schema';
import {
  defaultUnitPreferences,
  formatMeasurement,
  fromDayOfYear,
  gardenSpaceSchema,
  parseIsoDate,
  taskWindowState,
  temperatureUnitSchema,
  unitSystemSchema,
  weeklyTimeBudgetSchema,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import {
  generateCandidates,
  synthesise,
  validateCandidates,
  type HeldCandidate,
} from '@trellis/task-engine';
import { frostProviderFor, resolveForecast } from '@trellis/weather';
import { parse as parseYaml } from 'yaml';

/** Column width for the status word at the start of each block, so the output lines up. */
const STATUS_COLUMN_WIDTH = 10;

/** Percent, for printing a probability the way a person reads one. */
const PERCENT = 100;

/**
 * The unit settings this run states its figures in.
 *
 * The account's two settings, read at the edge exactly like the clock, because
 * the engine must never decide for itself how a number is written down. The
 * default is the one amendment A6 gives the garden's own country, so a Minneapolis
 * fixture prints what a Minneapolis gardener would be shown; `--length` and
 * `--temperature` override either half independently, which is what makes the two
 * settings visibly independent from the command line.
 *
 * @param space - The garden being simulated, which carries its country.
 * @returns The two settings.
 */
function unitPreferencesFrom(space: GardenSpace): UnitPreferences {
  const fallback = defaultUnitPreferences(space.location.country);
  const length = argument('length');
  const temperature = argument('temperature');
  return {
    length: length === undefined ? fallback.length : unitSystemSchema.parse(length),
    temperature:
      temperature === undefined ? fallback.temperature : temperatureUnitSchema.parse(temperature),
  };
}

/**
 * The weekly time budget this run plans against, or null where none is stated.
 *
 * `--time-budget ten_minutes|thirty_minutes|hour_plus` is onboarding step 6 on
 * the command line, and it is the only lever that changes how many jobs one
 * gardener is handed in a week. It is read at the edge for the same reason the
 * clock and the unit settings are: it is an account's answer and never the
 * engine's.
 *
 * Absent means null rather than the lowest band. The flow's own fallback for a
 * refused question is the lowest band, but that is a rule about a gardener who
 * declined to answer; a fixture has no gardener behind it to decline, so a
 * simulator run with no flag leaves the per-day and per-space caps to do the
 * work exactly as they always have.
 *
 * @returns The band, or null.
 */
function timeBudgetFrom(): WeeklyTimeBudget | null {
  const given = argument('time-budget');
  return given === undefined ? null : weeklyTimeBudgetSchema.parse(given);
}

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

/** Resolves `fixtures/x.yaml` against `data/`, and leaves an absolute path alone. */
function resolveSpacePath(given: string): string {
  return path.isAbsolute(given) ? given : path.join(DATA_DIR, given);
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

const spaceFile = resolveSpacePath(required('space'));
const space = gardenSpaceSchema.parse(parseYaml(await readFile(spaceFile, 'utf8')));

const { records, failures } = await loadCropRecords();
if (failures.length > 0) {
  for (const failure of failures) console.error(`${failure.file}: ${failure.problem}`);
  throw new Error('Crop records failed to load. Run pnpm crops:validate.');
}
const lintIssues = lintCropSet(records);
if (lintIssues.length > 0) {
  throw new Error(`${String(lintIssues.length)} crop consistency issues. Run pnpm crops:validate.`);
}
const crops = indexCropsBySlug(records);

const cellKey = climateCellKey(space.location.latitude, space.location.longitude);
const derivedClimate = (await loadClimateCells()).get(cellKey);
if (derivedClimate === undefined) {
  throw new Error(
    `No climate cell for ${cellKey}. Derive one with:\n` +
      `  pnpm climate:derive -- --latitude ${String(space.location.latitude)} ` +
      `--longitude ${String(space.location.longitude)} --timezone ${space.location.timezone} ` +
      `--today ${dateArgument}`,
  );
}

// The terrain guard runs here, between reading the cell and planning against
// it. `data/climate` records what the archive measured; where that measurement
// cannot be trusted, this is what the gardener is planned for instead.
const { cell: climate, warning: climateWarning } = guardFrostDates(derivedClimate);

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
