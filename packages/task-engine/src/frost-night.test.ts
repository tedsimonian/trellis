import { parseIsoDate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { frostNightPhrase } from './frost-night.js';

/** A Tuesday, which is the day every case below counts its nights from. */
const TUESDAY = '2027-04-13';

describe('the phrase the frost interrupt uses for its own night', () => {
  it('calls the night of the pass tonight', () => {
    expect(frostNightPhrase(0, parseIsoDate(TUESDAY))).toBe('tonight');
  });

  it('names the weekday from one night out rather than calling it tomorrow night', () => {
    // "tomorrow night" shipped for a day while the card still named a night,
    // and it was the multi-night window's first casualty: a card raised the day
    // before the frost was still the one on the screen that night, so the
    // phrase named the night after the frost. The card names none at all now,
    // and this is the push's vocabulary rather than a template's: only
    // "tonight" may be relative, because a push is written and sent in one
    // pass.
    expect(frostNightPhrase(1, parseIsoDate('2027-04-14'))).toBe('on Wednesday night');
  });

  it('names the weekday for every further night the lookahead can reach', () => {
    expect(frostNightPhrase(2, parseIsoDate('2027-04-15'))).toBe('on Thursday night');
    expect(frostNightPhrase(3, parseIsoDate('2027-04-16'))).toBe('on Friday night');
  });

  it('reads as written after the opening the push title puts in front of it', () => {
    // The phrase carries its own preposition, so `frostTitle` writes one part
    // and never chooses between "tonight" and "on Thursday night".
    const opening = 'Frost ';

    expect(`${opening}${frostNightPhrase(0, parseIsoDate(TUESDAY))}`).toBe('Frost tonight');
    expect(`${opening}${frostNightPhrase(2, parseIsoDate('2027-04-15'))}`).toBe(
      'Frost on Thursday night',
    );
  });

  it('falls back to tonight rather than counting backwards', () => {
    // The forecast starts on the day of the pass, so a negative count cannot
    // arise. It answers rather than throwing because a frost card is
    // safety-critical and a thrown phrase would take the whole warning with it.
    expect(frostNightPhrase(-1, parseIsoDate('2027-04-12'))).toBe('tonight');
  });
});
