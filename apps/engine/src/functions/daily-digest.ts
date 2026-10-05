import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { composeDigest } from '../notify/digest.js';
import { deliver, type DeliveryOutcome } from '../notify/deliver.js';
import { createPushSender } from '../notify/push.js';
import { readJobGrounds, readPhoneAnswers } from '../read/answers.js';
import { readDigestSubscribers, subscribersDueAt, type DigestSubscriber } from '../read/reach.js';
import { readOwnedSpaceIds } from '../read/space.js';
import { readOpenTasksAcross } from '../read/tasks.js';
import { createEngineClient, type EngineClient } from '../supabase.js';
import { loadEngineEnv } from '../env.js';
import type { PushSender } from '../notify/push.js';

interface DigestReport {
  readonly profileId: string;
  readonly outcome: DeliveryOutcome['kind'] | 'no-garden';
  readonly channel: string | null;
}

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
    answers: await readPhoneAnswers(client, spaceIds, tasks),
    grounds: await readJobGrounds(client, spaceIds),
    at,
    timeZone: subscriber.timeZone,
    units: subscriber.units,
    dateOrder: subscriber.dateOrder,
  });
  const outcome = await deliver(
    client,
    push,
    message,
    {
      profileId: subscriber.profileId,
      timeZone: subscriber.timeZone,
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
    // Inngest replays the handler per step, so a clock read outside a step would move each time.
    const at = await readClock(step);
    const client = createEngineClient();

    const due = await step.run('gardeners-due-now', async () =>
      subscribersDueAt(await readDigestSubscribers(client), at),
    );
    if (due.length === 0) return { at: at.toISOString(), gardeners: 0 };

    const push = createPushSender(loadEngineEnv().EXPO_ACCESS_TOKEN);
    const reports = [];
    for (const subscriber of due) {
      // Inngest retries a failed step on its own, so one refused address costs one gardener.
      reports.push(
        await step.run(`digest-${subscriber.profileId}`, async () =>
          digestFor(client, push, subscriber, at),
        ),
      );
    }
    return { at: at.toISOString(), gardeners: due.length, reports };
  },
);
