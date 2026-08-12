import { describe, expect, it } from 'vitest';

import { calendarDayIn, localHourIn, zonedDayBounds } from './timezone.js';

/**
 * The garden's calendar, tested at the two ends of the world and across a
 * clock change, because those are the only places a timezone bug shows.
 */

/** Midnight UTC on a spring day, which is the previous evening in Minneapolis. */
const SPRING_MIDNIGHT_UTC = new Date('2027-04-15T00:00:00Z');

describe('calendarDayIn', () => {
  it('files an instant against the garden day, not the UTC day', () => {
    expect(calendarDayIn('America/Chicago', SPRING_MIDNIGHT_UTC)).toBe('2027-04-14');
    expect(calendarDayIn('Asia/Seoul', SPRING_MIDNIGHT_UTC)).toBe('2027-04-15');
    expect(calendarDayIn('UTC', SPRING_MIDNIGHT_UTC)).toBe('2027-04-15');
  });
});

describe('localHourIn', () => {
  it('reads the local hour on a 24-hour clock', () => {
    expect(localHourIn('UTC', new Date('2027-04-15T05:00:00Z'))).toBe(5);
    // Ten in the morning in Minneapolis is five in the afternoon there in UTC.
    expect(localHourIn('America/Chicago', new Date('2027-04-15T15:00:00Z'))).toBe(10);
  });

  it('reads midnight as zero rather than as twenty-four', () => {
    expect(localHourIn('UTC', new Date('2027-04-15T00:30:00Z'))).toBe(0);
  });
});

describe('zonedDayBounds', () => {
  it('bounds the garden day, not the UTC day', () => {
    const bounds = zonedDayBounds('America/Chicago', new Date('2027-04-15T15:00:00Z'));
    expect(bounds.start.toISOString()).toBe('2027-04-15T05:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2027-04-16T05:00:00.000Z');
  });

  it('finds local midnight on the day the clocks go forward', () => {
    // United States daylight saving begins at two in the morning, local, on
    // 14 March 2027. Midnight is still on the winter offset.
    const bounds = zonedDayBounds('America/Chicago', new Date('2027-03-14T12:00:00Z'));
    expect(bounds.start.toISOString()).toBe('2027-03-14T06:00:00.000Z');
  });

  it('holds an instant inside the bounds it returns', () => {
    const at = new Date('2027-04-15T15:00:00Z');
    const bounds = zonedDayBounds('America/Chicago', at);
    expect(bounds.start.getTime()).toBeLessThanOrEqual(at.getTime());
    expect(bounds.end.getTime()).toBeGreaterThan(at.getTime());
  });
});
