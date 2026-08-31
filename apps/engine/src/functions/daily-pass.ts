import { createAgentLayer } from '@trellis/agent';

import { loadEngineEnv } from '../env.js';
import { createPushSender } from '../notify/push.js';

import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { DAILY_PASS_LOCAL_HOUR, readLiveSpaces, spacesDueAt } from '../read/due.js';
import { runExpirySweep, runSpacePass } from '../pipeline/pass.js';
import { createEngineClient } from '../supabase.js';

/**
 * The daily pass, one timezone bucket at a time.
 *
 * The cron fires every hour and the bucket decides which gardens it is for, so
 * a garden gets exactly one pass a day, at five in its own morning. Running one
 * cron per timezone instead would be forty crons that have to be kept in step
 * with a list of timezones nobody maintains.
 *
 * The wall clock is read once, here at the edge, and injected into everything
 * below. That single indirection is what makes a pass replayable, and it is the
 * reason season replay was built before this slice rather than after it.
 *
 * **This cron is stood down in preview**, and registered in every environment
 * that is not named, today production and a developer's own machine. It is
 * built and exported exactly as it was, and a stood down deployment simply does
 * not register it. `../schedules.ts` says why, and why production stopped being
 * one of them on 31 August 2026.
 */
export const dailyPass = inngest.createFunction(
  { id: 'daily-pass', name: 'Daily pass, per timezone bucket' },
  { cron: 'TZ=UTC 0 * * * *' },
  async ({ step }) => {
    // The one clock read in this function, memoised as a step of its own so
    // every later step replays against the same instant. See `clock.ts`.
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
      // The sweep first, so a window that closed overnight is settled before the
      // pass counts what is open against the space's own ceiling.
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
