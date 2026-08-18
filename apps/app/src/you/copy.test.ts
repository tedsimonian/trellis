import { NOTIFICATION_POLICY } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  FROST_WARNINGS_ONLY,
  NO_BUILD_NUMBER,
  NO_COMMIT,
  WHENEVER_THEY_COME,
  buildLine,
  commitLine,
  digestCaption,
  digestLine,
  hourLabel,
  lastFrostLine,
  messagesPerDayLine,
  spacesLine,
  zoneLine,
} from './copy';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, MESSAGES_PER_DAY, type Reach } from './reach';

/**
 * What the You screen says, against the words `component-surfaces.html` draws.
 *
 * Every sentence here is built from a figure the product read rather than one it
 * chose, so each case states the figure and the sentence together. The digest
 * row is the one that has to be watched: the design system draws it as "At 7:00"
 * and the account is what decides that hour, so a test that asserted the string
 * would pass on a row that had stopped reading the account at all.
 */

/** An account reached once a day at seven, which is what a new profile carries. */
const AT_SEVEN: Reach = { enabled: true, hourLocal: 7 };

/** The same account with the daily message switched off. */
const SWITCHED_OFF: Reach = { enabled: false, hourLocal: 7 };

describe('what the screen says about the garden’s own place', () => {
  it('names the zone and nothing else, because a zone is a name and not a measurement', () => {
    expect(zoneLine('8b')).toBe('Zone 8b');
    // The seeded garden is in Minneapolis, which the climate cell puts in 5a.
    expect(zoneLine('5a')).toBe('Zone 5a');
  });

  it('hedges the frost date, because the figure behind it is a median of thirty years', () => {
    expect(lastFrostLine('12 April')).toBe('Last frost around 12 April');
  });

  it('counts the spaces in digits, as the garden’s own meta line does', () => {
    expect(spacesLine(8)).toBe('8 spaces');
  });

  it('says space rather than spaces where there is one', () => {
    // The garden the app opens on has exactly one, so this is the drawn case
    // rather than the edge case.
    expect(spacesLine(1)).toBe('1 space');
  });
});

describe('what the screen says about being reached', () => {
  it('states the count in words and the hour in digits', () => {
    expect(digestLine(AT_SEVEN)).toBe('One message a day');
    expect(digestCaption(AT_SEVEN)).toBe('At 7:00, and frost warnings whenever they come');
  });

  it('follows the account when the hour is not seven', () => {
    // The whole point of reading the column: a gardener who has moved their
    // digest to the evening must not be told it arrives in the morning.
    expect(digestCaption({ enabled: true, hourLocal: 19 })).toBe(
      'At 19:00, and frost warnings whenever they come',
    );
  });

  it('promises the frost warning in the same sentence as the cap', () => {
    // One message a day is a cap, and the frost interrupt is the one class
    // allowed through it. A row that stated the cap alone would be a lie about
    // what the product does.
    expect(digestCaption(AT_SEVEN)).toContain('frost warnings whenever they come');
  });

  it('says messages rather than message if the budget ever rises', () => {
    expect(messagesPerDayLine(2)).toBe('Two messages a day');
  });

  it('changes both halves of the row when the daily message is off', () => {
    // `profiles.daily_digest_enabled` gates the digest and nothing else, so the
    // frost warning survives it. Both halves have to move together: a heading
    // that still counted messages under a caption promising only frost would
    // state two different products.
    expect(digestLine(SWITCHED_OFF)).toBe(FROST_WARNINGS_ONLY);
    expect(digestCaption(SWITCHED_OFF)).toBe(WHENEVER_THEY_COME);
  });

  it('names no hour at all with the daily message off, because there is not one', () => {
    expect(digestCaption(SWITCHED_OFF)).not.toContain(':');
  });
});

describe('where those two figures come from', () => {
  it('reads both off the policy the migration wrote its own defaults against', () => {
    // `0012_purpose_time_budget_and_reach.sql` defaults `digest_hour_local` to 7
    // because that is the hour quiet hours end on, and `daily_digest_enabled` to
    // true. Typing either into the app is how the screen and the schema come to
    // disagree without anything failing.
    expect(ACCOUNT_DEFAULT_REACH).toStrictEqual({
      enabled: true,
      hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
    });
    expect(MESSAGES_PER_DAY).toBe(NOTIFICATION_POLICY.maxDigestsPerDay);
  });

  it('is the row the design system draws', () => {
    expect(digestLine(ACCOUNT_DEFAULT_REACH)).toBe('One message a day');
    expect(digestCaption(ACCOUNT_DEFAULT_REACH)).toBe(
      'At 7:00, and frost warnings whenever they come',
    );
  });
});

describe('the hours the daily message may be moved to', () => {
  it('offers every hour outside quiet hours, and no other', () => {
    // The same list the sweep sends against, so the screen cannot offer an hour
    // the server would then refuse to speak on.
    expect(CHOOSABLE_HOURS).toStrictEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });

  it('includes the hour a new account opens on', () => {
    expect(CHOOSABLE_HOURS).toContain(ACCOUNT_DEFAULT_REACH.hourLocal);
  });

  it('writes an hour the same way the row does', () => {
    // One helper, so the answer a gardener presses and the sentence the row
    // states afterwards cannot be written two different ways.
    expect(hourLabel(7)).toBe('7:00');
    expect(hourLabel(20)).toBe('20:00');
    expect(digestCaption({ enabled: true, hourLocal: 20 })).toContain(hourLabel(20));
  });
});

describe('what the screen says about the build drawing it', () => {
  it('names the version code, because that is the number a build is listed under', () => {
    expect(buildLine('19')).toBe('Build 19');
  });

  it('abbreviates the commit to what a log prints, so the two can be matched by eye', () => {
    expect(commitLine('88f28ab5ea39108ade978de2d0d1adeedf0ece76')).toBe('From commit 88f28ab');
  });

  it('states the absence rather than going blank, as the address row already does', () => {
    // A line that simply empties reads as a screen that failed to load. Neither
    // figure is reachable in a browser, which is where the visual harness draws
    // this screen.
    expect(buildLine(null)).toBe(NO_BUILD_NUMBER);
    expect(commitLine(null)).toBe(NO_COMMIT);
  });
});
