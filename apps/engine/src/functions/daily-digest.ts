import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { composeDigest } from '../notify/digest.js';
import { deliver, type DeliveryOutcome } from '../notify/deliver.js';
import { createPushSender } from '../notify/push.js';
import { readDigestSubscribers, subscribersDueAt, type DigestSubscriber } from '../read/reach.js';
import { readOwnedSpaceIds } from '../read/space.js';
import { readOpenTasksAcross } from '../read/tasks.js';
import { createEngineClient, type EngineClient } from '../supabase.js';
import { loadEngineEnv } from '../env.js';
import type { PushSender } from '../notify/push.js';

/**
 * The daily message, one gardener at a time.
 *
 * A second hourly cron rather than a branch inside the pass, because the two
 * are on different clocks and about different things. The pass runs at five in
 * the garden's own morning, and it is about a bed; the message goes at an hour
 * of the gardener's own morning, and it is about them. Plan section 12.5 shows
 * both in one table for the captain's Minneapolis garden, generating at 05:00
 * local and speaking at 07:00 local, which is 19:00 and 21:00 in Seoul.
 *
 * One cron for every timezone rather than one per timezone, for the reason the
 * pass gives: forty crons have to be kept in step with a list of timezones
 * nobody maintains.
 *
 * There is no second scheduled notification anywhere in this product and there
 * must not be. No per-task reminders, no closing-window warnings and no overdue
 * nag: an overdue job rides this message, once a day, in the same voice as
 * everything else.
 *
 * **This cron is stood down in preview**, and registered in every environment
 * that is not named, today production and a developer's own machine. It is
 * built and exported exactly as it was, and a stood down deployment simply does
 * not register it. `../schedules.ts` says why, and why production stopped being
 * one of them on 31 August 2026.
 */

/**
 * What the cron reports for one gardener, which is what an operator reads.
 *
 * `no-garden` is the one outcome that is not a delivery outcome, because it is
 * decided before there is a message to deliver.
 */
interface DigestReport {
  readonly profileId: string;
  readonly outcome: DeliveryOutcome['kind'] | 'no-garden';
  /** Which channel it would have gone on, or null where nothing was composed. */
  readonly channel: string | null;
}

/**
 * Composes and delivers one gardener's message.
 *
 * A gardener with no live space gets nothing at all. "Nothing to do today" is a
 * statement about a garden, and somebody who has signed in and not yet made one
 * has no garden for it to be about; the quiet digest exists to prove the system
 * is watching something, not to prove it is running.
 */
async function digestFor(
  client: EngineClient,
  push: PushSender,
  subscriber: DigestSubscriber,
  at: Date,
): Promise<DigestReport> {
  const spaceIds = await readOwnedSpaceIds(client, subscriber.profileId);
  if (spaceIds.length === 0) {
    return { profileId: subscriber.profileId, outcome: 'no-garden', channel: null };
  }

  const tasks = await readOpenTasksAcross(client, spaceIds);
  const message = composeDigest({
    tasks,
    at,
    timeZone: subscriber.timeZone,
    // The scale this gardener reads their numbers in, off their own account
    // row. `readDigestSubscribers` has read the pair since 22 August 2026 and
    // nothing consumed it until now; see `DigestInput.units`.
    units: subscriber.units,
  });
  const outcome = await deliver(
    client,
    push,
    message,
    {
      profileId: subscriber.profileId,
      timeZone: subscriber.timeZone,
      // Read with the profile row rather than asked for again here, and the
      // reason `deliver` is still given them is that it is the one gate every
      // message passes through. `readDigestSubscribers` has already dropped a
      // gardener who does not want the daily message, so this cannot refuse one
      // that reached here; it is what keeps the gate total rather than
      // duplicated.
      answers: subscriber.answers,
    },
    at,
  );
  return { profileId: subscriber.profileId, outcome: outcome.kind, channel: message.channel };
}

export const dailyDigest = inngest.createFunction(
  { id: 'daily-digest', name: 'The daily message, per gardener' },
  { cron: 'TZ=UTC 0 * * * *' },
  async ({ step }) => {
    // The one clock read in this function, memoised as a step of its own so
    // every gardener in this hour's bucket is spoken to about the same instant.
    // See `clock.ts`.
    const at = await readClock(step);
    const client = createEngineClient();

    const due = await step.run('gardeners-due-now', async () =>
      subscribersDueAt(await readDigestSubscribers(client), at),
    );
    if (due.length === 0) return { at: at.toISOString(), gardeners: 0 };

    const push = createPushSender(loadEngineEnv().EXPO_ACCESS_TOKEN);
    const reports = [];
    for (const subscriber of due) {
      // One step per gardener, so a push service that refuses one address does
      // not cost everybody else their morning.
      reports.push(
        await step.run(`digest-${subscriber.profileId}`, async () =>
          digestFor(client, push, subscriber, at),
        ),
      );
    }
    return { at: at.toISOString(), gardeners: due.length, reports };
  },
);
