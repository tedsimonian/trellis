import { describe, expect, it } from 'vitest';

import { subscribersDueAt, type DigestSubscriber } from './reach.js';

/**
 * Which gardeners this hour's message is for.
 *
 * The bucket keys on the gardener's own timezone rather than the garden's,
 * which is the opposite of the pass. Seven o'clock is a promise about somebody's
 * morning, and they are the somebody: a gardener who moves takes the promise
 * with them, and the bed they left keeps generating on its own clock.
 */

/** Both gardeners want the message at seven of their own morning. */
const MINNEAPOLIS: DigestSubscriber = {
  profileId: 'profile-chicago',
  timeZone: 'America/Chicago',
  hourLocal: 7,
  units: { length: 'imperial', temperature: 'fahrenheit' },
  // Nothing said about any kind, which is what a fresh account holds and what
  // the bucket rule is indifferent to: who is due is the hour alone.
  answers: {},
};

const SEOUL: DigestSubscriber = {
  profileId: 'profile-seoul',
  timeZone: 'Asia/Seoul',
  hourLocal: 7,
  units: { length: 'metric', temperature: 'celsius' },
  answers: {},
};

describe('subscribersDueAt', () => {
  it('speaks to a gardener at seven of their own morning', () => {
    // 12:00 UTC is 07:00 in Chicago on a summer day.
    const due = subscribersDueAt([MINNEAPOLIS, SEOUL], new Date('2027-04-16T12:00:00Z'));
    expect(due.map((one) => one.profileId)).toEqual(['profile-chicago']);
  });

  it('speaks to the other one fifteen hours earlier', () => {
    // 22:00 UTC is 07:00 the next day in Seoul.
    const due = subscribersDueAt([MINNEAPOLIS, SEOUL], new Date('2027-04-15T22:00:00Z'));
    expect(due.map((one) => one.profileId)).toEqual(['profile-seoul']);
  });

  it('speaks to nobody on an hour that is nobody morning', () => {
    expect(subscribersDueAt([MINNEAPOLIS, SEOUL], new Date('2027-04-16T03:00:00Z'))).toEqual([]);
  });

  it('honours an hour the gardener moved rather than the default', () => {
    const evening: DigestSubscriber = { ...MINNEAPOLIS, hourLocal: 18 };
    const due = subscribersDueAt([evening], new Date('2027-04-16T23:00:00Z'));
    expect(due).toHaveLength(1);
  });
});
