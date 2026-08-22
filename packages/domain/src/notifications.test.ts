import { describe, expect, it } from 'vitest';

import { NOTIFICATION_POLICY } from './constants.js';
import { NOTIFICATION_CHANNEL_VALUES } from './generated/enums.js';
import { DIGEST_HOURS, NOTIFICATION_CHANNELS, insideQuietHours } from './notifications.js';

/**
 * The three channels and the window the product stays silent in.
 *
 * Both ends of the product read this file, so what these hold is that the two
 * ends cannot disagree: a channel the phone creates and the server sends on is
 * one row, and an hour the settings screen offers is an hour the sweep will
 * actually speak on.
 */

describe('insideQuietHours', () => {
  it('covers the window that wraps midnight', () => {
    expect(insideQuietHours(NOTIFICATION_POLICY.quietHoursStartLocal)).toBe(true);
    expect(insideQuietHours(23)).toBe(true);
    expect(insideQuietHours(0)).toBe(true);
    expect(insideQuietHours(NOTIFICATION_POLICY.quietHoursEndLocal - 1)).toBe(true);
  });

  it('ends on the hour the daily message is delivered at', () => {
    expect(insideQuietHours(NOTIFICATION_POLICY.quietHoursEndLocal)).toBe(false);
    expect(insideQuietHours(12)).toBe(false);
    expect(insideQuietHours(NOTIFICATION_POLICY.quietHoursStartLocal - 1)).toBe(false);
  });
});

describe('DIGEST_HOURS', () => {
  it('offers no hour the product would then refuse to speak on', () => {
    expect(DIGEST_HOURS.every((hour) => !insideQuietHours(hour))).toBe(true);
  });

  it('opens on the hour quiet hours end, which is the stored default', () => {
    expect(DIGEST_HOURS[0]).toBe(NOTIFICATION_POLICY.quietHoursEndLocal);
  });
});

describe('NOTIFICATION_CHANNELS', () => {
  it('says what every channel in the catalogue is', () => {
    expect(Object.keys(NOTIFICATION_CHANNELS).sort()).toEqual(
      [...NOTIFICATION_CHANNEL_VALUES].sort(),
    );
  });

  it('spends the day budget on the two digests and never on the interrupt', () => {
    expect(NOTIFICATION_CHANNELS['digest.quiet'].spendsDailyBudget).toBe(true);
    expect(NOTIFICATION_CHANNELS['digest.active'].spendsDailyBudget).toBe(true);
    expect(NOTIFICATION_CHANNELS['frost.interrupt'].spendsDailyBudget).toBe(false);
  });

  it('lets the interrupt through quiet hours and holds both digests', () => {
    expect(NOTIFICATION_CHANNELS['frost.interrupt'].heldByQuietHours).toBe(false);
    expect(NOTIFICATION_CHANNELS['digest.quiet'].heldByQuietHours).toBe(true);
    expect(NOTIFICATION_CHANNELS['digest.active'].heldByQuietHours).toBe(true);
  });

  it('keeps the quiet digest silent and the other two audible', () => {
    expect(NOTIFICATION_CHANNELS['digest.quiet'].sound).toBe(false);
    expect(NOTIFICATION_CHANNELS['digest.quiet'].androidImportance).toBe('low');
    expect(NOTIFICATION_CHANNELS['digest.quiet'].iosInterruptionLevel).toBe('passive');
    expect(NOTIFICATION_CHANNELS['frost.interrupt'].androidImportance).toBe('high');
    expect(NOTIFICATION_CHANNELS['frost.interrupt'].iosInterruptionLevel).toBe('time-sensitive');
  });
});
