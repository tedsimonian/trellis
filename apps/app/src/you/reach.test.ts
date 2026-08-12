import { NOTIFICATION_POLICY } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, reachFrom } from './reach';

/**
 * The one stored answer about being reached, read out of whatever the profile
 * row arrived as.
 *
 * The row is the same two columns `0012` added and `0016` writes, and the server
 * reads them to decide who to send to. So what matters here is that the app
 * cannot state one answer while the database holds another.
 */

describe('reading the account', () => {
  it('reads both columns off the row', () => {
    expect(reachFrom({ daily_digest_enabled: false, digest_hour_local: 19 })).toStrictEqual({
      enabled: false,
      hourLocal: 19,
    });
  });

  it('keeps a stored hour that is not the default', () => {
    expect(reachFrom({ daily_digest_enabled: true, digest_hour_local: 20 }).hourLocal).toBe(20);
  });

  it('falls back to what a fresh account holds when the row is not a shape it knows', () => {
    // The only way a row this gardener owns can be malformed is a schema this
    // build has never heard of, and the account default is the honest thing to
    // draw then: it is what a new profile carries.
    expect(reachFrom(null)).toStrictEqual(ACCOUNT_DEFAULT_REACH);
    expect(reachFrom({})).toStrictEqual(ACCOUNT_DEFAULT_REACH);
    expect(reachFrom({ daily_digest_enabled: 'yes', digest_hour_local: 7 })).toStrictEqual(
      ACCOUNT_DEFAULT_REACH,
    );
  });

  it('refuses an hour outside a day', () => {
    expect(reachFrom({ daily_digest_enabled: true, digest_hour_local: 24 })).toStrictEqual(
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
