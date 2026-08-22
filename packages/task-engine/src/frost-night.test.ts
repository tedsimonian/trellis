import { parseIsoDate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { frostNightPhrase } from './frost-night.js';

/** A Tuesday, which is the day every case below counts its nights from. */
const TUESDAY = '2027-04-13';

describe('the phrase a frost task uses for its own night', () => {
  it('calls the night of the pass tonight', () => {
    expect(frostNightPhrase(0, parseIsoDate(TUESDAY))).toBe('tonight');
  });

  it('names the weekday from one night out rather than calling it tomorrow night', () => {
    // The slot is frozen into the headline at promotion and a frost card lives
    // to dusk on the frosty night, so a card raised the day before is still the
    // one on the screen that night: "tomorrow night" then named the night after
    // the frost. Only "tonight" may be relative, because its own window closes
    // that evening.
    expect(frostNightPhrase(1, parseIsoDate('2027-04-14'))).toBe('on Wednesday night');
  });

  it('names the weekday for every further night the lookahead can reach', () => {
    expect(frostNightPhrase(2, parseIsoDate('2027-04-15'))).toBe('on Thursday night');
    expect(frostNightPhrase(3, parseIsoDate('2027-04-16'))).toBe('on Friday night');
  });

  it('reads as written after the sentence the templates put in front of it', () => {
    // The phrase carries its own preposition, so the template writes one slot
    // and never chooses between "tonight" and "on Thursday night".
    const opening = 'Frost is likely ';

    expect(`${opening}${frostNightPhrase(0, parseIsoDate(TUESDAY))}`).toBe(
      'Frost is likely tonight',
    );
    expect(`${opening}${frostNightPhrase(2, parseIsoDate('2027-04-15'))}`).toBe(
      'Frost is likely on Thursday night',
    );
  });

  it('falls back to tonight rather than counting backwards', () => {
    // The forecast starts on the day of the pass, so a negative count cannot
    // arise. It answers rather than throwing because a frost card is
    // safety-critical and a thrown phrase would take the whole warning with it.
    expect(frostNightPhrase(-1, parseIsoDate('2027-04-12'))).toBe('tonight');
  });
});
