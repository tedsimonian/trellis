import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { REPO_ROOT } from '@trellis/config';

import { compare, runCouldNotDoItsJob, type CompareRequest } from './compare.js';
import { captureFileName, DEVICE_HEIGHT, DEVICE_WIDTH, wordsFileName } from './device.js';
import { comparePair, measurePair } from './measure.js';
import { canvasOf, fill, readRaster, writeRaster, type Raster } from './raster.js';
import { STRUCTURE_FLOOR } from './thresholds.js';
import {
  compareWords,
  describeWords,
  visibleWordsSource,
  writeWords,
  WORDS_CHUNK,
} from './words.js';

/**
 * The axis that can see a sentence, and the measurement that says why it had to
 * be added.
 *
 * On 23 August 2026 the comparison reported `task-detail-expanded` as matching
 * over a screen whose one explanatory sentence had been completely replaced. The
 * first block below is that pair, both sides of it real captures of this app one
 * commit apart, so the number is held here rather than described in a document.
 * **It is not a floor to be tightened.** A structural measure over a picture is
 * about where the type is, not about what it says, and 0.975 is what a correct
 * structural measure answers when a line is swapped for a line of similar length
 * in the same box.
 */

/** Where the two real captures of the change that measured this live. */
const MEASURED = join(REPO_ROOT, 'tools/visual-harness/assets/copy-change');

/** What the sentence read before ce6d1bc, in the picture called `before`. */
const WAS = 'The ground is warm enough now, at 55°F against the 40°F this crop needs.';

/** What it reads after it, in the picture called `after`. */
const NOW =
  'This is the stretch of the year this crop goes in outdoors, and it wants the ground at 40°F.';

describe('the picture of a replaced sentence', () => {
  it('clears the structural floor, which is why the words are read as words', async () => {
    const before = await readRaster(join(MEASURED, 'task-detail-expanded.light.before.png'));
    const after = await readRaster(join(MEASURED, 'task-detail-expanded.light.after.png'));
    const measurement = measurePair(comparePair(before, after), []);

    expect(measurement.verdict).toBe('matches');
    expect(measurement.structure).toBeGreaterThan(STRUCTURE_FLOOR);
    expect(measurement.structure).toBeCloseTo(0.975, 2);
  });
});

describe('two readings of one surface', () => {
  it('agree when the screen says the same thing', () => {
    expect(
      compareWords('Sow radish outdoors\n6 days left', 'Sow radish outdoors\n6 days left'),
    ).toEqual({ same: true, changed: [] });
  });

  it('name the line that was replaced, and only that line', () => {
    const outcome = compareWords(
      `Sow radish outdoors\n${WAS}\nI have sown them`,
      `Sow radish outdoors\n${NOW}\nI have sown them`,
    );

    expect(outcome.same).toBe(false);
    expect(outcome.changed).toEqual([
      { kind: 'gone', line: WAS },
      { kind: 'new', line: NOW },
    ]);
  });

  /**
   * A line added at the top used to make every line under it look changed, which
   * is what a positional walk answers and what the longest common subsequence is
   * here to avoid. A difference nobody can read is a difference nobody acts on.
   */
  it('call a line added at the top one change rather than every line under it', () => {
    const outcome = compareWords(
      'Sow radish outdoors\n6 days left',
      'Frost tonight\nSow radish outdoors\n6 days left',
    );

    expect(outcome.changed).toEqual([{ kind: 'new', line: 'Frost tonight' }]);
  });

  it('call a line removed one change', () => {
    const outcome = compareWords('Frost tonight\nSow radish outdoors', 'Sow radish outdoors');

    expect(outcome.changed).toEqual([{ kind: 'gone', line: 'Frost tonight' }]);
  });

  it('quote the lines rather than only counting them', () => {
    const said = describeWords(compareWords(WAS, NOW));

    expect(said).toContain(`- ${WAS}`);
    expect(said).toContain(`+ ${NOW}`);
  });

  it('stop quoting a screen that was rebuilt, and say how many are left', () => {
    const was = Array.from({ length: 20 }, (_, index) => `old ${String(index)}`).join('\n');
    const now = Array.from({ length: 20 }, (_, index) => `new ${String(index)}`).join('\n');
    const said = describeWords(compareWords(was, now));

    expect(said).toContain('and 34 more');
  });

  it('say nothing where the two agree', () => {
    expect(describeWords(compareWords('Today', 'Today'))).toBe('');
  });
});

describe('the page-side reading', () => {
  it('asks for a slice the browser bridge can carry', () => {
    const source = visibleWordsSource(0, WORDS_CHUNK);

    expect(source).toContain(`whole.slice(0, ${String(WORDS_CHUNK)})`);
    expect(source).toContain('whole.length');
  });

  it('skips a subtree nobody can read, by the same rule the readiness gate uses', () => {
    const source = visibleWordsSource(0, WORDS_CHUNK);

    expect(source).toContain('aria-hidden');
    expect(source).toContain("style.display === 'none'");
    expect(source).toContain("style.visibility === 'hidden'");
    expect(source).toContain("child.localName === 'noscript'");
  });
});

/**
 * The whole path from two files to a verdict, because the fault this closes was
 * not in the measure: it was that nothing ever asked the question.
 */
describe('a comparison of two identical pictures', () => {
  let directory = '';
  let baseline = '';
  let request: CompareRequest;

  /** The surface both sides are written under. */
  const SURFACE = 'task-detail-expanded';

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'trellis-words-'));
    baseline = await mkdtemp(join(tmpdir(), 'trellis-words-frozen-'));
    request = {
      directory,
      baseline,
      surfaces: [SURFACE],
      themes: ['light'],
      widths: [DEVICE_WIDTH],
      register: [],
    };
    const picture = drawnPicture();
    await writeRaster(join(baseline, captureFileName(SURFACE, 'light', 'app')), picture);
    await writeRaster(join(directory, captureFileName(SURFACE, 'light', 'app')), picture);
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
    await rm(baseline, { recursive: true, force: true });
  });

  /**
   * Writes what each side of the pair says.
   *
   * @param frozen - What the frozen picture's screen said.
   * @param app - What the screen just photographed says.
   */
  async function saying(frozen: string, app: string): Promise<void> {
    const file = wordsFileName(SURFACE, 'light', 'app');
    await writeWords(join(baseline, file), frozen);
    await writeWords(join(directory, file), app);
  }

  it('matches when both sides say the same thing', async () => {
    await saying(`Sow radish outdoors\n${NOW}`, `Sow radish outdoors\n${NOW}`);
    const comparison = await compare(request);

    expect(comparison.pairs[0]?.outcome).toBe('matches');
    expect(comparison.pairs[0]?.words?.same).toBe(true);
  });

  it('drifts when one sentence was replaced, though the pictures agree everywhere', async () => {
    await saying(`Sow radish outdoors\n${WAS}`, `Sow radish outdoors\n${NOW}`);
    const comparison = await compare(request);
    const pair = comparison.pairs[0];

    expect(pair?.measurement?.structure).toBe(1);
    expect(pair?.measurement?.verdict).toBe('matches');
    expect(pair?.outcome).toBe('drifted');
    expect(pair?.words?.changed).toEqual([
      { kind: 'gone', line: WAS },
      { kind: 'new', line: NOW },
    ]);
  });

  /**
   * A reading that is not there is the instrument having skipped rather than a
   * finding about the app, so it fails the run the way a missing picture does.
   * A directory of pictures taken before this harness read the words is caught
   * here rather than judged on half the question.
   */
  it('refuses to judge a pair whose reading is missing, and names the file', async () => {
    const comparison = await compare(request);
    const pair = comparison.pairs[0];

    expect(pair?.outcome).toBe('missing');
    expect(pair?.absent).toEqual([
      join(baseline, `${SURFACE}.light.app.txt`),
      join(directory, `${SURFACE}.light.app.txt`),
    ]);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });
});

/** The ground a stand-in picture is painted, which is nothing to do with what it says. */
const GROUND = [0xf7, 0xf0, 0xe5];

/** The ink on it, so that the picture is not one flat colour and is judged. */
const INK = [0x19, 0x17, 0x15];

/**
 * A picture with something on it, so that the comparison judges it.
 *
 * @returns The picture.
 */
function drawnPicture(): Raster {
  const canvas = canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, GROUND);
  fill(canvas, { x: 20, y: 40, width: 120, height: 24 }, INK);
  return canvas;
}
