import { describe, expect, it } from 'vitest';

import { deviceDateOf } from '../day/calendar';
import { SEEDED_CLOCK, SEEDED_DAY } from './harness-garden';
import { SEEDED_SEASON } from '../generated/seeded-season';

/**
 * That the day the harness photographs the seeded season on is a day that
 * season actually covers.
 *
 * `SEEDED_CLOCK` is the one figure in the harness that cannot be derived: the
 * artefact says which days its forecast holds and says nothing about which of
 * them a picture belongs on, and it says nothing at all about an hour. So the
 * instant is named and this is the gate on it. Move `SEED` in
 * `tools/season-seed/src/season.ts`, regenerate, and this fails until the pin
 * moves with it, which is the whole point: a pin that has fallen off the end of
 * the forecast puts the out-of-date-weather band on every seeded picture, and
 * the frozen baseline then goes red for a reason that is nothing to do with the
 * app.
 */

/** The hour both pinned clocks stand at, in the reader's own timezone. */
const MIDDAY = 12;

/** The dates the seeded forecast covers, in the order it states them. */
const COVERED = SEEDED_SEASON.forecast.days.map((day) => day.date);

describe('the day the seeded season is photographed on', () => {
  it('is a day the forecast covers', () => {
    expect(COVERED).toContain(SEEDED_DAY);
  });

  it('has forecast on both sides of it, so the picture is a season under way', () => {
    expect(COVERED.indexOf(SEEDED_DAY)).toBeGreaterThan(0);
    expect(COVERED.indexOf(SEEDED_DAY)).toBeLessThan(COVERED.length - 1);
  });

  it('is a day the season itself states', () => {
    expect(SEEDED_SEASON.days.map((day) => day.date)).toContain(SEEDED_DAY);
  });

  it('is the day the app reads off the clock, in whatever timezone it is read in', () => {
    expect(deviceDateOf(SEEDED_CLOCK)).toBe(SEEDED_DAY);
  });

  it('stands at midday there, so the notch on the window bar does not move with the box', () => {
    expect(SEEDED_CLOCK.getHours()).toBe(MIDDAY);
    expect(SEEDED_CLOCK.getMinutes()).toBe(0);
  });
});
