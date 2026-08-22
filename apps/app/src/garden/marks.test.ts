import { describe, expect, it } from 'vitest';

import { nextMark } from './marks';

/**
 * The cycle a tap on the have-or-need mark moves through.
 *
 * What the gardener said is stored on the planting and proved in
 * `day/season.test.ts` and `season/stocked.test.ts`. All that is left here is
 * the one decision a tap makes.
 */

describe('nextMark', () => {
  it('moves between the only two answers a gardener has', () => {
    expect(nextMark('have_it')).toBe('need_it');
    expect(nextMark('need_it')).toBe('have_it');
  });

  it('never returns to not said, which nobody means to say', () => {
    expect(nextMark('not_said')).toBe('have_it');
  });
});
