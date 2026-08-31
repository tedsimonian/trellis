import { describe, expect, it } from 'vitest';

import { QUOTED_ARMS } from './arms.js';
import { SIMULATOR_FIGURES } from './generated/simulator-figures.js';
import { measureArm, readWorld } from './measure.js';

/**
 * That an arm gives the same answer twice.
 *
 * The gate rests on it entirely: every input is committed and every decision the
 * scripted gardener makes comes off the arm's own seed, so a figure that moved
 * moved because the engine did. An arm that was not reproducible would turn this
 * gate into a flake, and the honest answer to that would be to say so rather
 * than to widen the check with a tolerance.
 *
 * One arm rather than fifteen, because a whole season is a real walk and the
 * property being proved is a property of the walk rather than of any fixture.
 * The other fourteen are re-run by `pnpm figures:check` on every branch.
 */
describe('a quoted arm', () => {
  it('gives the same reading twice', async () => {
    const arm = QUOTED_ARMS[0];
    if (arm === undefined) throw new Error('No arms are declared.');
    const world = await readWorld([arm]);
    const first = await measureArm(arm, world);
    const second = await measureArm(arm, world);
    expect(second).toStrictEqual(first);
  });

  it('reads as the committed golden file records it', async () => {
    const arm = QUOTED_ARMS[0];
    if (arm === undefined) throw new Error('No arms are declared.');
    const recorded = SIMULATOR_FIGURES.find((run) => run.id === arm.id);
    const measured = await measureArm(arm, await readWorld([arm]));
    for (const [figure, value] of Object.entries(recorded?.ledger ?? {})) {
      // The golden file writes a nought in for a cited figure the run went
      // silent about, which is a claim rather than a count, so a key the run
      // does not carry is only wrong when the file says it carried something.
      expect({ figure, value: measured[figure] ?? 0 }).toStrictEqual({ figure, value });
    }
  });
});
