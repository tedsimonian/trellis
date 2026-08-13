import { createAgentLayer } from '@trellis/agent';

import { loadEngineEnv } from '../env.js';
import { createPushSender } from '../notify/push.js';

import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { runSpacePass } from '../pipeline/pass.js';
import { createEngineClient } from '../supabase.js';

/**
 * The forecast-changed path, which is section 5.7 without waiting for morning.
 *
 * It runs the same pass the cron runs, over the same assembled context, against
 * whatever the forecast now says. There is no revalidation-only path and there
 * is deliberately no second copy of any rule: section 5.7's Thursday is its own
 * Monday with a different forecast in it, so a sowing window that has closed is
 * cancelled and a frost job is generated in the same pass, which is exactly what
 * that sequence diagram shows happening.
 *
 * The clock is read once here, for the same reason it is read once in the cron.
 */
export const forecastChanged = inngest.createFunction(
  { id: 'forecast-changed', name: 'Revalidate one space against a moved forecast' },
  { event: 'trellis/forecast.changed' },
  async ({ event, step }) => {
    // Memoised as a step of its own, so a retry of the pass below plans against
    // the instant the event was picked up rather than the instant it was retried.
    const at = await readClock(step);
    const client = createEngineClient();
    const agent = await createAgentLayer({ now: () => at });
    const push = createPushSender(loadEngineEnv().EXPO_ACCESS_TOKEN);
    const spaceId = event.data.garden_space_id;

    return step.run(`pass-${spaceId}`, async () => {
      const result = await runSpacePass(client, agent, push, spaceId, at);
      if (result === null) return { spaceId, found: false };
      return {
        spaceId,
        found: true,
        released: result.released.length,
        cancelled: result.cancelled.length,
        degraded: result.degradedReason,
        interrupt: result.interrupt?.kind ?? null,
      };
    });
  },
);
