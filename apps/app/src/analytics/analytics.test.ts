import { describe, expect, it } from 'vitest';

import type { Unwatch } from '../signals';
import {
  MOST_HELD,
  MOST_IN_ONE_BATCH,
  createAnalytics,
  type AnalyticsConfiguration,
  type AnalyticsSource,
  type SendOutcome,
} from './analytics';
import type { AnalyticsEvent } from './events';
import type { Experiment, FlagsRequest } from './flags';
import type { CaptureBatch } from './payload';

/**
 * What this product does with a measurement, driven with no network, no device
 * and no clock.
 *
 * The cases that matter are the ones a phone in a garden is in: a build nobody
 * has configured, a service that cannot be reached, a service that says no, and
 * a device that will not name itself. None of them may reach a screen and none
 * of them may cost anything but a measurement.
 */

/** Where a configured build sends. */
const CONFIGURED: AnalyticsConfiguration = { key: 'phc_test', host: 'https://example.invalid' };

/** The name a device answers with. */
const INSTALLATION = 'lm0abc-qrstuvwxyz0123456789abcd';

/** The instant a measurement was taken. */
const AT = new Date('2027-04-15T09:30:00.000Z');

/** An experiment with two arms, for the arm rules below. */
const SHORTLIST: Experiment = { key: 'shortlist.length', arms: ['as-it-is', 'longer'] };

/** What the service answers, in the shape the `?v=2` endpoint really uses. */
function answering(
  flags: Readonly<Record<string, { enabled: boolean; variant?: string }>>,
): unknown {
  return { flags };
}

/** Everything a run of the analytics did, and the two ways to drive it. */
interface Harness {
  readonly source: AnalyticsSource;
  readonly batches: CaptureBatch[];
  readonly asked: FlagsRequest[];
  readonly reasons: string[];
  /** Runs whatever timer is armed, as the platform would when it came due. */
  readonly fire: () => void;
  /** Whether a timer is armed at all. */
  readonly armed: () => boolean;
}

/** What one run of the analytics is given. */
interface Given {
  readonly configuration?: AnalyticsConfiguration | null;
  readonly installation?: string | null;
  readonly outcomes?: readonly SendOutcome[];
  readonly answers?: readonly unknown[];
}

/**
 * A platform that records rather than acting.
 *
 * @param given - What this run answers with.
 * @returns The source and everything it was asked to do.
 */
function harness(given: Given = {}): Harness {
  const batches: CaptureBatch[] = [];
  const asked: FlagsRequest[] = [];
  const reasons: string[] = [];
  const outcomes = [...(given.outcomes ?? [])];
  const answers = [...(given.answers ?? [])];
  let due: (() => void) | null = null;

  const source: AnalyticsSource = {
    configuration: given.configuration === undefined ? CONFIGURED : given.configuration,
    installation: () =>
      Promise.resolve(given.installation === undefined ? INSTALLATION : given.installation),
    send: (batch) => {
      batches.push(batch);
      return Promise.resolve(outcomes.shift() ?? 'sent');
    },
    readFlags: (request) => {
      asked.push(request);
      return Promise.resolve(answers.shift() ?? null);
    },
    schedule: (onDue): Unwatch => {
      due = onDue;
      return () => {
        due = null;
      };
    },
    log: (reason) => reasons.push(reason),
  };

  return {
    source,
    batches,
    asked,
    reasons,
    fire: () => {
      const armed = due;
      due = null;
      armed?.();
    },
    armed: () => due !== null,
  };
}

/** Lets every promise the analytics started finish. */
async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** One measurement, of the kind that carries nothing. */
const OPENED: AnalyticsEvent = { name: 'app.opened' };

describe('a build nobody has configured', () => {
  it('asks nothing, queues nothing and arms no timer', async () => {
    const run = harness({ configuration: null });
    const analytics = createAnalytics(run.source);
    analytics.subscribe(() => undefined);
    analytics.record(OPENED, AT);
    analytics.refreshFlags();
    await settle();
    expect(run.asked).toEqual([]);
    expect(run.batches).toEqual([]);
    expect(run.armed()).toBe(false);
  });

  it('holds every flag off', () => {
    const analytics = createAnalytics(harness({ configuration: null }).source);
    analytics.subscribe(() => undefined);
    expect(analytics.isOn('analytics.paused')).toBe(false);
    expect(analytics.read()).toBeNull();
  });
});

describe('reading the flags', () => {
  it('asks once somebody is reading, and not before', async () => {
    const run = harness({ answers: [answering({})] });
    const analytics = createAnalytics(run.source);
    await settle();
    expect(run.asked).toEqual([]);
    analytics.subscribe(() => undefined);
    await settle();
    expect(run.asked).toHaveLength(1);
    expect(run.asked[0]?.distinct_id).toBe(INSTALLATION);
  });

  it('turns a flag on only once a reading has said so', async () => {
    const run = harness({ answers: [answering({ 'analytics.paused': { enabled: true } })] });
    const analytics = createAnalytics(run.source);
    expect(analytics.isOn('analytics.paused')).toBe(false);
    analytics.subscribe(() => undefined);
    await settle();
    expect(analytics.isOn('analytics.paused')).toBe(true);
  });

  it('leaves every flag off where no reading came back, and says why', async () => {
    const run = harness({ answers: [null] });
    const analytics = createAnalytics(run.source);
    analytics.subscribe(() => undefined);
    await settle();
    expect(analytics.isOn('analytics.paused')).toBe(false);
    expect(run.reasons).toHaveLength(1);
  });

  it('tells its listeners only when a flag really moves', async () => {
    const same = answering({ 'analytics.paused': { enabled: false } });
    const run = harness({
      answers: [same, same, answering({ 'analytics.paused': { enabled: true } })],
    });
    const analytics = createAnalytics(run.source);
    let told = 0;
    analytics.subscribe(() => {
      told += 1;
    });
    await settle();
    expect(told).toBe(1);
    analytics.refreshFlags();
    await settle();
    expect(told).toBe(1);
    analytics.refreshFlags();
    await settle();
    expect(told).toBe(2);
  });
});

describe('which arm was served', () => {
  it('is settled by the first reading and does not move under somebody', async () => {
    const run = harness({
      answers: [
        answering({ 'shortlist.length': { enabled: true, variant: 'longer' } }),
        answering({ 'shortlist.length': { enabled: true, variant: 'as-it-is' } }),
      ],
    });
    const analytics = createAnalytics(run.source, [SHORTLIST]);
    analytics.subscribe(() => undefined);
    await settle();
    expect(analytics.armOf('shortlist.length')).toBe('longer');
    analytics.refreshFlags();
    await settle();
    expect(analytics.armOf('shortlist.length')).toBe('longer');
  });

  it('travels on every measurement as a property', async () => {
    const run = harness({
      answers: [answering({ 'shortlist.length': { enabled: true, variant: 'longer' } })],
    });
    const analytics = createAnalytics(run.source, [SHORTLIST]);
    analytics.subscribe(() => undefined);
    await settle();
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches[0]?.batch[0]?.properties['$feature/shortlist.length']).toBe('longer');
  });
});

describe('sending', () => {
  it('waits for company, then sends what it is holding', async () => {
    const run = harness();
    const analytics = createAnalytics(run.source);
    analytics.record(OPENED, AT);
    analytics.record({ name: 'job.answered', answer: 'done' }, AT);
    await settle();
    expect(run.batches).toEqual([]);
    run.fire();
    await settle();
    expect(run.batches).toHaveLength(1);
    expect(run.batches[0]?.api_key).toBe(CONFIGURED.key);
    expect(run.batches[0]?.batch.map((item) => item.event)).toEqual(['app.opened', 'job.answered']);
  });

  it('does not wait once a whole batch is held', async () => {
    const run = harness();
    const analytics = createAnalytics(run.source);
    for (let taken = 0; taken < MOST_IN_ONE_BATCH; taken += 1) analytics.record(OPENED, AT);
    await settle();
    expect(run.batches).toHaveLength(1);
    expect(run.batches[0]?.batch).toHaveLength(MOST_IN_ONE_BATCH);
  });

  it('keeps what it was holding where nothing came back', async () => {
    const run = harness({ outcomes: ['unreachable'] });
    const analytics = createAnalytics(run.source);
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches).toHaveLength(1);
    analytics.record({ name: 'setting.up.finished', flow: 'first-garden' }, AT);
    run.fire();
    await settle();
    expect(run.batches[1]?.batch.map((item) => item.event)).toEqual([
      'app.opened',
      'setting.up.finished',
    ]);
  });

  it('drops what it was holding where the service said no, and says why', async () => {
    const run = harness({ outcomes: ['refused'] });
    const analytics = createAnalytics(run.source);
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches[1]?.batch).toHaveLength(1);
    expect(run.reasons).toHaveLength(1);
  });

  it('drops everything where the device will not name itself, and says why', async () => {
    const run = harness({ installation: null });
    const analytics = createAnalytics(run.source);
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches).toEqual([]);
    expect(run.reasons).toHaveLength(1);
  });
});

describe('a phone that has been out of signal', () => {
  it('drops the oldest rather than holding a week of them', async () => {
    const run = harness();
    const analytics = createAnalytics(run.source);
    // More than the cap holds, taken before anything can be sent, which is a
    // phone in a dead spot from the moment it was opened.
    for (let taken = 0; taken < MOST_HELD + MOST_IN_ONE_BATCH; taken += 1) {
      analytics.record(OPENED, AT);
    }
    await settle();
    while (run.armed()) {
      run.fire();
      await settle();
    }
    const sent = run.batches.reduce((total, batch) => total + batch.batch.length, 0);
    expect(sent).toBe(MOST_HELD);
  });

  it('drains a backlog rather than waiting for the next measurement', async () => {
    const run = harness();
    const analytics = createAnalytics(run.source);
    for (let taken = 0; taken < MOST_IN_ONE_BATCH + 1; taken += 1) analytics.record(OPENED, AT);
    await settle();
    expect(run.batches).toHaveLength(1);
    expect(run.armed()).toBe(true);
    run.fire();
    await settle();
    expect(run.batches).toHaveLength(2);
    expect(run.batches[1]?.batch).toHaveLength(1);
  });

  it('waits for the next measurement where the send did not land at all', async () => {
    const run = harness({ outcomes: ['unreachable'] });
    const analytics = createAnalytics(run.source);
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches).toHaveLength(1);
    expect(run.armed()).toBe(false);
  });
});

describe('the switch', () => {
  it('stops the product measuring itself', async () => {
    const run = harness({ answers: [answering({ 'analytics.paused': { enabled: true } })] });
    const analytics = createAnalytics(run.source);
    analytics.subscribe(() => undefined);
    await settle();
    analytics.record(OPENED, AT);
    run.fire();
    await settle();
    expect(run.batches).toEqual([]);
  });
});
