/**
 * What a run leaves behind for a person: one contact sheet a drifted pair, and
 * one page listing every pair worst first.
 *
 * The page is the thing the captain opens, so it is written to be read rather
 * than to be complete: the worst pair is at the top, every number has the
 * sentence that says what it means beside it, and what was not judged is stated
 * on the page rather than left to the reader to work out from what is absent.
 */

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { contactSheet } from './contact-sheet.js';
import type { AppliedExclusion, Comparison, CoverageCounts, PairOutcome } from './compare.js';
import { coverageOf } from './compare.js';
import type { ReferenceKind } from './coverage.js';
import { captureFileName, type Theme } from './device.js';
import { FROZEN_ON, KNOWN_WRONG } from './known-wrong.js';
import { judgedShare, type PairMeasurement } from './measure.js';
import { readRaster, writeRaster } from './raster.js';
import { regionOf, authorityOf } from './register.js';
import { CELL_FLOOR, COLOUR_FLOOR, STRUCTURE_FLOOR } from './thresholds.js';
import { CHANGES_QUOTED, type WordsOutcome } from './words.js';

/**
 * What the page is called, in the tab and at the top of it, per reference.
 *
 * Two titles rather than one, because the two references answer two different
 * questions: the cards are the design system's own drawing of a screen, so a
 * run against them says whether the app matches what was designed, and the
 * frozen photograph says only whether anything moved since it was taken. A page
 * that named neither is a page a reader can take for the other one.
 */
const PAGE_TITLE: Readonly<Record<ReferenceKind, string>> = {
  cards: 'Every screen against the card we drew it on',
  baseline: 'Every screen against the picture we froze of it',
};

/** How a score is written, to three places, which is what the floors are stated to. */
const SCORE_PLACES = 3;

/**
 * The contact sheet's file name for one pair.
 *
 * The same shape the two capture commands write, with `compare` where the side
 * would be, so the three pictures of one surface sort together in a directory.
 *
 * @param surface - The app surface's name.
 * @param theme - The palette.
 * @param width - The width the pair was captured at.
 * @returns The file name, without a directory.
 */
function sheetFileName(surface: string, theme: Theme, width: number): string {
  return captureFileName(surface, theme, 'app', width).replace(/\.app\.png$/u, '.compare.png');
}

/**
 * Writes the contact sheet for one pair.
 *
 * @param directory - Where the pictures are and the sheet goes.
 * @param pair - The pair, measured.
 * @returns The file that was written.
 */
async function writeSheet(directory: string, pair: PairOutcome): Promise<string> {
  const measurement = pair.measurement;
  const sources = pair.sources;
  if (measurement === null || sources === null) {
    throw new Error(`${pair.surface} was never measured.`);
  }
  const sheet = contactSheet({
    surface: pair.surface,
    theme: pair.theme,
    width: pair.width,
    reference: await readRaster(sources.reference),
    app: await readRaster(sources.app),
    cells: measurement.cells,
    excluded: pair.exclusions.map((applied) =>
      regionOf(applied.entry, measurement.width, measurement.height),
    ),
    summary: summaryOf(pair),
  });
  const file = sheetFileName(pair.surface, pair.theme, pair.width);
  await writeRaster(join(directory, file), sheet);
  return file;
}

/**
 * The one line under a contact sheet's title.
 *
 * @param pair - The pair, measured.
 * @returns The line.
 */
function summaryOf(pair: PairOutcome): string {
  const measurement = pair.measurement;
  if (measurement === null) return 'not measured';
  const words = pair.words === null ? 'words not read' : wordsSaid(pair.words);
  if (measurement.judged === 0) return `the register excused the whole picture - ${words}`;
  return `shape ${score(measurement.structure)} colour ${score(measurement.colour)} ${words} - ${measurement.where}`;
}

/**
 * What the words came to, as a summary line writes it.
 *
 * @param words - What the two readings came to.
 * @returns The phrase.
 */
function wordsSaid(words: WordsOutcome): string {
  if (words.same) return 'words same';
  return `words ${words.changed.length} ${words.changed.length === 1 ? 'line' : 'lines'} changed`;
}

/**
 * A score as a report writes one.
 *
 * @param value - The score, or null where it could not be measured.
 * @returns The text.
 */
function score(value: number | null): string {
  return value === null ? 'n/a' : value.toFixed(SCORE_PLACES);
}

/**
 * A share as a report writes one.
 *
 * @param value - The share, between 0 and 1.
 * @returns The text.
 */
function share(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** How much of the report's own markup a value is allowed to be. None of it. */
const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

/**
 * Makes a value safe to put in the page.
 *
 * @param value - The text.
 * @returns The same text, as markup that says it.
 */
function escaped(value: string): string {
  return value.replace(/[&<>"]/gu, (character) => ESCAPES[character] ?? character);
}

/**
 * Where each outcome sorts, worst first.
 *
 * By the outcome before the score, because a pair that drifted on its words
 * alone scores a perfect shape and would otherwise sort below every pair that
 * matched. A pair with no measurement sorts above everything, because a missing
 * picture is a broken run rather than a bad score.
 */
const OUTCOME_ORDER: Readonly<Record<PairOutcome['outcome'], number>> = {
  missing: 0,
  separate: 0,
  blank: 0,
  drifted: 1,
  matches: 2,
  excluded: 3,
};

/**
 * Sorts pairs so that the worst is first.
 *
 * @param pairs - The pairs.
 * @returns The same pairs, worst first.
 */
export function worstFirst(pairs: readonly PairOutcome[]): readonly PairOutcome[] {
  const rank = (pair: PairOutcome): number => OUTCOME_ORDER[pair.outcome];
  const score = (pair: PairOutcome): number => pair.measurement?.structure ?? -1;
  return [...pairs].sort(
    (first, second) => rank(first) - rank(second) || score(first) - score(second),
  );
}

/**
 * One row of the table of pairs.
 *
 * @param pair - The pair.
 * @returns The markup.
 */
function rowFor(pair: PairOutcome): string {
  const measurement = pair.measurement?.judged === 0 ? null : pair.measurement;
  const cells = [
    `<td class="name">${escaped(pair.surface)}</td>`,
    `<td>${escaped(pair.theme)}</td>`,
    `<td class="figure">${pair.width}</td>`,
    figureCells(measurement),
    wordsCell(pair.words),
    `<td><span class="verdict ${pair.outcome}">${pair.outcome}</span></td>`,
    `<td class="where">${escaped(whereFor(pair, measurement))}${changedLines(pair.words)}</td>`,
  ];
  return `<tr>${cells.join('')}</tr>`;
}

/**
 * A row's words cell.
 *
 * @param words - What the two readings came to, or null where one was missing.
 * @returns The markup.
 */
function wordsCell(words: WordsOutcome | null): string {
  if (words === null) return '<td class="figure">-</td>';
  if (words.same) return '<td class="figure">same</td>';
  return `<td class="figure">${words.changed.length}</td>`;
}

/**
 * The lines a row's two readings disagree about, quoted under the sentence.
 *
 * Quoted rather than counted, because a copy change is the finding and the
 * person reading this page wants to see which sentence it was without opening
 * two files. A screen rebuilt is every line of it and does not need quoting to
 * be understood, so the list stops and says how many are left.
 *
 * @param words - What the two readings came to, or null where one was missing.
 * @returns The markup, or an empty string where they agree.
 */
function changedLines(words: WordsOutcome | null): string {
  if (words === null || words.same) return '';
  const quoted = words.changed
    .slice(0, CHANGES_QUOTED)
    .map(
      (change) =>
        `<li class="${change.kind}">${change.kind === 'gone' ? '-' : '+'} ${escaped(change.line)}</li>`,
    );
  const rest = words.changed.length - quoted.length;
  const more = rest > 0 ? `<li class="muted">and ${rest} more</li>` : '';
  return `<ul class="words">${quoted.join('')}${more}</ul>`;
}

/**
 * A row's four figures, which are the four a pair without a measurement has
 * nothing to put in.
 *
 * The last of them is how much of the picture the register left to be judged,
 * because a score over part of a screen is a weaker claim than the same score
 * over the whole of one and the table is where a reader compares them.
 *
 * @param measurement - The scores, or null where none were taken.
 * @returns The markup for all four cells.
 */
function figureCells(measurement: PairMeasurement | null): string {
  const figures =
    measurement === null
      ? [score(null), score(null), '-', '-']
      : [
          score(measurement.structure),
          score(measurement.colour),
          share(measurement.driftedShare),
          share(judgedShare(measurement)),
        ];
  return figures.map((figure) => `<td class="figure">${figure}</td>`).join('');
}

/**
 * What a row says about where the difference is.
 *
 * @param pair - The pair.
 * @param measurement - Its scores, where they were taken.
 * @returns The sentence.
 */
function whereFor(pair: PairOutcome, measurement: PairMeasurement | null): string {
  if (measurement !== null) return measurement.where;
  if (pair.measurement !== null)
    return 'nothing was judged: the register excused the whole picture';
  return whyThereIsNoScore(pair);
}

/**
 * Why a pair carries no score at all, in the sentence that says what to do.
 *
 * Three ways a pair is not looked at whole, and each is fixed differently: an
 * absent picture is captured, a blank one was captured at a state that drew
 * nothing and has to be captured again, and a reading that was not read off the
 * picture beside it is a capture whose two halves came from two moments.
 *
 * `whyItWasNotJudged` in `print.ts` is the same three sentences written for a
 * terminal. Two renderings rather than one string, because the page has room to
 * say what to do about it and a line of a table has not.
 *
 * @param pair - The pair.
 * @returns The sentence.
 */
function whyThereIsNoScore(pair: PairOutcome): string {
  if (pair.separate.length > 0) {
    return `${pair.separate.join(', ')}: not read off the picture beside it, so the two halves of that capture were frozen apart`;
  }
  if (pair.blank.length > 0) return `${pair.blank.join(', ')}: one colour and nothing else`;
  return pair.absent.join(', ');
}

/**
 * The panel holding one drifted pair's contact sheet.
 *
 * @param pair - The pair.
 * @returns The markup.
 */
function sheetFor(pair: PairOutcome): string {
  const file = sheetFileName(pair.surface, pair.theme, pair.width);
  const heading = `${pair.surface} ${pair.theme}`;
  return [
    '<figure class="sheet">',
    `<figcaption><b>${escaped(heading)}</b> <span class="muted">${escaped(summaryOf(pair))}</span></figcaption>`,
    `<a href="${escaped(file)}"><img loading="lazy" alt="${escaped(heading)}" src="${escaped(file)}"></a>`,
    '</figure>',
  ].join('\n');
}

/**
 * One line of the account of what the register excused.
 *
 * @param applied - The entry, as it applied.
 * @param pair - The pair it applied to.
 * @returns The markup.
 */
function exclusionFor(applied: AppliedExclusion, pair: PairOutcome): string {
  const where = applied.entry.region === undefined ? 'the whole picture' : 'part of the picture';
  const stale = applied.stale ? ' <span class="verdict drifted">stale</span>' : '';
  return [
    '<li>',
    `<b>${escaped(pair.surface)} ${escaped(pair.theme)} at ${pair.width}</b>: ${escaped(applied.entry.says)}`,
    `<span class="muted">${where}, ${share(applied.share)} of it, on ${escaped(authorityOf(applied.entry.authority))}</span>${stale}`,
    '</li>',
  ].join(' ');
}

/**
 * The register of what was already wrong when the pictures were frozen.
 *
 * On the front page rather than in a document nobody opens, because the person
 * who needs it is the person looking at a red run.
 *
 * @returns The markup.
 */
function knownWrongFor(): string {
  const items = KNOWN_WRONG.map((entry) => {
    const waiting =
      entry.waitingOn === null
        ? ''
        : ` <span class="muted">Waiting on ${escaped(entry.waitingOn)}.</span>`;
    return [
      '<li>',
      `<b>${escaped(entry.surfaces.join(', '))}</b>`,
      escaped(entry.what),
      `<span class="muted">Evidence: ${escaped(entry.evidence)}</span>${waiting}`,
      '</li>',
    ].join(' ');
  });
  return `<ul class="reasons">${items.join('\n')}</ul>`;
}

/**
 * The block of counts at the top of the page.
 *
 * @param counts - What the run covered.
 * @param comparison - The run.
 * @returns The markup.
 */
function countsFor(counts: CoverageCounts, comparison: Comparison): string {
  const widths = comparison.widths.join(', ');
  const tiles: [string, string][] = [
    [String(counts.compared), 'pairs judged'],
    [String(counts.matched), 'of those match'],
    [String(counts.excluded), 'pairs the register excused whole'],
    [String(counts.missing), 'pairs with a picture missing'],
    [String(counts.separate), 'pairs whose reading was not read off the picture beside it'],
    [String(counts.blank), 'pairs with a picture that drew nothing'],
    [widths, counts.widths === 1 ? 'the only width judged' : 'the widths judged'],
  ];
  return tiles
    .map(
      ([figure, said]) =>
        `<div class="tile"><b>${escaped(figure)}</b><span>${escaped(said)}</span></div>`,
    )
    .join('\n');
}

/** The page's own styling, inline so that the file opens on its own. */
const STYLE = `
:root { color-scheme: light dark; --bg:#fbfaf8; --fg:#1b1a18; --muted:#6a6862; --line:#e2ded6; --card:#ffffff; --bad:#a2311c; --good:#2c5519; --quiet:#5b6b76; }
@media (prefers-color-scheme: dark) { :root { --bg:#151413; --fg:#eceae5; --muted:#9a978f; --line:#2e2c29; --card:#1d1c1a; --bad:#e0704f; --good:#8fbf74; --quiet:#8fa3b1; } }
* { box-sizing: border-box; }
body { margin:0; padding:32px 24px 64px; background:var(--bg); color:var(--fg); font:15px/1.5 system-ui, sans-serif; }
main { max-width: 1180px; margin: 0 auto; }
h1 { font-size: 28px; margin: 0 0 4px; }
h2 { font-size: 19px; margin: 40px 0 12px; }
p.lede { color: var(--muted); margin: 0 0 24px; max-width: 70ch; }
.tiles { display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:12px; margin-bottom:8px; }
.tile { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:12px 14px; min-width:0; }
.tile b { display:block; font-size:22px; }
.tile span { color:var(--muted); font-size:13px; }
.scroll { overflow-x:auto; }
table { border-collapse: collapse; width:100%; font-size:14px; }
th, td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); vertical-align: top; }
th { color:var(--muted); font-weight:600; white-space:nowrap; }
td.figure { font-variant-numeric: tabular-nums; text-align:right; white-space:nowrap; }
td.name { font-weight:600; }
td.where { color:var(--muted); }
.verdict { border-radius:999px; padding:2px 8px; font-size:12px; white-space:nowrap; border:1px solid currentColor; }
.verdict.matches { color:var(--good); }
.verdict.drifted, .verdict.missing, .verdict.separate, .verdict.blank { color:var(--bad); }
.verdict.excluded { color:var(--quiet); }
.sheet { margin:0 0 28px; }
.sheet figcaption { margin-bottom:6px; }
.sheet img { width:100%; height:auto; border:1px solid var(--line); border-radius:8px; display:block; }
.muted { color:var(--muted); }
.what { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:4px 18px 14px; margin:0 0 24px; max-width:90ch; }
.what h2 { margin-top:16px; }
.what p { max-width:80ch; }
.what p + p { color:var(--muted); }
ul.reasons { padding-left:18px; max-width:100ch; }
ul.reasons li { margin-bottom:6px; }
details summary { cursor:pointer; color:var(--muted); }
ul.words { list-style:none; margin:6px 0 0; padding:0; font-family: ui-monospace, monospace; font-size:12px; }
ul.words li { white-space:pre-wrap; }
ul.words li.gone { color:var(--bad); }
ul.words li.new { color:var(--good); }
`.trim();

/**
 * What the page says about whether anything failed because of it.
 *
 * A reader who finds a green check beside this page has to be told, on the page
 * itself, that the check is not a claim these surfaces matched. That is the one
 * way a report of every difference can still mislead.
 *
 * @param gating - Whether drift failed the run that wrote this.
 * @returns One sentence.
 */
function gatingNote(gating: boolean): string {
  if (gating) {
    return 'This run gated: a pair below either threshold failed the command that wrote this page.';
  }
  return 'This run reported and did not gate, so a drifted pair below did not fail the command that wrote this page. A green check beside this report is not a claim that these surfaces match their drawings; it says the comparison ran and wrote what it found. Passing --gate turns drift back into a failure.';
}

/**
 * What a green run means, which is a different sentence per reference.
 *
 * The block a reader opens the page on, because a comparison whose meaning has
 * to be worked out from which flag somebody passed is a comparison that gets
 * misread.
 *
 * @param reference - Which half the app was judged against.
 * @returns The markup.
 */
function whatAGreenRunMeans(reference: ReferenceKind): string {
  if (reference === 'cards') {
    return `<div class="what">
<h2>What a green run means</h2>
<p><b>It means the app is drawn the way the design system draws it.</b></p>
<p>Every pair below is one app surface against the design system's own specimen of that screen, photographed out of the cards vendored at <code>tools/visual-harness/cards</code>.
The cards are the source of truth for anything a gardener sees, so a red run says the app and the design disagree and the contact sheet says where.</p>
<p>What it does not cover is the app surfaces no card draws a specimen of. Those are named further down, each with the reason, rather than counted as pairs that matched.</p>
</div>`;
  }
  return `<div class="what">
<h2>What a green run means</h2>
<p><b>It means the app has not changed since we last looked. It does not mean the app matches the design.</b></p>
<p>Every app surface is judged against a frozen picture of that same surface, taken on ${FROZEN_ON} and checked in at <code>tools/visual-harness/baseline</code>.
So this is a regression detector. A red run says a picture moved, and the contact sheet says where.</p>
<p>The design check is <code>pnpm shots compare</code> without <code>--reference baseline</code>, which judges the app against the design system's own cards.</p>
</div>`;
}

/**
 * The app surfaces this run had no reference for, each with its reason.
 *
 * A hole in the coverage is a finding rather than an absence, so it is on the
 * page: a report naming the pairs it judged and nothing else reads as though
 * the whole catalogue was checked.
 *
 * @param comparison - The run.
 * @returns The markup, or an empty string where every surface had a reference.
 */
function unreferencedSection(comparison: Comparison): string {
  if (comparison.unreferenced.length === 0) return '';
  const entries = comparison.unreferenced
    .map(
      (each) =>
        `<li><b>${escaped(each.surface)}</b> <span class="muted">${escaped(each.why)}</span></li>`,
    )
    .join('\n');
  return `<h2>The surfaces with no reference</h2>
<p class="lede">Nothing on this page says anything about these ${String(comparison.unreferenced.length)} app surfaces, because the design system draws no specimen of a screen to judge them against.
They are named rather than dropped, so the coverage above is read as the share of the catalogue it really is.</p>
<ul class="reasons">${entries}</ul>`;
}

/**
 * The whole page.
 *
 * @param comparison - The run.
 * @param drifted - The pairs a contact sheet was written for.
 * @param gating - Whether drift failed the run that wrote this.
 * @returns The markup.
 */
function indexPage(
  comparison: Comparison,
  drifted: readonly PairOutcome[],
  gating: boolean,
): string {
  const counts = coverageOf(comparison);
  const exclusions = comparison.pairs.flatMap((pair) =>
    pair.exclusions.map((applied) => exclusionFor(applied, pair)),
  );
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${PAGE_TITLE[comparison.reference]}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>${PAGE_TITLE[comparison.reference]}</h1>
${whatAGreenRunMeans(comparison.reference)}
<p class="lede">A pair matches when its shape scores ${STRUCTURE_FLOOR.toFixed(2)} or better, when its colours score ${COLOUR_FLOOR.toFixed(2)} or better over the parts both sides draw the same, and when both sides say exactly the same words.
The share is how much of the picture fell through ${CELL_FLOOR.toFixed(2)} cell by cell, which is what the third panel of a contact sheet paints.</p>
<p class="lede">The words are read off the page at the moment the picture is taken and frozen beside it, because the picture cannot see a sentence swapped for another sentence of about the same length: three merged copy changes scored 0.975, 0.995 and 0.996 and all three were reported as matching.
The words column counts the lines the two sides disagree about, and the lines themselves are quoted in the row.</p>
<p class="lede">${gatingNote(gating)}</p>

<div class="tiles">${countsFor(counts, comparison)}</div>

<h2>Every pair, worst first</h2>
<div class="scroll">
<table>
<thead><tr><th>Surface</th><th>Palette</th><th>Width</th><th>Shape</th><th>Colour</th><th>Drifted</th><th>Judged</th><th>Words</th><th>Verdict</th><th>Where the difference is</th></tr></thead>
<tbody>
${worstFirst(comparison.pairs).map(rowFor).join('\n')}
</tbody>
</table>
</div>

${faultsSection(comparison)}

<h2>What the register excused</h2>
${exclusions.length === 0 ? '<p class="muted">Nothing. Every pair was judged whole.</p>' : `<ul class="reasons">${exclusions.join('\n')}</ul>`}

${unreferencedSection(comparison)}

<h2>What was already wrong when these pictures were frozen</h2>
<p class="lede">A re-baseline makes every rendering correct by definition, and several of these were not.
A change to any surface named below will show as a difference, and that difference is expected rather than a regression.
Read the entry, satisfy yourself the change is the one it describes, and re-baseline that surface deliberately.</p>
${knownWrongFor()}

<h2>The contact sheets</h2>
<p class="lede">One a pair whose picture drifted: the frozen picture, the one just taken, and the fresh one drained of colour with the disagreement painted back onto it. A hatched wash is a region the register took out of the judgement. A pair that drifted on its words alone has no sheet, because its two pictures agree; its changed lines are in the table above.</p>
${drifted.map(sheetFor).join('\n')}
</main>
</body>
</html>
`;
}

/**
 * The section naming what is wrong with the register, where anything is.
 *
 * @param comparison - The run.
 * @returns The markup, or an empty string when the register is sound.
 */
function faultsSection(comparison: Comparison): string {
  const stale = staleList(comparison);
  const faults = faultList(comparison);
  if (stale === '' && faults === '') return '';
  return ['<h2>The register needs attention</h2>', stale, faults].join('\n');
}

/**
 * The entries that excuse a region the two sides now agree about.
 *
 * @param comparison - The run.
 * @returns The markup, or an empty string when none are stale.
 */
function staleList(comparison: Comparison): string {
  if (comparison.stale.length === 0) return '';
  const entries = comparison.stale
    .map(
      (entry) =>
        `<li><b>${escaped(entry.surface)}</b> ${escaped(entry.says)} <span class="muted">on ${escaped(authorityOf(entry.authority))}</span></li>`,
    )
    .join('\n');
  return `<p class="lede">These entries excuse a region the two sides now agree about. A stale exemption hides the next real defect in the same place, so it is reported rather than left.</p><ul class="reasons">${entries}</ul>`;
}

/**
 * What is wrong with the register before any picture was read.
 *
 * @param comparison - The run.
 * @returns The markup, or an empty string when nothing is wrong.
 */
function faultList(comparison: Comparison): string {
  if (comparison.registerFaults.length === 0) return '';
  const entries = comparison.registerFaults.map((fault) => `<li>${escaped(fault)}</li>`).join('\n');
  return `<ul class="reasons">${entries}</ul>`;
}

/**
 * Writes the contact sheets and the page.
 *
 * @param directory - Where the pictures are and everything goes.
 * @param comparison - The run.
 * @param gating - Whether drift failed the run, which the page states.
 * @returns Every file that was written.
 */
export async function writeReport(
  directory: string,
  comparison: Comparison,
  gating: boolean,
): Promise<readonly string[]> {
  const drifted = worstFirst(comparison.pairs).filter(
    (pair) => pair.measurement !== null && pair.measurement.verdict === 'drifted',
  );
  const written: string[] = [];
  for (const pair of drifted) written.push(await writeSheet(directory, pair));
  const page = 'index.html';
  await writeFile(join(directory, page), indexPage(comparison, drifted, gating), 'utf8');
  written.push(page);
  return written;
}
