import { describe, expect, it } from 'vitest';

import {
  addDays,
  dayAndMonth,
  dayBounds,
  dayOfMonth,
  daysBetween,
  deviceDateOf,
  instantWithinDay,
  longDate,
  millisecondsUntilNextDeviceDay,
  monthAfter,
  monthKey,
  monthName,
  ordinalDay,
  shortDate,
  shortWeekdayName,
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

describe('the wait for the phone to turn its calendar over', () => {
  /** The instant the wait lands on, which is the boundary itself. */
  function landing(instant: Date): Date {
    return new Date(instant.getTime() + millisecondsUntilNextDeviceDay(instant));
  }

  /**
   * Asserts the wait ends on the boundary and not a moment either side of it.
   *
   * Stated as a property rather than as a fixed number of hours, because the
   * tests run on whatever timezone the machine is set to and a daylight-saving
   * day is 23 or 25 hours long.
   */
  function landsOn(instant: Date, expected: string): void {
    const landed = landing(instant);
    expect(deviceDateOf(landed)).toBe(expected);
    expect(deviceDateOf(new Date(landed.getTime() - 1))).toBe(deviceDateOf(instant));
  }

  it('ends on the phone own next day, not on the next UTC one', () => {
    landsOn(new Date(2026, 7, 10, 22, 30, 0), '2026-08-11');
  });

  it('is a whole day at midnight itself, never nothing at all', () => {
    const midnight = new Date(2026, 7, 10, 0, 0, 0);

    expect(millisecondsUntilNextDeviceDay(midnight)).toBeGreaterThan(0);
    landsOn(midnight, '2026-08-11');
  });

  it('crosses a month end and a year end without special-casing either', () => {
    landsOn(new Date(2026, 7, 31, 23, 59, 59), '2026-09-01');
    landsOn(new Date(2026, 11, 31, 23, 59, 59), '2027-01-01');
  });

  it('carries a daylight-saving shift rather than assuming every day is 24 hours', () => {
    // The northern and southern shift weekends. On a machine that observes
    // neither, these are ordinary days and the property still holds.
    landsOn(new Date(2027, 2, 27, 12, 0, 0), '2027-03-28');
    landsOn(new Date(2027, 9, 30, 12, 0, 0), '2027-10-31');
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

describe('a date as the diary sets it', () => {
  it('splits the margin into a numeral and a short weekday', () => {
    expect(dayOfMonth('2026-08-09')).toBe('9');
    expect(shortWeekdayName('2026-08-09')).toBe('Sun');
  });

  it('names the month a chapter covers, keyed so two Januarys stay apart', () => {
    expect(monthName('2026-08-09')).toBe('August');
    expect(monthKey('2026-08-09')).toBe('2026-08');
    expect(monthKey('2027-01-02')).not.toBe(monthKey('2026-01-02'));
  });
});

describe('the horizon a counted line names', () => {
  it('names the month after the one a date falls in', () => {
    expect(monthAfter('2026-08-31')).toBe('September');
    expect(monthAfter('2026-08-01')).toBe('September');
    expect(monthAfter('2026-01-15')).toBe('February');
  });

  it('steps off the end of a year into January', () => {
    expect(monthAfter('2026-12-20')).toBe('January');
  });
});

describe('a date the completion picker states', () => {
  it('drops the weekday where the row already carries one', () => {
    expect(dayAndMonth('2026-04-10')).toBe('10 April');
  });

  it('writes the day as a sentence names one', () => {
    expect(ordinalDay('2026-04-01')).toBe('1st');
    expect(ordinalDay('2026-04-02')).toBe('2nd');
    expect(ordinalDay('2026-04-03')).toBe('3rd');
    expect(ordinalDay('2026-04-06')).toBe('6th');
    expect(ordinalDay('2026-04-11')).toBe('11th');
    expect(ordinalDay('2026-04-12')).toBe('12th');
    expect(ordinalDay('2026-04-13')).toBe('13th');
    expect(ordinalDay('2026-04-21')).toBe('21st');
  });

  it('walks backwards across a month end and a leap day', () => {
    expect(addDays('2026-04-01', -1)).toBe('2026-03-31');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-04-01', 2)).toBe('2026-04-03');
  });

  it('hands back anything that is not a date unchanged', () => {
    expect(dayOfMonth('soon')).toBe('soon');
    expect(monthName('soon')).toBe('soon');
    expect(dayAndMonth('soon')).toBe('soon');
    expect(ordinalDay('soon')).toBe('soon');
    expect(addDays('soon', -1)).toBeNull();
  });
});
