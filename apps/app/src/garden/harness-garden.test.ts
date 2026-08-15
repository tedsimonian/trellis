import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cardStatus, statusKicker } from '../day/card';
import { dayBounds } from '../day/calendar';
import { buildDay } from '../day/day';
import { METRIC } from '../day/season.test-helper';
import {
  HARNESS_TODAY,
  STATUS_KEYS,
  STATUS_KICKERS,
  statusSeason,
  type StatusFixture,
} from './harness-garden';

/**
 * The six status gardens, proved to be under the six statuses they are named
 * for, at every hour of the day the harness photographs.
 *
 * The visual harness photographs one of these per status and waits for the
 * kicker before the shutter. A fixture whose window drifted off its own status
 * would cost a whole capture run to discover, so the windows are held here
 * instead: the real `buildDay` builds the day, the real `cardStatus` decides
 * what the card is under, and the real `statusKicker` writes the words.
 *
 * **The sweep is the point of this file.** The day the app draws is not read at
 * the fixture's own clock: `dayScreen` shows the last day the season reaches and
 * reads it at the time of day it is now, so the instant behind a picture is
 * whatever hour the capture ran at. The late fixture was written against a noon
 * clock and photographed at half past one in the morning, which drew a card
 * that was still open, and the run waited its whole ten minutes out for a
 * sentence the app was never going to say. So each fixture is checked across the
 * whole day rather than at one instant of it.
 *
 * It is also what lets `tools/visual-harness/src/surfaces.test.ts` recognise
 * four lines the product composes at run time, because the strings it searches
 * for are the ones asserted here.
 */

/** Hours in a day, which is how many instants the sweep visits. */
const HOURS_IN_A_DAY = 24;

/** Milliseconds in an hour, for stepping the sweep across the day. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * How far into the day the sweep starts, in milliseconds.
 *
 * A late card is the one status that cannot hold for the whole day: its window
 * has to touch the day to reach it at all and has to have closed for it to be
 * late, so there is always a sliver at the top of the day before it closes.
 * `STATUS_JOBS` closes it a millisecond in, which makes that sliver the smallest
 * it can be, and the sweep starts on the first instant past it. Past and not on
 * it: `taskWindowState` calls a window overdue only once the instant is beyond
 * its end, so the closing millisecond itself is still open.
 */
const SWEEP_STARTS_MS = 2;

/** Every instant of the day the harness could draw a picture at. */
function everyHourOfTheDay(): readonly Date[] {
  const bounds = dayBounds(HARNESS_TODAY);
  if (bounds === null) throw new Error(`${HARNESS_TODAY} is not a date.`);
  const start = bounds.from.getTime();
  const hours = Array.from(
    { length: HOURS_IN_A_DAY },
    (_unused, hour) => new Date(start + hour * MILLISECONDS_PER_HOUR + SWEEP_STARTS_MS),
  );
  return [...hours, new Date(bounds.to.getTime() - 1)];
}

/** The one card a fixture puts on the day, read at one instant of it. */
function cardOf(status: StatusFixture, at: Date): Task {
  const day = buildDay(statusSeason(status), HARNESS_TODAY, at, METRIC);
  const task = day?.tasks[0];
  if (task === undefined)
    throw new Error(`The ${status} fixture released no job at ${at.toISOString()}.`);
  return task;
}

describe('the status fixtures the harness photographs', () => {
  it.each(STATUS_KEYS)(
    'stays under the %s status all day, whatever hour the shutter goes',
    (status) => {
      const drawn = everyHourOfTheDay().map((at) => cardStatus(cardOf(status, at), at));

      expect(new Set(drawn)).toEqual(new Set([status]));
    },
  );

  it.each(STATUS_KEYS)('says over it what the harness waits for, all day, on %s', (status) => {
    const said = everyHourOfTheDay().map((at) => statusKicker(cardOf(status, at), at).phrase);

    expect(new Set(said)).toEqual(new Set([STATUS_KICKERS[status]]));
  });

  it('gives the six six different sentences, so no run can photograph the wrong one', () => {
    expect(new Set(Object.values(STATUS_KICKERS)).size).toBe(STATUS_KEYS.length);
  });
});
