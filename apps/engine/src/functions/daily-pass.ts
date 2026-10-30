import { createAgentLayer } from '@trellis/agent';

import { loadEngineEnv } from '../env.js';
import { createPushSender } from '../notify/push.js';

import { readClock } from '../clock.js';
import { inngest } from '../inngest.js';
import { DAILY_PASS_LOCAL_HOUR, readLiveSpaces, spacesDueAt } from '../read/due.js';
import { runExpirySweep, runSpacePass } from '../pipeline/pass.js';
import type { CropFault } from '../read/space.js';
import { createEngineClient } from '../supabase.js';

interface SkippedInSpace {
  readonly spaceId: string;
  readonly skipped: readonly CropFault[];
}

function faultLine(fault: CropFault): string {
  return `${fault.slug} (${fault.field}): ${fault.error}`;
}

function countGarden(gardens: Map<string, Set<string>>, line: string, spaceId: string): void {
  const seen = gardens.get(line);
  if (seen === undefined) gardens.set(line, new Set([spaceId]));
  else seen.add(spaceId);
}

function gardensByFault(
  passes: readonly SkippedInSpace[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const gardens = new Map<string, Set<string>>();
  for (const pass of passes) {
    for (const fault of pass.skipped) countGarden(gardens, faultLine(fault), pass.spaceId);
  }
  return gardens;
}

function countSkippedCrops(passes: readonly SkippedInSpace[]): number {
  return new Set(passes.flatMap((pass) => pass.skipped.map((fault) => fault.slug))).size;
}

function failOnSkippedCrops(passes: readonly SkippedInSpace[]): void {
  const gardens = gardensByFault(passes);
  if (gardens.size === 0) return;
  const lines = [...gardens].map(([line, spaces]) => `${line} — gardens affected: ${spaces.size}`);
  throw new Error(
    [
      `Crop records skipped in this pass: ${countSkippedCrops(passes)}. Every other crop and garden was done.`,
      ...lines,
    ].join('\n'),
  );
}

interface SpaceFailure {
  readonly spaceId: string;
  readonly message: string;
}

async function keepGoingAfterFailure(
  spaceId: string,
  failed: SpaceFailure[],
  work: () => Promise<void>,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    failed.push({ spaceId, message: error instanceof Error ? error.message : String(error) });
  }
}

function failOnFailedSpaces(failed: readonly SpaceFailure[], total: number): void {
  if (failed.length === 0) return;
  const lines = failed.map((failure) => `${failure.spaceId}: ${failure.message}`);
  throw new Error(
    [
      `Gardens that failed in this pass: ${failed.length} of ${total}. Every other garden was done.`,
      ...lines,
    ].join('\n'),
  );
}

type SpacePass = NonNullable<Awaited<ReturnType<typeof runSpacePass>>>;

function passSummary(spaceId: string, result: SpacePass | null) {
  if (result === null) {
    return {
      spaceId,
      released: 0,
      cancelled: 0,
      degraded: null,
      interrupt: null,
      skipped: [] as readonly CropFault[],
    };
  }
  return {
    spaceId,
    released: result.released.length,
    cancelled: result.cancelled.length,
    degraded: result.degradedReason,
    interrupt: result.interrupt?.kind ?? null,
    skipped: result.skipped,
  };
}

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
    const passes: ReturnType<typeof passSummary>[] = [];
    const failed: SpaceFailure[] = [];
    for (const spaceId of due) {
      await keepGoingAfterFailure(spaceId, failed, async () => {
        await step.run(`expire-${spaceId}`, async () => {
          const swept = await runExpirySweep(client, spaceId, at);
          return { expired: swept.expired.length, filed: swept.filed.length };
        });
        passes.push(
          await step.run(`pass-${spaceId}`, async () => {
            return passSummary(spaceId, await runSpacePass(client, agent, push, spaceId, at));
          }),
        );
      });
    }
    failOnFailedSpaces(failed, due.length);
    // Why a skipped crop fails the run here and not inside a step: decisions/0001.
    failOnSkippedCrops(passes);
    return { at: at.toISOString(), spaces: due.length, passes };
  },
);
