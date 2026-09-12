import {
  NOTIFICATION_CHANNEL_VALUES,
  NOTIFICATION_KIND_BY_CHANNEL,
  NOTIFICATION_KIND_VALUES,
  type NotificationAnswers,
  type NotificationChannel,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { EngineClient } from '../supabase.js';
import { deliver } from './deliver.js';
import type { Notification } from './message.js';
import type { PushOutcome } from './push.js';

/**
 * What a gardener switching a kind off really costs the sender.
 *
 * `deliver` is the one place every message this product sends passes through,
 * and the captain's playtest of 11 September 2026 asked for every one of them
 * to be adjustable. `isWantedBy` in `deliver.test.ts` beside this answers the
 * question and this answers what is done with the answer, which is a different
 * claim: a predicate that reads `false` and a caller that goes on sending
 * anyway is the defect the playtest found, restated one layer down.
 *
 * So nothing here asserts about a predicate. Each case runs the real `deliver`
 * over a gardener who has a handset and a whole day's budget standing, so the
 * answer is the only thing that can stop a message, and then reads what left
 * the building: whether the push service was called at all, and whether
 * `record_notification` claimed the send. Both are side effects rather than
 * return values, and both are what a gardener would notice.
 *
 * A stub client rather than the in-process PostgreSQL `garden-round-trip.ts`
 * uses, because the claim being made is about a call that must **not** happen:
 * a database can show a ledger row that is absent and cannot show that nothing
 * asked it for one, and a budget the sender never claimed and one it claimed
 * and then failed to spend leave the same empty table. That the stored answer
 * really reaches this function is the round trip's own case, over the real
 * migrations.
 */

/** The gardener every case here is about. */
const GARDENER = '7f1c0a52-9d3e-4b61-8a24-6c5e0f93b7d1';

/** Their own zone, so an instant becomes an hour of their day. */
const ZONE = 'America/Chicago';

/**
 * Noon in Chicago, which is outside quiet hours.
 *
 * Every case is run here so that quiet hours, which is the gate in front of
 * this one, can never be what a refusal is really about: a digest held back at
 * two in the morning would answer `quiet-hours` and look like a gardener's
 * answer being honoured.
 */
const MIDDLE_OF_THE_DAY = new Date('2027-04-16T17:00:00Z');

/** The one address this gardener has. */
const HANDSET = 'ExponentPushToken[a-real-looking-address]';

/** What the push service answers when it accepted the message for the handset. */
const ACCEPTED: PushOutcome = { accepted: 1, deadTokens: [], failures: [] };

/** What the sender did, which is the whole of what these cases read. */
interface Recorded {
  /** Every message handed to the push service, in order. */
  readonly pushed: Notification[];
  /** Every database function called by name, in order. */
  readonly called: string[];
  /** Every table read or written by name, in order. */
  readonly reached: string[];
}

/**
 * A client that hands back one handset and grants every claim.
 *
 * The generous answers are the point: the gardener has an address and the day's
 * budget is untouched, so a message that does not arrive was stopped by the
 * gardener's own answer and by nothing else.
 *
 * @param recorded - Where the calls are written down.
 * @returns A client `deliver` can be run against.
 */
function clientThatSaysYes(recorded: Recorded): EngineClient {
  const rows = [{ token: HANDSET }];
  const builder = {
    select: () => builder,
    delete: () => builder,
    eq: () => builder,
    in: () => builder,
    order: () => builder,
    then: <TResult>(resolve: (answer: { data: unknown; error: null }) => TResult): TResult =>
      resolve({ data: rows, error: null }),
  };
  return {
    from: (table: string) => {
      recorded.reached.push(table);
      return builder;
    },
    rpc: (name: string) => {
      recorded.called.push(name);
      return Promise.resolve({ data: true, error: null });
    },
  } as unknown as EngineClient;
}

/** One composed message on one channel, already decided and worded. */
function messageOn(channel: NotificationChannel): Notification {
  return {
    channel,
    title: 'Frost tonight',
    body: 'Cover the tomato in the one raised bed.',
    taskIds: [],
    gardenSpaceId: null,
  };
}

/**
 * Runs the real `deliver` for a gardener holding these answers.
 *
 * @param channel - Which channel the message is on.
 * @param answers - What the gardener has said about each kind.
 * @returns What happened, and what the sender did while it happened.
 */
async function send(
  channel: NotificationChannel,
  answers: NotificationAnswers,
): Promise<{ readonly outcome: string; readonly recorded: Recorded }> {
  const recorded: Recorded = { pushed: [], called: [], reached: [] };
  const push = async (message: Notification): Promise<PushOutcome> => {
    recorded.pushed.push(message);
    return Promise.resolve(ACCEPTED);
  };
  const outcome = await deliver(
    clientThatSaysYes(recorded),
    push,
    messageOn(channel),
    { profileId: GARDENER, timeZone: ZONE, answers },
    MIDDLE_OF_THE_DAY,
  );
  return { outcome: outcome.kind, recorded };
}

/** The answer that switches one kind off, whichever kind a channel carries. */
function switchedOff(channel: NotificationChannel): NotificationAnswers {
  return { [NOTIFICATION_KIND_BY_CHANNEL[channel]]: false };
}

describe('a kind the gardener switched off', () => {
  it.each([...NOTIFICATION_CHANNEL_VALUES])(
    'sends nothing at all on %s, with no exception for any channel',
    async (channel) => {
      const { outcome, recorded } = await send(channel, switchedOff(channel));

      expect(outcome).toBe('not-wanted');
      // The whole claim, and it is about what did not happen: no request left
      // the building for a message the gardener said they did not want.
      expect(recorded.pushed).toStrictEqual([]);
    },
  );

  it.each([...NOTIFICATION_CHANNEL_VALUES])(
    'claims no send on %s, so nothing is written down as delivered',
    async (channel) => {
      const { recorded } = await send(channel, switchedOff(channel));

      // `record_notification` is the ledger write and the budget claim at once.
      // A refusal that still claimed would spend a day's budget on a message
      // nobody received, and would leave `task_notifications` saying the
      // gardener was told something they were not.
      expect(recorded.called).toStrictEqual([]);
      // And the address is never even read, because there is nothing to address.
      expect(recorded.reached).toStrictEqual([]);
    },
  );

  it('is the frost warning too, which is the one nothing could stop before', async () => {
    const { outcome, recorded } = await send('frost.interrupt', { frost_warning: false });

    expect(outcome).toBe('not-wanted');
    expect(recorded.pushed).toStrictEqual([]);
    expect(recorded.called).toStrictEqual([]);
  });

  it('is answered one kind at a time, so switching one off leaves the others alone', async () => {
    // The frost warning off has to leave the morning message arriving, or the
    // view is one switch drawn twice rather than an answer per kind.
    const { outcome, recorded } = await send('digest.active', { frost_warning: false });

    expect(outcome).toBe('sent');
    expect(recorded.pushed.map((message) => message.channel)).toStrictEqual(['digest.active']);
  });
});

describe('a kind the gardener has not answered', () => {
  it.each([...NOTIFICATION_CHANNEL_VALUES])(
    'arrives on %s, because an absent answer is the kind own opening position',
    async (channel) => {
      // Every kind in the catalogue opens on, which is the posture the product
      // already had. So an account nobody has answered for behaves exactly as
      // it did before any of this existed, and each of these cases is also the
      // control the refusals above are read against.
      const { outcome, recorded } = await send(channel, {});

      expect(outcome).toBe('sent');
      expect(recorded.pushed.map((message) => message.channel)).toStrictEqual([channel]);
      expect(recorded.called).toStrictEqual(['record_notification']);
    },
  );

  it('arrives again once the gardener turns it back on', async () => {
    // A press is not one-way: a gardener who switched the frost warning off in
    // the evening and back on in the morning is owed that night's warning.
    const { outcome, recorded } = await send('frost.interrupt', { frost_warning: true });

    expect(outcome).toBe('sent');
    expect(recorded.pushed.map((message) => message.channel)).toStrictEqual(['frost.interrupt']);
  });
});

describe('the vocabulary the gate is built on', () => {
  it('gives every kind a channel that carries it, so none is unstoppable by omission', () => {
    // The gate reads `NOTIFICATION_KIND_BY_CHANNEL`, which is total over the
    // channels, so a channel cannot be sent without naming the switch that
    // stops it. This is the other direction: a kind no channel carries would be
    // a row on the settings view that turns nothing off, which reads to a
    // gardener exactly like the defect the playtest found.
    const carried = new Set(Object.values(NOTIFICATION_KIND_BY_CHANNEL));

    expect([...NOTIFICATION_KIND_VALUES].filter((kind) => !carried.has(kind))).toStrictEqual([]);
  });
});
