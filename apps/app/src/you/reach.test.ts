import { NOTIFICATION_POLICY } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, reachFrom } from './reach';

/**
 * The one stored answer about being reached, read out of whatever the profile
 * row arrived as.
 *
 * The hour is the column `0012` added, and the answers are the rows `0051`
 * holds, one per kind the gardener has answered. The server reads both to decide
 * who to send to and when, so what matters here is that the app cannot state one
 * answer while the database holds another.
 */

describe('reading the account', () => {
  it('reads the hour and every answer under it', () => {
    expect(
      reachFrom({
        digest_hour_local: 19,
        notification_preferences: [
          { kind: 'daily_message', enabled: false },
          { kind: 'frost_warning', enabled: true },
        ],
      }),
    ).toStrictEqual({
      hourLocal: 19,
      answers: { daily_message: false, frost_warning: true },
    });
  });

  it('keeps a stored hour that is not the default', () => {
    expect(reachFrom({ digest_hour_local: 20, notification_preferences: [] }).hourLocal).toBe(20);
  });

  it('says nothing about a kind the account has no row for', () => {
    // Silence is the kind's own declared default rather than an answer, and
    // `notificationIsWanted` is the one reading of it, so storing one here would
    // be the app claiming the gardener had said something.
    expect(reachFrom({ digest_hour_local: 7, notification_preferences: [] }).answers).toStrictEqual(
      {},
    );
  });

  it('drops a kind this build has never heard of and keeps the rest', () => {
    // A row a later build wrote. Refusing the whole read for it would put the
    // view back to defaults over an account holding the gardener's real answers.
    expect(
      reachFrom({
        digest_hour_local: 7,
        notification_preferences: [
          { kind: 'something_later', enabled: false },
          { kind: 'frost_warning', enabled: false },
        ],
      }).answers,
    ).toStrictEqual({ frost_warning: false });
  });

  it('falls back to what a fresh account holds when the row is not a shape it knows', () => {
    // The only way a row this gardener owns can be malformed is a schema this
    // build has never heard of, and the account default is the honest thing to
    // draw then: it is what a new profile carries.
    expect(reachFrom(null)).toStrictEqual(ACCOUNT_DEFAULT_REACH);
    expect(reachFrom({})).toStrictEqual(ACCOUNT_DEFAULT_REACH);
    expect(reachFrom({ digest_hour_local: 'seven', notification_preferences: [] })).toStrictEqual(
      ACCOUNT_DEFAULT_REACH,
    );
  });

  it('refuses an hour outside a day', () => {
    expect(reachFrom({ digest_hour_local: 24, notification_preferences: [] })).toStrictEqual(
      ACCOUNT_DEFAULT_REACH,
    );
  });
});

describe('what may be chosen', () => {
  it('offers no hour inside quiet hours', () => {
    const { quietHoursStartLocal, quietHoursEndLocal } = NOTIFICATION_POLICY;

    for (const hour of CHOOSABLE_HOURS) {
      expect(hour).toBeGreaterThanOrEqual(quietHoursEndLocal);
      expect(hour).toBeLessThan(quietHoursStartLocal);
    }
  });

  it('offers the hour a fresh account opens on, so the row always names a choosable one', () => {
    expect(CHOOSABLE_HOURS).toContain(ACCOUNT_DEFAULT_REACH.hourLocal);
  });
});
