import {
  APPROACHING_WINDOW_HOURS,
  taskWindowState,
  type TaskStatus,
  type WindowBearing,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { createProbeDatabase } from './probes.js';

/** Milliseconds in one hour. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** The window every case is evaluated against. */
const WINDOW_START = new Date('2027-04-15T05:00:00Z');
const WINDOW_END = new Date('2027-04-29T17:00:00Z');

/**
 * The clock values that exercise every branch of the window-state function.
 *
 * One before the window, one well inside it, one inside the approaching band,
 * one past the end. These are supplied rather than derived from `now()`,
 * because the whole point of the function is that it takes the time as a
 * parameter.
 */
const CLOCK_VALUES: readonly Date[] = [
  new Date(WINDOW_START.getTime() - 48 * MILLISECONDS_PER_HOUR),
  new Date(WINDOW_START.getTime() + 24 * MILLISECONDS_PER_HOUR),
  new Date(WINDOW_END.getTime() - (APPROACHING_WINDOW_HOURS - 1) * MILLISECONDS_PER_HOUR),
  new Date(WINDOW_END.getTime() + MILLISECONDS_PER_HOUR),
];

const STATUSES: readonly TaskStatus[] = ['released', 'completed', 'cancelled', 'expired'];

describe('the window state function', () => {
  it('agrees between TypeScript and SQL at every clock value and status', async () => {
    // The SQL function and the TypeScript function are the same rule written
    // twice, which is a real risk. This test is what keeps them honest: the
    // view is a thin wrapper that passes `now()`, and if the two ever disagree
    // the app and the database would show a user different things about the
    // same task.
    const database = await createProbeDatabase();
    try {
      for (const status of STATUSES) {
        for (const at of CLOCK_VALUES) {
          const task: WindowBearing = {
            status,
            window_start: WINDOW_START,
            window_end: WINDOW_END,
          };
          const result = await database.query<{ state: string }>(
            `SELECT trellis_task_window_state($1::task_status, $2::timestamptz, $3::timestamptz, $4::timestamptz) AS state`,
            [status, WINDOW_START.toISOString(), WINDOW_END.toISOString(), at.toISOString()],
          );
          expect(result.rows[0]?.state, `${status} at ${at.toISOString()}`).toBe(
            taskWindowState(task, at),
          );
        }
      }
    } finally {
      await database.close();
    }
  });
});
