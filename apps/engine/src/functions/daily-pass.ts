import { readClock } from '../clock.js';
import { engineDependencies } from '../dependencies.js';
import { inngest } from '../inngest.js';
import { keepGoingThrough } from '../keep-going.js';
import { HOURLY_IN_UTC } from '../schedules.js';
import { DAILY_PASS_LOCAL_HOUR, readLiveSpaces } from '../read/due.js';
import { runExpirySweep } from '../pipeline/expiry-sweep.js';
import { runSpacePass } from '../pipeline/pass.js';
import type { CropFault } from '../read/space.js';
import { dueAt } from '../timezone.js';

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

/**
 * Fails the run once every space is done, and is called outside every step. Thrown inside a step,
 * it would make Inngest rerun that space's work and strand every space later in the loop.
 */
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

function failOnFailedSpaces(failed: readonly string[], total: number): void {
  if (failed.length === 0) return;
  throw new Error(
    [
      `Gardens that failed in this pass: ${failed.length} of ${total}. Every other garden was done.`,
      ...failed,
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
      interrupt: null,
      skipped: [] as readonly CropFault[],
    };
  }
  return {
    spaceId,
    released: result.released.length,
    cancelled: result.cancelled.length,
    interrupt: result.interrupt?.kind ?? null,
    skipped: result.skipped,
  };
}

export const dailyPass = inngest.createFunction(
  {
    id: 'daily-pass',
    name: 'Daily pass, per timezone bucket',
    triggers: [{ cron: HOURLY_IN_UTC }],
  },
  async ({ step }) => {
    const at = await readClock(step);
    const { client, push, settings } = engineDependencies();

    const due = await step.run('spaces-due-now', async () =>
      dueAt(await readLiveSpaces(client), at, DAILY_PASS_LOCAL_HOUR).map((space) => space.id),
    );
    if (due.length === 0) return { at: at.toISOString(), spaces: 0 };

    const { done: passes, failed } = await keepGoingThrough(
      due,
      (spaceId) => spaceId,
      async (spaceId) => {
        await step.run(`expire-${spaceId}`, async () => {
          const swept = await runExpirySweep(client, spaceId, at);
          return { expired: swept.expired.length, filed: swept.filed.length };
        });
        return step.run(`pass-${spaceId}`, async () => {
          return passSummary(spaceId, await runSpacePass({ client, push, settings, spaceId, at }));
        });
      },
    );
    failOnFailedSpaces(failed, due.length);
    failOnSkippedCrops(passes);
    return { at: at.toISOString(), spaces: due.length, passes };
  },
);
