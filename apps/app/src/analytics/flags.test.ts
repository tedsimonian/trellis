import { describe, expect, it } from 'vitest';

import {
  FEATURE_FLAGS,
  armsIn,
  flagIsOn,
  flagReadingFrom,
  flagsRequest,
  type Experiment,
} from './flags';

/**
 * The flags, and the one claim that matters about them: a flag that could not be
 * read is off, and off is normal.
 */

/** The name this installation is measured under. */
const INSTALLATION = 'lm0abc-qrstuvwxyz0123456789abcd';

/** What the service answers, in the shape the `?v=2` endpoint really uses. */
function answering(
  flags: Readonly<Record<string, { enabled: boolean; variant?: string }>>,
): unknown {
  return { flags, errorsWhileComputingFlags: false, requestId: 'not read' };
}

/** An experiment with two arms, for the arm rules below. */
const SHORTLIST: Experiment = { key: 'shortlist.length', arms: ['as-it-is', 'longer'] };

describe('what is asked', () => {
  it('carries the project key, the installation and nothing about a person', () => {
    const request = flagsRequest('phc_test', INSTALLATION);
    expect(Object.keys(request).sort()).toEqual(['distinct_id', 'geoip_disable', 'token']);
    expect(request.distinct_id).toBe(INSTALLATION);
    expect(request.geoip_disable).toBe(true);
  });
});

describe('reading an answer', () => {
  it('takes what the service said about each flag', () => {
    const reading = flagReadingFrom(
      answering({
        'analytics.paused': { enabled: true },
        'shortlist.length': { enabled: true, variant: 'longer' },
      }),
    );
    expect(reading?.['analytics.paused']).toEqual({ on: true, arm: null });
    expect(reading?.['shortlist.length']).toEqual({ on: true, arm: 'longer' });
  });

  it('refuses an answer of the wrong shape', () => {
    for (const raw of [
      null,
      undefined,
      'no',
      { flags: 'no' },
      { flags: { a: { enabled: 'yes' } } },
    ]) {
      expect(flagReadingFrom(raw)).toBeNull();
    }
  });

  it('takes an answer with no flags in it', () => {
    expect(flagReadingFrom(answering({}))).toEqual({});
  });
});

describe('whether a flag is on', () => {
  it('is off where nothing has been read', () => {
    for (const flag of FEATURE_FLAGS) {
      expect(flagIsOn(null, flag)).toBe(false);
    }
  });

  it('is off where the reading does not name it', () => {
    expect(flagIsOn(flagReadingFrom(answering({})), 'analytics.paused')).toBe(false);
  });

  it('is off where the reading names it and says no', () => {
    const reading = flagReadingFrom(answering({ 'analytics.paused': { enabled: false } }));
    expect(flagIsOn(reading, 'analytics.paused')).toBe(false);
  });

  it('is on only where a reading landed and said so', () => {
    const reading = flagReadingFrom(answering({ 'analytics.paused': { enabled: true } }));
    expect(flagIsOn(reading, 'analytics.paused')).toBe(true);
  });
});

describe('which arm was served', () => {
  it('is none where nothing has been read', () => {
    expect(armsIn(null, [SHORTLIST])).toEqual({});
  });

  it('takes an arm the experiment declares', () => {
    const reading = flagReadingFrom(
      answering({ 'shortlist.length': { enabled: true, variant: 'longer' } }),
    );
    expect(armsIn(reading, [SHORTLIST])).toEqual({ 'shortlist.length': 'longer' });
  });

  it('ignores an arm the experiment does not declare', () => {
    const reading = flagReadingFrom(
      answering({ 'shortlist.length': { enabled: true, variant: 'something-else' } }),
    );
    expect(armsIn(reading, [SHORTLIST])).toEqual({});
  });

  it('ignores a flag that is on but serves no arm', () => {
    const reading = flagReadingFrom(answering({ 'shortlist.length': { enabled: true } }));
    expect(armsIn(reading, [SHORTLIST])).toEqual({});
  });

  it('ignores an experiment nobody declared', () => {
    const reading = flagReadingFrom(
      answering({ 'some.other.test': { enabled: true, variant: 'longer' } }),
    );
    expect(armsIn(reading, [SHORTLIST])).toEqual({});
  });
});
