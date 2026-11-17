import type { CalendarDay } from '@trellis/domain';

import { BREACHES, type Breach } from './breaches';
import type { RowAnswer } from './readings';
import { FORECAST_MODES, type ForecastMode, search, type Step } from './search';

const FAILURE = 1;

const FORECASTS_FLAG = '--forecasts=';

const EXPECT_FLAG = '--expect=';

const ROW_WORDS: Readonly<Record<RowAnswer, string>> = {
  absent: 'no row',
  silent: 'a row no model answered',
  clear: 'no frost',
  frost: 'frost likely',
};

const BREACH_WORDS: Readonly<Record<Breach, string>> = {
  'answered-card-taken-back': 'a frost card the gardener answered is withdrawn or replaced',
  'answered-card-asked-again':
    'a frost card the gardener answered is still on their list, and a second card asks about the same night',
  'frost-card-taken-back-unjustly':
    'a frost card is withdrawn or replaced while the newest forecast does not say its night is clear, and no other frost card for the plant is left on the list',
  'frost-card-dropped':
    'a frost card the gardener was shown is gone from the plan, not withdrawn, while the last forecast to answer for its night did not say clear',
};

function readingWords(reading: ReadonlyMap<CalendarDay, RowAnswer>): string {
  return [...reading].map(([night, answer]) => `${night} ${ROW_WORDS[answer]}`).join(', ');
}

function stepWords(step: Step): string {
  switch (step.kind) {
    case 'refresh':
      return `${step.on}: the forecast refreshes and says ${readingWords(step.reading)}`;
    case 'answer':
      return `${step.on}: the gardener answers ${step.answer} to the frost card for the night of ${step.night}`;
    case 'next-day':
      return `${step.on}: the day ends and the phone opens on the next day`;
  }
}

function report(breach: Breach, path: readonly Step[] | undefined): string {
  if (path === undefined) return `holds: ${breach}`;
  const steps = path.map((step, at) => `  ${String(at + 1)}. ${stepWords(step)}`);
  return [`BREAKS: ${breach}: ${BREACH_WORDS[breach]}`, ...steps].join('\n');
}

function flagValue(argv: readonly string[], flag: string): string | undefined {
  return argv.find((argument) => argument.startsWith(flag))?.slice(flag.length);
}

function modeFrom(argv: readonly string[]): ForecastMode {
  const named = flagValue(argv, FORECASTS_FLAG) ?? FORECAST_MODES[0];
  const mode = FORECAST_MODES.find((known) => known === named);
  if (mode === undefined) throw new Error(`${FORECASTS_FLAG} takes ${FORECAST_MODES.join(' or ')}`);
  return mode;
}

function expectedFrom(argv: readonly string[]): ReadonlySet<Breach> {
  const named = (flagValue(argv, EXPECT_FLAG) ?? '').split(',').filter((name) => name !== '');
  const unknown = named.filter((name) => !BREACHES.some((breach) => breach === name));
  if (unknown.length > 0) {
    throw new Error(`${EXPECT_FLAG} names no breach called ${unknown.join(', ')}`);
  }
  return new Set(BREACHES.filter((breach) => named.includes(breach)));
}

const argv = process.argv.slice(2);
const mode = modeFrom(argv);
const expected = expectedFrom(argv);
const result = search(mode);
console.log(
  `Forecasts: ${mode}. ${String(result.states)} states, ${String(result.rebuilds)} rebuilds of the season`,
);
for (const breach of BREACHES) console.log(report(breach, result.paths.get(breach)));
const broken = BREACHES.filter((breach) => result.paths.has(breach));
console.log(`Breaks: ${broken.length === 0 ? 'none' : broken.join(', ')}`);
const surprises = BREACHES.filter((breach) => result.paths.has(breach) !== expected.has(breach));
if (surprises.length > 0) {
  console.log(`Not as expected: ${surprises.join(', ')}`);
  process.exitCode = FAILURE;
}
