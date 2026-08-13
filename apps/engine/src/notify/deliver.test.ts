import { describe, expect, it } from 'vitest';

import { isHeldBackNow } from './deliver.js';

/**
 * The quiet-hours gate, which is the one decision in delivery that is not a
 * database call.
 *
 * 21:00 to 07:00 in the gardener's own timezone, never the device's, and the
 * frost interrupt is not held by it. That exemption is the whole reason this is
 * a named rule rather than a comparison written at the call site: a channel the
 * design system says breaks a Focus cannot also wait until morning.
 */

/** The gardener's own zone, so an instant becomes an hour of their day. */
const ZONE = 'America/Chicago';

/** 02:00 in Chicago, which is the middle of the night there and lunchtime in Seoul. */
const MIDDLE_OF_THE_NIGHT = new Date('2027-04-16T07:00:00Z');

/** 12:00 in Chicago. */
const MIDDLE_OF_THE_DAY = new Date('2027-04-16T17:00:00Z');

describe('isHeldBackNow', () => {
  it('holds the daily message back in the small hours', () => {
    expect(isHeldBackNow('digest.quiet', ZONE, MIDDLE_OF_THE_NIGHT)).toBe(true);
    expect(isHeldBackNow('digest.active', ZONE, MIDDLE_OF_THE_NIGHT)).toBe(true);
  });

  it('lets the frost interrupt through at the same instant', () => {
    expect(isHeldBackNow('frost.interrupt', ZONE, MIDDLE_OF_THE_NIGHT)).toBe(false);
  });

  it('says nothing about the middle of the day', () => {
    expect(isHeldBackNow('digest.active', ZONE, MIDDLE_OF_THE_DAY)).toBe(false);
  });

  it('reads the hour on the gardener own clock and not on UTC', () => {
    // The same instant is two in the morning in Chicago and five in the
    // afternoon in Seoul, and only one of the two is a quiet hour.
    expect(isHeldBackNow('digest.active', 'Asia/Seoul', MIDDLE_OF_THE_NIGHT)).toBe(false);
  });
});
