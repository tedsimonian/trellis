import { describe, expect, it } from 'vitest';

import { drawnTextWidth } from './text-advance';

/**
 * The width model, against the face it is a model of.
 *
 * Every figure below was measured in headless Chrome on 21 August 2026, drawing
 * the Roboto file the visual harness pins in `tools/visual-harness/assets/fonts`
 * at the step named, with `document.fonts.load` awaited and
 * `document.fonts.check` asserted before a single width was read. That last
 * part is not a formality: a probe that only waits on `document.fonts.ready`
 * measures whatever the machine has installed, and on this machine that is
 * DejaVu Sans, which is about a tenth wider. Two rounds of these figures were
 * thrown away for exactly that reason.
 *
 * The model may not come out under what Chrome drew, because the whole point of
 * it is to answer whether a line fits before the line exists. It may come out a
 * little over, and `DRAWN_TEXT_ALLOWANCE_DP` is why: the advances are the face's
 * default instance and a heavier weight of a variable face advances further.
 */

/** What Chrome laid out, in dp, for the lines the garden index can write. */
const DRAWN_AT_BODY_MEDIUM: Readonly<Record<string, number>> = {
  '4 containers · lettuce, radish, cherry tomato': 287.0,
  '4 containers · lettuce, radish and 1 more': 266.3125,
  '4 containers · lettuce and 2 more': 218.5781,
  '4 containers · 3 plantings': 167.6563,
  '4 containers': 82.625,
  '2 trays · basil, cherry tomato': 187.5156,
  '2 trays · winter squash, beetroot': 212.5313,
  '4 pots · cherry tomato, basil': 184.5625,
  'Open ground · 9 plantings': 170.6563,
  '6 pots · sweet pepper': 142.9531,
  '3 grow bags · cherry tomato': 186.2969,
  '14 containers · 3 asking': 158.4219,
};

/** The same, for the two steps the thing on the right of an index row is drawn at. */
const DRAWN_AT_LABEL: Readonly<Record<string, number>> = {
  Late: 33.6875,
  Frost: 44.5,
  'By Mon': 53.5469,
  'By Sat': 48.0469,
};

const DRAWN_AT_COUNTED: Readonly<Record<string, number>> = {
  'Nothing dated': 85.6094,
  'Next 28 May': 75.9844,
  'Next 4 May': 68.2813,
};

/**
 * How far over the drawn width the model is allowed to come, in dp.
 *
 * Two, which is the widest gap any specimen here shows once the one dp of
 * allowance is counted. Over the whole sweep of 69,091 candidate index lines
 * the gap reached 2.94, so this is the band for these twelve rather than for
 * every line the product can write.
 */
const OVERSHOOT_MAX_DP = 2;

describe('the width of a line at the body step', () => {
  it.each(Object.entries(DRAWN_AT_BODY_MEDIUM))(
    'stands over what Chrome drew: %s',
    (line, drawn) => {
      const modelled = drawnTextWidth(line, 'bodyMedium');
      expect(modelled).toBeGreaterThanOrEqual(drawn);
      expect(modelled).toBeLessThanOrEqual(drawn + OVERSHOOT_MAX_DP);
    },
  );

  it('tells one long word from one narrow one, which a character count cannot', () => {
    expect(drawnTextWidth('mmmmm', 'bodyMedium')).toBeGreaterThan(
      drawnTextWidth('iiiii', 'bodyMedium') * 2,
    );
  });
});

describe('the heavier steps', () => {
  it.each(Object.entries(DRAWN_AT_LABEL))(
    'holds the same band on the status word %s',
    (word, drawn) => {
      const modelled = drawnTextWidth(word, 'label');
      expect(modelled).toBeGreaterThanOrEqual(drawn);
      expect(modelled).toBeLessThanOrEqual(drawn + OVERSHOOT_MAX_DP);
    },
  );

  it.each(Object.entries(DRAWN_AT_COUNTED))(
    'holds it on what a quiet row says: %s',
    (line, drawn) => {
      const modelled = drawnTextWidth(line, 'counted');
      expect(modelled).toBeGreaterThanOrEqual(drawn);
      expect(modelled).toBeLessThanOrEqual(drawn + OVERSHOOT_MAX_DP);
    },
  );

  it('measures a step that shouts in the case it is drawn in', () => {
    // `label` carries `transform: uppercase`, so the two are one line.
    expect(drawnTextWidth('By Sat', 'label')).toBe(drawnTextWidth('BY SAT', 'label'));
  });

  // The step's own tracking needs no test of its own: `label` tracks its letters
  // 0.8 apart, so a model that dropped it would come out 4.8dp under `BY MON`
  // and fail the band above.
});

describe('a character the face table does not carry', () => {
  it('is counted as the widest one there is, so an answer is never optimistic', () => {
    // A curated catalogue could gain a crop with an accent in its name.
    expect(drawnTextWidth('é', 'bodyMedium')).toBe(drawnTextWidth('W', 'bodyMedium'));
  });
});
