import { afterAll, describe, expect, it, vi } from 'vitest';

import { needOf } from '../garden/attention';
import { statusKicker } from './card';
import { completionPicker } from './completion';
import { WINDOW_CLOSED } from './copy';
import { taskOf } from './season.test-helper';
import { windowBar } from './window';

/**
 * The last day a job can be done on, read from a phone standing anywhere.
 *
 * Turning a window's end instant into a weekday is a timezone question before it
 * is an arithmetic one. The engine places every window on a UTC day boundary so
 * that a season can be replayed, and `data/fixtures/weather` keys its rows on
 * calendar dates, so a window's own ends are UTC dates and the last instant
 * inside one has to be read in UTC to recover the day the window covers.
 *
 * Read in the device's zone instead, the answer moves with the gardener: the
 * last instant of a window closing at midnight UTC on Sunday the 18th is
 * `2027-04-17T23:59:59.999Z`, which is Saturday afternoon in Anchorage and
 * Sunday morning in Seoul. Every gardener east of UTC would be told a day they
 * never had. That is why nothing in this app reads a window with a local getter,
 * and it is what the two zones below hold in place.
 *
 * The four readers are asked together rather than one at a time, because the
 * defect this file exists for was one of them reading the window itself while
 * the other three read the shared helper. `../ui/last-day.test.tsx` is the other
 * half: it drives the real components and proves each one draws what these four
 * decide.
 */

/**
 * The zones the four readers are asked from.
 *
 * Nine hours ahead of UTC and nine hours behind it, which puts one gardener on
 * either side of the boundary the last instant of a window sits against.
 */
const DEVICE_ZONES = ['Asia/Seoul', 'America/Anchorage'] as const;

/**
 * The one job all four readers are asked about.
 *
 * Its window opens on Wednesday 14 April 2027 and ends at midnight UTC on Sunday
 * the 18th, so the last day it can be done on is Saturday the 17th.
 */
const JOB = { id: 'job-stake', from: '2027-04-14', to: '2027-04-18' } as const;

/** The instant the day is read at: two days before the window closes. */
const AT = new Date('2027-04-15T09:00:00.000Z');

/** The day a late answer is filed on, which is after the window has closed. */
const ANSWERING_ON = '2027-04-19';

/** What each reader says about Saturday the 17th, whichever zone it is asked from. */
const LAST_DAY = {
  kicker: 'Any day up to Saturday',
  barEnd: 'Sat 17',
  gardenRow: 'By Sat',
  pickerRow: `17 April${WINDOW_CLOSED}`,
} as const;

/** What the same four readers said until 2026-08-18, or would say read in the wrong zone. */
const DAY_AFTER = {
  kicker: 'Any day up to Sunday',
  barEnd: 'Sun 18',
  gardenRow: 'By Sun',
  pickerRow: `18 April${WINDOW_CLOSED}`,
} as const;

/** The four labels, taken fresh so that each one is built in the zone now set. */
function labelsNamingTheLastDay(): Record<keyof typeof LAST_DAY, string | undefined> {
  const task = taskOf(JOB);
  return {
    kicker: statusKicker(task, AT).phrase,
    barEnd: windowBar(task, AT)?.endLabel,
    gardenRow: needOf(task, AT).word,
    pickerRow: completionPicker(task, ANSWERING_ON).rows.find((row) =>
      row.detail.endsWith(WINDOW_CLOSED),
    )?.detail,
  };
}

afterAll(() => {
  vi.unstubAllEnvs();
});

describe.each(DEVICE_ZONES)('the last day a job can be done on, read from %s', (zone) => {
  it('is Saturday the 17th on all four surfaces, and never the day the window expires into', () => {
    // `vi.stubEnv` rather than a write to `process.env`, because this file sits
    // under `apps/app/src`, which is the code Metro puts on the device and which
    // `eslint.config.mjs` therefore hands Hermes globals rather than Node's.
    vi.stubEnv('TZ', zone);

    const labels = labelsNamingTheLastDay();

    expect(labels).toStrictEqual(LAST_DAY);
    expect(labels).not.toStrictEqual(DAY_AFTER);
  });
});
