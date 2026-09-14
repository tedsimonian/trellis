import type { TaskFamily } from '@trellis/domain';

import { weekOf, type Resolution, type SeasonResult } from './simulate.js';

const TOP_ROWS = 8;

const PERCENT = 100;

const LABEL_WIDTH = 28;

function tally<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

function ranked(counts: Map<string, number>, limit = TOP_ROWS): readonly string[] {
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([name, count]) => `${name} ${String(count)}`);
}

function row(label: string, figure: string, note = ''): string {
  return `${label.padEnd(LABEL_WIDTH, ' ')}${figure}${note === '' ? '' : `   ${note}`}`;
}

function withShare(count: number, total: number): string {
  if (total === 0) return '0';
  return `${String(count).padStart(4, ' ')}   (${String(Math.round((count / total) * PERCENT))}%)`;
}

function of(resolutions: readonly Resolution[], outcome: Resolution['outcome']): Resolution[] {
  return resolutions.filter((entry) => entry.outcome === outcome);
}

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

function whatIsNotMeasuredYet(): readonly string[] {
  return [
    '',
    'not measured by this run:',
    '  notifications        the sweep, the budget and the digest are not built, so a count here would be invented.',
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

export function reportLines(
  result: SeasonResult,
  meta: { readonly behaviour: string; readonly seed: string; readonly provenance: string },
): readonly string[] {
  const { resolutions } = result;
  const total = resolutions.length;
  const completed = of(resolutions, 'completed');
  const expired = of(resolutions, 'expired');
  const superseded = of(resolutions, 'superseded');
  const withdrawn = of(resolutions, 'withdrawn');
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
    row(
      'superseded',
      withShare(superseded.length, total),
      'a fresher card replaced it; actor=engine',
    ),
    row(
      'withdrawn',
      withShare(withdrawn.length, total),
      'the weather that justified it changed; actor=engine',
    ),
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

export function silentFamilies(
  result: SeasonResult,
  every: readonly TaskFamily[],
): readonly TaskFamily[] {
  const spoken = new Set(result.resolutions.map((entry) => entry.family));
  return every.filter((family) => !spoken.has(family));
}
