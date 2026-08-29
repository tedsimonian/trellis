import { describe, expect, it } from 'vitest';

import { daysBetween, nearDayName, weekdayName } from './day/calendar';
import { offlineLine, staleWeatherLine } from './day/copy';
import { SEEDED_DAY } from './garden/harness-garden';
import { HARNESS_LAST_KNOWN } from './notice.harness';

/**
 * That the day the two freshness bands timestamp themselves with is a day those
 * pictures can honestly carry.
 *
 * `notice-offline` and `notice-stale` are the only two surfaces whose band
 * timestamps itself, and the sentence each draws is half the design system's
 * own specimen and half a rendered day. The specimen day is a Saturday, in
 * `component-states.html` and in `scenario-add-space.html` alike, and a Saturday
 * is only drawn as `Saturday` while it is inside the week the surface is
 * standing in; `nearDayName` names anything further off by its date, because
 * seven days ago is the same weekday as today.
 *
 * Those two surfaces name no fixture garden, so they stand on `SEEDED_DAY`
 * rather than on `HARNESS_TODAY`. That pairing is what came apart on 22 August
 * 2026: the date had been pinned against the one clock the harness had until
 * then, `SEEDED_CLOCK` moved these two and left it behind, and the band went on
 * to say the weather was last checked eight months after the day it was drawn
 * on. This is the gate on it, in the shape `garden/harness-clock-pin.test.ts`
 * already holds `SEEDED_DAY` in.
 */

/** The day the specimens draw, which is the whole reason the date is pinned. */
const SPECIMEN_WEEKDAY = 'Saturday';

/** How far a day may be from today and still be named by its weekday. */
const DAYS_PER_WEEK = 7;

describe('the day the two freshness bands were last sure of anything', () => {
  it('is a Saturday, which is the day both specimens draw', () => {
    expect(weekdayName(HARNESS_LAST_KNOWN)).toBe(SPECIMEN_WEEKDAY);
  });

  it('is behind the day those two surfaces are drawn on, as a last-known day always is', () => {
    const gap = daysBetween(HARNESS_LAST_KNOWN, SEEDED_DAY);
    expect(gap).not.toBeNull();
    expect(gap).toBeGreaterThan(0);
  });

  it('is inside that week, so the band names it by its weekday rather than by its date', () => {
    expect(daysBetween(HARNESS_LAST_KNOWN, SEEDED_DAY)).toBeLessThan(DAYS_PER_WEEK);
    expect(nearDayName(HARNESS_LAST_KNOWN, SEEDED_DAY)).toBe(SPECIMEN_WEEKDAY);
  });

  it('makes both bands read as the sentence the design system publishes', () => {
    const said = nearDayName(HARNESS_LAST_KNOWN, SEEDED_DAY);
    expect(staleWeatherLine(said)).toBe(
      'I have not been able to check your weather since Saturday. This is what I knew then.',
    );
    expect(offlineLine(said)).toBe('No signal here. This is what I knew on Saturday.');
  });
});
