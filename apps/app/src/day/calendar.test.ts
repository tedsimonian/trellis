import { describe, expect, it } from 'vitest';

import {
  addDays,
  dateOfDayOfYear,
  dayAndMonth,
  dayAndShortMonth,
  dayBounds,
  dayOfMonth,
  dayOfMonthNumber,
  dayOfYear,
  daysBetween,
  deviceDateOf,
  instantWithinDay,
  longDate,
  millisecondsUntilNextDeviceDay,
  mondayOfWeek,
  nearDayName,
  crossesAYear,
  monthAfter,
  monthKey,
  monthName,
  monthNameWithYear,
  monthsApart,
  ordinalDay,
  shortMonthName,
  shortDate,
  shortWeekdayName,
  shortYear,
  weekdayName,
  yearOf,
  windowDateOf,
} from './calendar';

/** Milliseconds in one day, for stating where in a day an instant landed. */
const MILLISECONDS_PER_DAY_IN_TEST = 24 * 60 * 60 * 1000;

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

  it('places the notch at the share of the gardener\u2019s own day that has gone', () => {
    // The one case where a wall clock and a share of a day part company: a
    // spring-forward day is twenty-three hours long where a zone observes one,
    // so half past nine in the morning is eight and a half hours into it rather
    // than nine and a half. Reading the clock\u2019s hours and minutes and adding
    // them to a UTC midnight put the notch an hour past where the gardener was
    // actually standing, and did it only in the zones that shift, so the app
    // read a different point through the same window in every timezone.
    const clock = new Date(2026, 2, 8, 9, 30, 0);
    const dayStart = new Date(2026, 2, 8);
    // Measured off the calendar rather than off the module under test, so the
    // two cannot agree with each other about a day that is not twenty-four
    // hours long.
    const dayLength = new Date(2026, 2, 9).getTime() - dayStart.getTime();
    const share = (clock.getTime() - dayStart.getTime()) / dayLength;

    const at = instantWithinDay('2026-03-08', clock);

    expect(at?.getTime()).toBe(
      Date.UTC(2026, 2, 8) + Math.round(share * MILLISECONDS_PER_DAY_IN_TEST),
    );
  });

  it('reads the same point through a day at the same local time in any timezone', () => {
    // The whole of the timezone contract, stated as the one thing that has to
    // hold: the answer moves with the gardener\u2019s own clock and with nothing
    // else. Both of these are half past nine in the morning wherever the
    // machine running them is standing.
    const morning = instantWithinDay('2026-08-22', new Date(2026, 7, 22, 9, 30, 0));
    const evening = instantWithinDay('2026-08-22', new Date(2026, 7, 22, 21, 30, 0));

    expect(morning?.toISOString()).toBe('2026-08-22T09:30:00.000Z');
    expect(evening?.toISOString()).toBe('2026-08-22T21:30:00.000Z');
  });

  it('never leaves the day it was asked about', () => {
    const bounds = dayBounds('2026-08-22');

    for (const hour of [0, 1, 12, 23]) {
      const at = instantWithinDay('2026-08-22', new Date(2026, 7, 22, hour, 59, 59));

      expect(at?.getTime()).toBeGreaterThanOrEqual(bounds?.from.getTime() ?? 0);
      expect(at?.getTime()).toBeLessThan(bounds?.to.getTime() ?? 0);
    }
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

describe('a date named beside a day the surface is not bounded to', () => {
  it('names the weekday inside the week either side of today', () => {
    expect(nearDayName('2026-08-13', '2026-08-16')).toBe('Thursday');
    expect(nearDayName('2026-08-20', '2026-08-16')).toBe('Thursday');
  });

  it('names the day and the month once the gap reaches a whole week', () => {
    // Seven days ago is the same weekday as today, so "last Monday" and "today"
    // are the same word: this is where a weekday stops naming one day.
    expect(nearDayName('2026-08-09', '2026-08-16')).toBe('9 Aug');
    expect(nearDayName('2025-10-13', '2026-08-16')).toBe('13 Oct');
  });

  it('hands back anything that is not a date unchanged', () => {
    expect(nearDayName('soon', '2026-08-16')).toBe('soon');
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

describe('a month that could be two different months', () => {
  /**
   * A bare month names a month only where the surface cannot span a year.
   *
   * The same rule the weekday keeps one level down, and the two surfaces that
   * break it are the only two in the product that are not bounded to a year: the
   * season sheet groups a whole plan by month, and the diary strip names every
   * month the book holds. Both keep days behind the current season, so both could
   * draw `April` twice twelve months apart with nothing to tell the two apart.
   */

  it('names the year beside a month', () => {
    expect(monthNameWithYear('2026-08-09')).toBe('August 2026');
    expect(monthNameWithYear('2027-04-06')).toBe('April 2027');
  });

  it('reads a year off a date, in full and elided', () => {
    expect(yearOf('2026-08-09')).toBe('2026');
    expect(shortYear('2026-08-09')).toBe("'26");
    expect(shortYear('2000-01-01')).toBe("'00");
  });

  it('keeps the apostrophe, because a bare 26 under a month is a date', () => {
    // The diary's own date margin one row under the strip draws a numeral over a
    // `labelSmall` line, which is exactly the stack the elided year sits in.
    expect(shortYear('2026-08-09')?.startsWith("'")).toBe(true);
  });

  it('says whether a run of dates spans more than one year', () => {
    expect(crossesAYear(['2026-04-01', '2026-12-31'])).toBe(false);
    expect(crossesAYear(['2026-12-31', '2027-01-01'])).toBe(true);
    expect(crossesAYear(['2026-04-01'])).toBe(false);
    expect(crossesAYear([])).toBe(false);
  });

  it('ignores anything that is not a date rather than counting it as a year', () => {
    expect(yearOf('soon')).toBeNull();
    expect(shortYear('soon')).toBeNull();
    expect(monthNameWithYear('soon')).toBe('soon');
    expect(crossesAYear(['2026-04-01', 'soon'])).toBe(false);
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

describe('a date the garden says it is still weeks away from', () => {
  it('names the day and the short month, which is what a quiet row carries', () => {
    expect(dayAndShortMonth('2027-04-20')).toBe('20 Apr');
    expect(dayAndShortMonth('2027-05-04')).toBe('4 May');
  });

  it('never names a weekday, because a quiet row reaches past one week', () => {
    // The same day through the window bar's own formatter, for contrast: `Tue
    // 20` cannot say which of two Tuesdays it is once the date is months out.
    expect(shortDate('2027-04-20')).toBe('Tue 20');
    expect(dayAndShortMonth('2027-04-20')).not.toContain('Tue');
  });

  it('hands back anything that is not a date unchanged', () => {
    expect(dayAndShortMonth('soon')).toBe('soon');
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

describe('the dates the season sheet reads', () => {
  it('names the Monday a week is called after, from any day inside it', () => {
    // Monday 13 April 2026 is the day the design system draws its own sheet on.
    expect(mondayOfWeek('2026-04-13')).toBe('2026-04-13');
    expect(mondayOfWeek('2026-04-19')).toBe('2026-04-13');
    expect(mondayOfWeek('2026-04-20')).toBe('2026-04-20');
  });

  it('steps back over a month end to find that Monday', () => {
    expect(mondayOfWeek('2026-05-01')).toBe('2026-04-27');
  });

  it('counts whole months across a new year', () => {
    expect(monthsApart('2026-04-13', '2026-06-01')).toBe(2);
    expect(monthsApart('2026-04-13', '2026-04-30')).toBe(0);
    expect(monthsApart('2026-12-20', '2027-02-01')).toBe(2);
  });

  it('names a month in the three letters a part of one is written with', () => {
    expect(shortMonthName('2026-06-11')).toBe('Jun');
    expect(shortMonthName('2026-09-30')).toBe('Sep');
  });

  it('counts a day of the year the way a climate cell states one', () => {
    expect(dayOfYear('2026-01-01')).toBe(1);
    // The seeded cell puts the median last spring frost on day 111.
    expect(dayOfYear('2026-04-21')).toBe(111);
    expect(dayOfYear('2026-12-31')).toBe(365);
  });

  it('counts the leap day in', () => {
    expect(dayOfYear('2028-12-31')).toBe(366);
  });

  it('puts a day of the year back into a year, so a frost band can be named', () => {
    expect(dateOfDayOfYear('2026-08-09', 1)).toBe('2026-01-01');
    // The same band the You screen states, in the year the app opens on.
    expect(dateOfDayOfYear('2026-08-09', 111)).toBe('2026-04-21');
    expect(dateOfDayOfYear('2026-08-09', 365)).toBe('2026-12-31');
  });

  it('puts the leap day in front of the same band, so a leap year reads a day earlier', () => {
    // February is a day longer in 2028, so the hundred and eleventh day of it
    // falls on the twentieth rather than the twenty-first. A frost date stated
    // off a fixed month table would be wrong every fourth year.
    expect(dateOfDayOfYear('2028-08-09', 111)).toBe('2028-04-20');
  });

  it('hands back anything that is not a date unchanged', () => {
    expect(mondayOfWeek('soon')).toBe('soon');
    expect(shortMonthName('soon')).toBe('soon');
    expect(monthsApart('soon', '2026-04-13')).toBeNull();
    expect(dayOfYear('soon')).toBeNull();
    expect(dateOfDayOfYear('soon', 111)).toBeNull();
    expect(dayOfMonthNumber('soon')).toBeNull();
  });
});
