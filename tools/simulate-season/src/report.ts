import type { TaskFamily } from '@trellis/domain';

import { weekOf, type Resolution, type SeasonResult } from './simulate.js';

/**
 * What a season run says, in the shape plan section 12.4 draws it.
 *
 * Three of that section's blocks are not here and each one is named in the
 * output rather than quietly dropped, because a report that prints a zero it
 * cannot compute reads exactly like a report that measured one. Silent
 * truncation is the failure this file is written against.
 */

/** How many rows of a ranked list are worth reading before the tail is noise. */
const TOP_ROWS = 8;

/** Percent, for stating a share the way a person reads one. */
const PERCENT = 100;

/** The width the leading label is padded to, so the figures line up. */
const LABEL_WIDTH = 28;

/** Counts values into a map, in one place so every tally below reads the same. */
function tally<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/** The tallied entries, largest first, as `name n` pairs. */
function ranked(counts: Map<string, number>, limit = TOP_ROWS): readonly string[] {
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([name, count]) => `${name} ${String(count)}`);
}

function row(label: string, figure: string, note = ''): string {
  return `${label.padEnd(LABEL_WIDTH, ' ')}${figure}${note === '' ? '' : `   ${note}`}`;
}

/** A count and its share of a total, which is how every outcome row reads. */
function withShare(count: number, total: number): string {
  if (total === 0) return '0';
  return `${String(count).padStart(4, ' ')}   (${String(Math.round((count / total) * PERCENT))}%)`;
}

/** Every resolution of one outcome. */
function of(resolutions: readonly Resolution[], outcome: Resolution['outcome']): Resolution[] {
  return resolutions.filter((entry) => entry.outcome === outcome);
}

/** The week that carried the most released tasks, and the one that carried the fewest. */
function extremeWeeks(resolutions: readonly Resolution[]): readonly string[] {
  const counts = tally(resolutions, (entry) => weekOf(entry.releasedOn));
  const weeks = [...counts.entries()].sort((left, right) => right[1] - left[1]);
  const busiest = weeks[0];
  const quietest = weeks.at(-1);
  if (busiest === undefined || quietest === undefined) return [];
  return [
    row('busiest week', `${busiest[0]}  ${String(busiest[1])} tasks`),
    row('quietest week', `${quietest[0]}  ${String(quietest[1])} tasks`),
  ];
}

/**
 * The greenhouse families, broken out so two profiles can be set beside each other.
 *
 * The caveat is printed with the figures rather than left in this comment,
 * because the obvious reading of the two profiles side by side is the wrong one.
 * Answering a reading request does not put a reading in the space: an interior
 * temperature is a measurement, the simulator has no source for one, and
 * inventing it is the thing this product refuses to do. So what these two runs
 * measure is the answer rate on the family, which is not the same as how much
 * the feature degrades when the house goes unread.
 */
function greenhouseLines(resolutions: readonly Resolution[]): readonly string[] {
  const greenhouse = resolutions.filter(
    (entry) => entry.family.startsWith('greenhouse.') || entry.family === 'water.greenhouse',
  );
  if (greenhouse.length === 0) return [];
  const answered = greenhouse.filter((entry) => entry.outcome === 'completed').length;
  return [
    '',
    row('under glass', String(greenhouse.length)),
    row('  answered', withShare(answered, greenhouse.length)),
    ...ranked(tally(greenhouse, (entry) => `  ${entry.family}`)).map((line) => `  ${line}`),
    '  answering a reading request does not store a reading here, because there is no honest',
    '  source for an interior temperature. So reports_readings and never_reports differ in how',
    '  often the request is answered, and not in what the engine then knew about the house.',
  ];
}

/**
 * How the season's expiries split between a fact and an assumption.
 *
 * The measure plan section 5.10 asks for, and the reason the `observe.confirm`
 * family exists. An engine expiry is the product talking to itself: a window
 * closed, the question about it went unanswered too, and nobody ever said what
 * happened. A user expiry is the gardener stating that it did not happen, which
 * `data/enums/status_reason.yaml` calls `user_declined` and calls a fact.
 *
 * The two must never be added together. A run whose engine share is climbing is
 * a run where the cadence is wrong for this gardener; one whose user share is
 * climbing is a gardener deciding against the work, and lowering the cadence for
 * the second would be reading the wrong signal.
 *
 * @param expired - Every expired resolution in the run.
 * @returns The two counted lines, indented under the total.
 */
function expiryLines(expired: readonly Resolution[]): readonly string[] {
  const byEngine = expired.filter((entry) => entry.actor === 'engine');
  const byUser = expired.filter((entry) => entry.actor === 'user');
  return [
    row(
      '  the engine assumed',
      withShare(byEngine.length, expired.length),
      'nothing was ever said',
    ),
    row(
      '  the gardener declined',
      withShare(byUser.length, expired.length),
      'answered through observe.confirm',
    ),
  ];
}

/**
 * The line for the cards the pass replaced rather than repeated.
 *
 * Its own row, under the two the plan asks for and never added to either. See
 * `Resolution.outcome`: a superseded card was not answered and was not left
 * unanswered, so counting it as a completion would credit work nobody did and
 * counting it as an engine expiry would report the product talking to itself on
 * the one occasion it was doing the opposite.
 *
 * It is drawn only where the season produced one, because a nought here is not
 * the same claim as a nought beside `completed`. Every committed recording
 * produces nought, and that is a property of a recording rather than of the
 * product: a frost supersession fires when the forecast moves between two
 * passes, and a recording is one fixed series of rows that never does.
 *
 * @param superseded - Every superseded resolution in the run.
 * @param total - Every task the season released, for the share.
 * @returns The one counted line, or nothing.
 */
function supersededLines(superseded: readonly Resolution[], total: number): readonly string[] {
  if (superseded.length === 0) return [];
  return [
    row(
      'superseded',
      withShare(superseded.length, total),
      'a fresher card replaced it; actor=engine',
    ),
  ];
}

/**
 * The blocks this slice cannot fill, named rather than printed as zeros.
 *
 * Each one is a real part of section 12.4's output and each is waiting on work
 * that is not in this slice. Saying which is the difference between a report
 * that is incomplete and a report that is wrong.
 */
function whatIsNotMeasuredYet(): readonly string[] {
  return [
    '',
    'not measured by this run:',
    '  notifications        the sweep, the budget and the digest are not built, so a count here would be invented.',
    '  engine cancellations revalidation is what cancels a released task that stopped being needed, and it needs the',
    '                       scheduler. The other half of that block is counted: a frost card a fresher one replaced is',
    '                       the superseded row above, because `runDay` makes that judgement and this walk hears it.',
    "  the garden itself    every one of the gardener's answers reaches it. A question answered about a plant moves",
    '                       that plant on, a job asking them to get something marks the supply off, a finished job',
    '                       the plant was waiting on moves it or counts a day of its hardening-off run, a sowing',
    '                       answered Done puts that planting in the ground, a succession sowing answered Done sows',
    '                       the next batch beside it, and a watering answered Done is the day both watering rules',
    '                       count their cadence from. Time alone moves a plant as the days pass. So a family',
    '                       on the silent list below is a family this garden never asks for rather than one an',
    '                       unread answer held shut.',
  ];
}

/** The whole report, as lines. */
export function reportLines(
  result: SeasonResult,
  meta: { readonly behaviour: string; readonly seed: string; readonly provenance: string },
): readonly string[] {
  const { resolutions } = result;
  const total = resolutions.length;
  const completed = of(resolutions, 'completed');
  const expired = of(resolutions, 'expired');
  const superseded = of(resolutions, 'superseded');
  const open = of(resolutions, null);

  return [
    `${String(result.days.length)} days simulated, behaviour ${meta.behaviour}, seed ${meta.seed}`,
    '',
    `weather: ${meta.provenance}`,
    '',
    row('tasks released', String(total)),
    ...ranked(tally(resolutions, (entry) => entry.family)).map((line) => `  by family: ${line}`),
    '',
    row('completed', withShare(completed.length, total), 'actor=user'),
    row('expired', withShare(expired.length, total)),
    ...expiryLines(expired),
    ...supersededLines(superseded, total),
    row('still open at the end', String(open.length), 'window open, or a question still standing'),
    '',
    row('candidates judged', String(result.candidates)),
    row('refused by the validator', String(result.rejections.length)),
    ...ranked(tally(result.rejections, (entry) => entry.family)).map(
      (line) => `  by family: ${line}`,
    ),
    row('held by a rule', String(result.held.length)),
    ...ranked(tally(result.held, (entry) => entry.family)).map((line) => `  by family: ${line}`),
    '',
    ...extremeWeeks(resolutions),
    ...greenhouseLines(resolutions),
    ...whatIsNotMeasuredYet(),
  ];
}

/** The families a run never produced, which is often the more useful list. */
export function silentFamilies(
  result: SeasonResult,
  every: readonly TaskFamily[],
): readonly TaskFamily[] {
  const spoken = new Set(result.resolutions.map((entry) => entry.family));
  return every.filter((family) => !spoken.has(family));
}
