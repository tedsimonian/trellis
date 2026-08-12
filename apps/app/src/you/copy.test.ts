import { NOTIFICATION_POLICY } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { digestCaption, digestLine, lastFrostLine, spacesLine, zoneLine } from './copy';
import { loadReach, type Reach } from './reach';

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
const AT_SEVEN: Reach = { messagesPerDay: 1, digestHourLocal: 7 };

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
    expect(digestCaption({ messagesPerDay: 1, digestHourLocal: 19 })).toBe(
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
    expect(digestLine({ messagesPerDay: 2, digestHourLocal: 7 })).toBe('Two messages a day');
  });
});

describe('where those two figures come from', () => {
  it('reads both off the policy the migration wrote its own defaults against', () => {
    // `0012_purpose_time_budget_and_reach.sql` defaults `digest_hour_local` to 7
    // because that is the hour quiet hours end on, and caps the digest at the
    // design system's own `digestPerDay`. Typing either number here is how the
    // screen and the schema come to disagree without anything failing.
    expect(loadReach()).toStrictEqual({
      messagesPerDay: NOTIFICATION_POLICY.maxDigestsPerDay,
      digestHourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
    });
  });

  it('is the row the design system draws', () => {
    expect(digestLine(loadReach())).toBe('One message a day');
    expect(digestCaption(loadReach())).toBe('At 7:00, and frost warnings whenever they come');
  });
});
