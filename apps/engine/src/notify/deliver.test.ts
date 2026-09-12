import {
  NOTIFICATION_CHANNEL_VALUES,
  NOTIFICATION_KINDS,
  NOTIFICATION_KIND_BY_CHANNEL,
  NOTIFICATION_KIND_VALUES,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { isHeldBackNow, isWantedBy } from './deliver.js';

/**
 * The two gates in delivery that are not a database call.
 *
 * The first is quiet hours, 21:00 to 07:00 in the gardener's own timezone and
 * never the device's, which the frost interrupt is not held by. That exemption
 * is the whole reason it is a named rule rather than a comparison written at
 * the call site: a channel the design system says breaks a Focus cannot also
 * wait until morning.
 *
 * The second is what the gardener said about the kind the channel carries, and
 * the two are separate questions about one message: quiet hours is the product
 * choosing the hour, and this is the gardener choosing whether to be reached at
 * all.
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

/**
 * Whether the gardener wants what a channel carries.
 *
 * Every claim below is made over the catalogue rather than over a list written
 * here, because the captain's instruction of 11 September 2026 is that every
 * notification is adjustable: a kind added tomorrow has to be covered on the
 * day it lands rather than the day somebody remembers this file.
 */
describe('isWantedBy', () => {
  it('lets every channel through for a gardener who has answered nothing, where its kind is on by default', () => {
    for (const channel of NOTIFICATION_CHANNEL_VALUES) {
      const kind = NOTIFICATION_KIND_BY_CHANNEL[channel];
      expect(isWantedBy(channel, {})).toBe(NOTIFICATION_KINDS[kind].enabledByDefault);
    }
  });

  it('holds every channel back where its own kind is switched off', () => {
    for (const channel of NOTIFICATION_CHANNEL_VALUES) {
      const off = { [NOTIFICATION_KIND_BY_CHANNEL[channel]]: false };
      expect(isWantedBy(channel, off)).toBe(false);
    }
  });

  it('holds none of them back where every kind is switched on', () => {
    const on = Object.fromEntries(NOTIFICATION_KIND_VALUES.map((kind) => [kind, true]));
    for (const channel of NOTIFICATION_CHANNEL_VALUES) {
      expect(isWantedBy(channel, on)).toBe(true);
    }
  });

  it('answers for a channel on the kind it carries and never on another one', () => {
    for (const channel of NOTIFICATION_CHANNEL_VALUES) {
      const carried = NOTIFICATION_KIND_BY_CHANNEL[channel];
      const others = Object.fromEntries(
        NOTIFICATION_KIND_VALUES.filter((kind) => kind !== carried).map((kind) => [kind, false]),
      );
      expect(isWantedBy(channel, others)).toBe(NOTIFICATION_KINDS[carried].enabledByDefault);
    }
  });

  it('answers the two digest channels alike, because they are one morning message', () => {
    const off = { daily_message: false };
    expect(isWantedBy('digest.quiet', off)).toBe(false);
    expect(isWantedBy('digest.active', off)).toBe(false);
  });

  it('lets the frost warning be switched off, which is the defect the playtest found', () => {
    expect(isWantedBy('frost.interrupt', {})).toBe(true);
    expect(isWantedBy('frost.interrupt', { frost_warning: false })).toBe(false);
  });
});
