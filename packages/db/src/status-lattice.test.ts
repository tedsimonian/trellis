import { statusChangeVerdict, type StatusActor, type TaskStatus } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { createProbeDatabase } from './probes.js';

/**
 * Every task status, including the one the MVP never writes.
 *
 * `pending` is in here on purpose. It is reserved and unused per plan section
 * 4.9, and a rule that is only ever tested over the values it expects is a rule
 * that has not been tested at all: the day something writes `pending` the two
 * implementations have to still agree about refusing it.
 */
const STATUSES: readonly TaskStatus[] = [
  'pending',
  'released',
  'completed',
  'cancelled',
  'expired',
];

/** Every actor, for the same reason. */
const ACTORS: readonly StatusActor[] = ['user', 'engine', 'agent', 'curator', 'system'];

describe('the status lattice', () => {
  it('agrees between TypeScript and SQL for every from, to and actor', async () => {
    // The same risk `window-state.test.ts` covers, at a place where the cost of
    // drift is higher. The phone decides locally what its outbox still owes and
    // what a refusal means, and the database is the thing that actually
    // enforces the rule. If the two disagree the app tells a gardener their
    // answer landed when it did not, or holds one for ever that already had.
    const database = await createProbeDatabase();
    try {
      for (const from of STATUSES) {
        for (const to of STATUSES) {
          for (const actor of ACTORS) {
            const result = await database.query<{ verdict: string }>(
              `SELECT trellis_status_change($1::task_status, $2::task_status, $3::status_actor) AS verdict`,
              [from, to, actor],
            );
            expect(result.rows[0]?.verdict, `${from} -> ${to} as ${actor}`).toBe(
              statusChangeVerdict(from, to, actor),
            );
          }
        }
      }
    } finally {
      await database.close();
    }
  });

  it('lets the gardener overturn what the engine assumed, and nobody else', () => {
    // The one row of the lattice that comes from the vision rather than from
    // engineering, stated on its own so a change to it is a change to a test
    // that says why.
    expect(statusChangeVerdict('cancelled', 'completed', 'user')).toBe('change');
    expect(statusChangeVerdict('expired', 'completed', 'user')).toBe('change');
    expect(statusChangeVerdict('cancelled', 'completed', 'engine')).toBe('refused');
    expect(statusChangeVerdict('expired', 'completed', 'engine')).toBe('refused');
  });

  it('treats a retried send as a repeat rather than a failure', () => {
    // What a phone that was out of signal does when it reconnects, and the
    // reason the verdict is three-valued.
    expect(statusChangeVerdict('completed', 'completed', 'user')).toBe('repeat');
    expect(statusChangeVerdict('expired', 'expired', 'engine')).toBe('repeat');
  });
});
