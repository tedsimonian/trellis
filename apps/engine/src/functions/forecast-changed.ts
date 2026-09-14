import { createAgentLayer } from '@trellis/agent';

import { loadEngineEnv } from '../env.js';
import { createPushSender } from '../notify/push.js';

import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { runSpacePass } from '../pipeline/pass.js';
import { createEngineClient } from '../supabase.js';

export const forecastChanged = inngest.createFunction(
  { id: 'forecast-changed', name: 'Revalidate one space against a moved forecast' },
  { event: 'trellis/forecast.changed' },
  async ({ event, step }) => {
    // Inngest replays the handler per step, so a clock read outside a step would move each time.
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
