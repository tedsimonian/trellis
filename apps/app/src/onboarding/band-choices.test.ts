import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { bandChoicesFor } from './band-choices';
import { depthBands, lengthBands } from './bands';
import { questionsFor, type Question } from './questions';

/**
 * The answers one question of step 3 offers, in the gardener's own units.
 *
 * Two surfaces ask these questions, so what is held here is that the list is
 * the band table's own rather than a second wording of it, and that the table
 * changes with the gardener's setting.
 */

const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** One of step 3's questions about a raised bed. */
function question(id: string): Question {
  const asked = questionsFor('outdoor', 'raised_bed').find((one) => one.id === id);
  if (asked === undefined) throw new Error(`step 3 asks no question called ${id}`);
  return asked;
}

describe('bandChoicesFor', () => {
  it('offers one answer per band of the table the question names, in its own order', () => {
    const offered = bandChoicesFor(question('depthBandId'), METRIC);

    expect(offered.map((option) => option.value)).toStrictEqual(
      depthBands('metric').map((band) => band.id),
    );
  });

  it('reads the length table for a side and the depth table for the depth', () => {
    expect(
      bandChoicesFor(question('lengthBandId'), METRIC).map((option) => option.value),
    ).toStrictEqual(lengthBands('metric').map((band) => band.id));
  });

  it('changes the table with the gardener own setting, and not only the words', () => {
    const metric = bandChoicesFor(question('depthBandId'), METRIC);
    const imperial = bandChoicesFor(question('depthBandId'), IMPERIAL);

    expect(imperial.map((option) => option.value)).not.toStrictEqual(
      metric.map((option) => option.value),
    );
  });

  it('names the open end of a band by the dimension it is open in', () => {
    const deepest = bandChoicesFor(question('depthBandId'), METRIC).at(-1);
    const longest = bandChoicesFor(question('lengthBandId'), METRIC).at(-1);

    expect(deepest?.label).not.toBe(longest?.label);
  });

  it('leaves a question answered from a fixed list exactly as it found it', () => {
    const kind = question('containerKind');
    const options = kind.answered.kind === 'choice' ? kind.answered.options : [];

    expect(bandChoicesFor(kind, METRIC)).toStrictEqual(options);
  });
});
