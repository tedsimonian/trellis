import { describe, expect, it } from 'vitest';

import {
  dayBounds,
  daysBetween,
  deviceDateOf,
  instantWithinDay,
  longDate,
  shortDate,
  weekdayName,
  windowDateOf,
} from './calendar';

describe('the two clocks', () => {
  it('reads the device date off the device, not off UTC', () => {
    // Late on a UTC day is the next day in Seoul and the same day in Chicago,
    // so this asserts what the phone would say rather than a fixed string.
    const instant = new Date('2026-08-09T23:30:00.000Z');

    expect(deviceDateOf(instant)).toBe(
      `${String(instant.getFullYear())}-${String(instant.getMonth() + 1).padStart(2, '0')}-${String(
        instant.getDate(),
      ).padStart(2, '0')}`,
    );
  });

  it('reads a window date off UTC, because that is where the engine placed it', () => {
    expect(windowDateOf(new Date('2026-08-09T00:00:00.000Z'))).toBe('2026-08-09');
    expect(windowDateOf(new Date('2026-08-09T23:59:59.999Z'))).toBe('2026-08-09');
  });

  it('puts the clock time of day onto the day being shown', () => {
    const clock = new Date(2026, 7, 9, 6, 30, 15);

    const at = instantWithinDay('2026-08-12', clock);

    expect(at?.toISOString()).toBe('2026-08-12T06:30:15.000Z');
  });

  it('has no instant for something that is not a date', () => {
    expect(instantWithinDay('the ninth', new Date())).toBeNull();
    expect(dayBounds('2026-8-9')).toBeNull();
  });

  it('bounds a day from its own midnight to the next', () => {
    const bounds = dayBounds('2026-08-09');

    expect(bounds?.from.toISOString()).toBe('2026-08-09T00:00:00.000Z');
    expect(bounds?.to.toISOString()).toBe('2026-08-10T00:00:00.000Z');
  });

  it('counts whole days between two calendar dates, in either direction', () => {
    expect(daysBetween('2026-08-09', '2026-08-16')).toBe(7);
    expect(daysBetween('2026-08-16', '2026-08-09')).toBe(-7);
    expect(daysBetween('2026-08-09', '2026-08-09')).toBe(0);
  });

  it('counts across a month end and across a leap day', () => {
    expect(daysBetween('2026-08-31', '2026-09-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('reports nothing when either side is not a date', () => {
    expect(daysBetween('2026-08-09', 'tomorrow')).toBeNull();
  });
});

describe('a date in words', () => {
  it('states the weekday, the day and the month, and never the year', () => {
    expect(longDate('2026-08-09')).toBe('Sun 9 August');
    expect(longDate('2027-04-15')).toBe('Thu 15 April');
  });

  it('states the weekday and the day at a window bar end', () => {
    expect(shortDate('2026-08-16')).toBe('Sun 16');
  });

  it('names the weekday alone for the next dated thing', () => {
    expect(weekdayName('2026-08-13')).toBe('Thursday');
  });

  it('hands back anything that is not a date unchanged', () => {
    expect(longDate('soon')).toBe('soon');
    expect(shortDate('soon')).toBe('soon');
    expect(weekdayName('soon')).toBe('soon');
  });
});
