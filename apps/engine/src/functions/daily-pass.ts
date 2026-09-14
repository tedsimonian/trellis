import { createAgentLayer } from '@trellis/agent';

import { loadEngineEnv } from '../env.js';
import { createPushSender } from '../notify/push.js';

import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { DAILY_PASS_LOCAL_HOUR, readLiveSpaces, spacesDueAt } from '../read/due.js';
import { runExpirySweep, runSpacePass } from '../pipeline/pass.js';
import { createEngineClient } from '../supabase.js';

export const dailyPass = inngest.createFunction(
  { id: 'daily-pass', name: 'Daily pass, per timezone bucket' },
  { cron: 'TZ=UTC 0 * * * *' },
  async ({ step }) => {
    // Inngest replays the handler per step, so a clock read outside a step would move each time.
    const at = await readClock(step);
    const client = createEngineClient();

    const due = await step.run('spaces-due-now', async () =>
      spacesDueAt(await readLiveSpaces(client), at, DAILY_PASS_LOCAL_HOUR).map((space) => space.id),
    );
    if (due.length === 0) return { at: at.toISOString(), spaces: 0 };

    const agent = await createAgentLayer({ now: () => at });
    const push = createPushSender(loadEngineEnv().EXPO_ACCESS_TOKEN);
    const passes = [];
    for (const spaceId of due) {
      await step.run(`expire-${spaceId}`, async () => {
        const swept = await runExpirySweep(client, spaceId, at);
        return { expired: swept.expired.length };
      });
      passes.push(
        await step.run(`pass-${spaceId}`, async () => {
          const result = await runSpacePass(client, agent, push, spaceId, at);
          if (result === null) {
            return { spaceId, released: 0, cancelled: 0, degraded: null, interrupt: null };
          }
          return {
            spaceId,
            released: result.released.length,
            cancelled: result.cancelled.length,
            degraded: result.degradedReason,
            interrupt: result.interrupt?.kind ?? null,
          };
        }),
      );
    }
    return { at: at.toISOString(), spaces: due.length, passes };
  },
);
