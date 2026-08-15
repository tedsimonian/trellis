import { describe, expect, it } from 'vitest';

import { cardStatus, statusKicker } from '../day/card';
import { buildDay } from '../day/day';
import { METRIC } from '../day/season.test-helper';
import {
  HARNESS_CLOCK,
  HARNESS_TODAY,
  STATUS_KEYS,
  STATUS_KICKERS,
  statusSeason,
} from './harness-garden';

/**
 * The six status gardens, proved to be under the six statuses they are named
 * for.
 *
 * The visual harness photographs one of these per status and waits for the
 * kicker before the shutter. A fixture whose window drifted off its own status
 * would cost a whole capture run to discover, so the windows are held here
 * instead: the real `buildDay` builds the day, the real `cardStatus` decides
 * what the card is under, and the real `statusKicker` writes the words.
 *
 * It is also what lets `tools/visual-harness/src/surfaces.test.ts` recognise
 * four lines the product composes at run time, because the strings it searches
 * for are the ones asserted here.
 */

/** The one card each fixture puts on the day. */
function cardOf(status: (typeof STATUS_KEYS)[number]) {
  const day = buildDay(statusSeason(status), HARNESS_TODAY, HARNESS_CLOCK, METRIC);
  const task = day?.tasks[0];
  if (task === undefined) throw new Error(`The ${status} fixture released no job.`);
  return task;
}

describe('the status fixtures the harness photographs', () => {
  it.each(STATUS_KEYS)('puts one job on the day, in the %s status', (status) => {
    const task = cardOf(status);

    expect(cardStatus(task, HARNESS_CLOCK)).toBe(status);
  });

  it.each(STATUS_KEYS)('says over it what the harness waits for, on %s', (status) => {
    const task = cardOf(status);

    expect(statusKicker(task, HARNESS_CLOCK).phrase).toBe(STATUS_KICKERS[status]);
  });

  it('gives the six six different sentences, so no run can photograph the wrong one', () => {
    expect(new Set(Object.values(STATUS_KICKERS)).size).toBe(STATUS_KEYS.length);
  });
});
