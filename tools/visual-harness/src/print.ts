/**
 * What a comparison says on the terminal.
 *
 * One line a pair, then the account of what was not judged, then the counts, then
 * one sentence saying what the run did about what it found. The counts and that
 * sentence are printed on every run whether or not anything failed: a green run
 * that never said how much it looked at reads as "everything was checked", which
 * is the failure this instrument was built to end rather than to repeat, and a
 * run that found drift and did not fail on it has to say so in as many words.
 */

import process from 'node:process';

import { coverageOf, runCouldNotDoItsJob, type Comparison, type PairOutcome } from './compare.js';
import { judgedShare, type PairMeasurement } from './measure.js';
import { authorityOf } from './register.js';
import { worstFirst } from './report.js';
import { describeWords } from './words.js';

/** How a score is written. */
const SCORE_PLACES = 3;

/**
 * A count with its noun, so a line reads as a sentence rather than as output.
 *
 * @param count - How many.
 * @param one - The noun in the singular.
 * @param many - The noun in the plural.
 * @returns The count and its noun.
 */
function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * A score as a line writes one.
 *
 * @param value - The score, or null where it could not be measured.
 * @returns The text.
 */
function score(value: number | null): string {
  return (value === null ? 'n/a' : value.toFixed(SCORE_PLACES)).padStart(5);
}

/**
 * One pair's line.
 *
 * @param pair - The pair.
 * @param nameWidth - How wide the name column is.
 * @returns The line, without its newline.
 */
function lineFor(pair: PairOutcome, nameWidth: number): string {
  const name = `${pair.surface}.${pair.theme}`.padEnd(nameWidth);
  const measurement = pair.measurement;
  if (measurement === null) {
    return `${name}  ${pair.outcome}: ${whyItWasNotJudged(pair)}`;
  }
  const judged = measurement.judged > 0;
  return [
    name,
    String(pair.width).padStart(4),
    ...figuresFor(measurement, judged),
    wordsColumn(pair),
    pair.outcome.padEnd(8),
    whereFor(pair, judged),
  ].join('  ');
}

/**
 * What a line says about the words the two sides drew.
 *
 * @param pair - The pair.
 * @returns The column.
 */
function wordsColumn(pair: PairOutcome): string {
  if (pair.words === null) return 'words     -';
  if (pair.words.same) return 'words  same';
  return `words ${String(pair.words.changed.length).padStart(2)} ln`;
}

/**
 * Where a line says the difference is.
 *
 * The words come first where they changed, because a copy change is the finding
 * and the picture's own account of it is at best the box the copy sits in.
 *
 * @param pair - The pair.
 * @param judged - Whether any of the picture was judged.
 * @returns The sentence.
 */
function whereFor(pair: PairOutcome, judged: boolean): string {
  return [saidOfTheWords(pair), saidOfThePicture(pair, judged)]
    .filter((one) => one !== '')
    .join('; ');
}

/**
 * What a line says about the words, or nothing where the two agree.
 *
 * @param pair - The pair.
 * @returns The sentence, or the empty string.
 */
function saidOfTheWords(pair: PairOutcome): string {
  return pair.words === null ? '' : describeWords(pair.words);
}

/**
 * What a line says about the picture, or nothing where there is nothing to say.
 *
 * @param pair - The pair.
 * @param judged - Whether any of the picture was judged.
 * @returns The sentence, or the empty string.
 */
function saidOfThePicture(pair: PairOutcome, judged: boolean): string {
  if (!judged) return 'nothing was judged';
  return pair.measurement?.where ?? '';
}

/**
 * Why a pair with no measurement has none, in the sentence that says what to do
 * about it.
 *
 * A blank picture reads as its own sentence rather than as a missing one,
 * because the two are fixed differently: an absent picture is captured and a
 * blank one was already captured and has to be captured again at a state the
 * prototype really draws.
 *
 * @param pair - The pair.
 * @returns The sentence, without the outcome in front of it.
 */
function whyItWasNotJudged(pair: PairOutcome): string {
  if (pair.separate.length > 0) {
    return `${pair.separate.join(' and ')} was not read off the picture beside it, so the two halves of that capture were frozen apart. Take it again with pnpm shots app, or pnpm shots baseline for the frozen side`;
  }
  if (pair.blank.length > 0) {
    return `${pair.blank.join(' and ')} is one colour and nothing else, so it drew no screen`;
  }
  return `${pair.absent.join(' and ')} is not here`;
}

/**
 * A line's four figures, which a pair the register excused whole has none of.
 *
 * They are dashed rather than printed as a perfect score. A wholly excused pair
 * scores 1.000 over the nothing that was left of it, and printing that read as
 * the one clean pair in a run where every other pair had drifted.
 *
 * The last of the four is how much of the picture the register left to be
 * judged, and it is on the line rather than only in the account below it for
 * the same reason: a shape of 1.000 over a twentieth of a screen and one over
 * the whole of it are not the same claim.
 *
 * @param measurement - The scores.
 * @param judged - Whether anything was judged at all.
 * @returns The four columns.
 */
function figuresFor(measurement: PairMeasurement, judged: boolean): readonly string[] {
  if (!judged) return ['shape     -', 'colour     -', 'cells    -', 'judged    -'];
  return [
    `shape ${score(measurement.structure)}`,
    `colour ${score(measurement.colour)}`,
    `cells ${String(Math.round(measurement.driftedShare * 100)).padStart(3)}%`,
    `judged ${String(Math.round(judgedShare(measurement) * 100)).padStart(3)}%`,
  ];
}

/**
 * Prints every exclusion the register applied.
 *
 * @param comparison - The run.
 */
function printExclusions(comparison: Comparison): void {
  const lines = comparison.pairs.flatMap((pair) =>
    pair.exclusions.map((applied) => {
      const where =
        applied.entry.region === undefined ? 'the whole picture' : 'part of the picture';
      const stale = applied.stale ? ' STALE: this region now agrees' : '';
      return `  ${pair.surface}.${pair.theme} at ${pair.width}: ${applied.entry.says} [${where}, ${Math.round(applied.share * 100)}% of it, on ${authorityOf(applied.entry.authority)}]${stale}`;
    }),
  );
  if (lines.length === 0) return;
  process.stdout.write('\nWhat the register excused:\n');
  for (const line of lines) process.stdout.write(`${line}\n`);
}

/**
 * Prints what is wrong with the register itself.
 *
 * @param comparison - The run.
 */
function printFaults(comparison: Comparison): void {
  if (comparison.registerFaults.length === 0) return;
  process.stdout.write('\nThe register does not read:\n');
  for (const fault of comparison.registerFaults) process.stdout.write(`  ${fault}\n`);
}

/**
 * Prints the counts every run prints.
 *
 * @param comparison - The run.
 */
function printCoverage(comparison: Comparison): void {
  const counts = coverageOf(comparison);
  const said = [
    `${counted(counts.compared, 'pair', 'pairs')} judged, ${counts.matched} of them matching.`,
    `${counted(counts.excluded, 'pair', 'pairs')} the register excused whole.`,
    `Judged at ${counted(counts.widths, 'width', 'widths')}: ${comparison.widths.join(', ')}. Nothing here says anything about any other width.`,
  ];
  if (counts.missing > 0) {
    said.push(
      `${counted(counts.missing, 'pair', 'pairs')} could not be judged: a picture is missing.`,
    );
  }
  if (counts.separate > 0) {
    said.push(
      `${counted(counts.separate, 'pair', 'pairs')} could not be judged: a reading was not read off the picture beside it.`,
    );
  }
  if (counts.blank > 0) {
    said.push(
      `${counted(counts.blank, 'pair', 'pairs')} could not be judged: a picture is one flat colour, so it drew nothing.`,
    );
  }
  process.stdout.write(`\n${said.join('\n')}\n`);
}

/**
 * Prints the app surfaces the run had no reference for, each with its reason.
 *
 * A surface the design system draws no specimen of is a hole in the coverage
 * rather than a pair that matched, so it is named here rather than dropped: a
 * report that listed the pairs it judged and said nothing about the rest reads
 * as "everything was checked", which is the failure this instrument exists to
 * end. The reasons are the register in `coverage.ts` and are written one per
 * surface, because the seven panel-only surfaces are unreferenced for seven
 * different reasons.
 *
 * @param comparison - The run.
 */
function printUnreferenced(comparison: Comparison): void {
  if (comparison.unreferenced.length === 0) return;
  const width = Math.max(...comparison.unreferenced.map((each) => each.surface.length));
  process.stdout.write(
    `\n${counted(comparison.unreferenced.length, 'app surface has', 'app surfaces have')} no reference, so nothing here says anything about ${comparison.unreferenced.length === 1 ? 'it' : 'them'}:\n`,
  );
  for (const each of comparison.unreferenced) {
    process.stdout.write(`  ${each.surface.padEnd(width)}  ${each.why}\n`);
  }
}

/**
 * The one sentence that says what the run did about the drift it found.
 *
 * Written every time, including when nothing drifted, because a run whose
 * finding is "everything matched" and a run whose finding is "everything
 * drifted and that did not fail me" must not look alike in a log.
 *
 * @param drifted - How many pairs fell short.
 * @param gating - Whether drift fails the command on this run.
 * @returns The sentence.
 */
function verdictLine(drifted: number, gating: boolean): string {
  if (drifted === 0) return 'Nothing drifted.';
  const found = `${counted(drifted, 'pair', 'pairs')} drifted`;
  if (gating) return `${found}, and --gate was passed, so this run fails.`;
  return `${found}. This is a report rather than a gate, so that did not fail the run: pass --gate to make drift fail.`;
}

/**
 * What the run did about what it found.
 *
 * @param comparison - The run.
 * @param gating - Whether drift fails the command on this run.
 */
function printVerdict(comparison: Comparison, gating: boolean): void {
  const drifted = comparison.pairs.filter((pair) => pair.outcome === 'drifted').length;
  const said = [verdictLine(drifted, gating)];
  if (runCouldNotDoItsJob(comparison)) {
    said.push('This run could not do its job, which fails it whatever --gate says.');
  }
  process.stdout.write(`\n${said.join('\n')}\n`);
}

/**
 * Prints a whole run.
 *
 * @param comparison - The run.
 * @param written - The files the report wrote.
 * @param gating - Whether drift fails the command on this run.
 */
export function printComparison(
  comparison: Comparison,
  written: readonly string[],
  gating: boolean,
): void {
  const nameWidth = Math.max(
    ...comparison.pairs.map((pair) => `${pair.surface}.${pair.theme}`.length),
    1,
  );
  for (const pair of worstFirst(comparison.pairs)) {
    process.stdout.write(`${lineFor(pair, nameWidth)}\n`);
  }
  printExclusions(comparison);
  printFaults(comparison);
  printCoverage(comparison);
  printUnreferenced(comparison);
  if (written.length > 0) {
    process.stdout.write(
      `${counted(written.length, 'file', 'files')} written, index.html among them.\n`,
    );
  }
  printVerdict(comparison, gating);
}
