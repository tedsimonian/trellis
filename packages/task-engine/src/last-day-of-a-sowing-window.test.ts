import { formatIsoDate } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow } from './dates.js';
import { sowingOutlookFor } from './sowing-outlook.js';
import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';

/**
 * A sowing window is open for the whole of the day it closes on.
 *
 * `SowWindow.closes` is the midnight that *starts* the last day, which is what
 * `windowWithinBand` in `generate.ts` has always said: it clamps a card to the
 * end of that day rather than to the midnight that begins it. Every gate that
 * decided whether the window was over compared an instant against that midnight
 * instead, so from one millisecond past it the whole closing day was gone.
 *
 * It was invisible because the two callers that could see it held midnights of
 * their own. `replaySeason` steps at UTC midnight, so the plan agreed with
 * itself, and every test in this package built its context at midnight too. The
 * callers holding a real clock were the crop shortlist on the phone and the
 * scheduled pass, which runs at five in the gardener's own morning: MVP
 * walkthrough 11 caught the first of them, offering a Minneapolis gardener
 * nothing to sow on 30 August 2027 while a garden created that day was sown.
 *
 * So this asks at every hour of the boundary day rather than at one instant of
 * it, and it asks both the judgement the shortlist reads and the window selector
 * `ruleSowDirect` reads, because one answer is worth nothing without the other.
 *
 * **Both helpers still take a day and read it in UTC, and that is now a
 * contract rather than a residual.** No caller hands either of them a wall
 * clock any more: the generator reads `passDay` and every app caller reads
 * `dayStartOf(deviceDateOf(clock))`, so the day being asked about is a label on
 * the same boundary the window was placed on.
 * `window-day-on-the-garden-calendar.test.ts` asks the generator the same
 * question at six offsets, which is where a gardener meets the answer.
 */

/** Hours in a day, which is how many instants of the boundary day are asked about. */
const HOURS_PER_DAY = 24;

/**
 * The last day a Minneapolis radish still reaches picking before the frost.
 *
 * Radish is hardy, so the cell's median first autumn frost of 14 October is the
 * anchor, and the record's own forty-five days from sowing to picking counted
 * back from it lands here. `late-sowing.test.ts` pins the same arithmetic from
 * the other side.
 */
const LAST_DAY = '2027-08-30';

/** The first day after it, which is the other side of the boundary. */
const DAY_AFTER = '2027-08-31';

let radish: CropRecord;

beforeAll(async () => {
  const crops = await realCrops();
  const record = crops.get('radish');
  if (record === undefined) throw new Error('The curated catalogue has no radish.');
  radish = record;
});

/** Every hour of a day, as instants, so no one of them can answer alone. */
function hoursOf(date: string): readonly Date[] {
  return Array.from(
    { length: HOURS_PER_DAY },
    (_unused, hour) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00.000Z`),
  );
}

/** What the shortlist's own judgement says about starting the crop at an instant. */
function outlookAt(at: Date): string {
  const outlook = sowingOutlookFor(radish, MINNEAPOLIS, at, 'outdoor');
  return outlook.kind === 'shut' ? `shut on ${formatIsoDate(outlook.on)}` : outlook.kind;
}

/** What the window selector `ruleSowDirect` reads says at the same instant. */
function windowAt(at: Date): string {
  const weeks = radish.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error('The radish record states no outdoor sowing.');
  const window = nextSowWindow(radish, MINNEAPOLIS, at, weeks);
  return window === null ? 'none' : `closes ${formatIsoDate(window.closes)}`;
}

describe('a sowing window on the day it closes', () => {
  it('is still open at every hour of that day, on both readings', () => {
    for (const at of hoursOf(LAST_DAY)) {
      expect(outlookAt(at)).toBe('available');
      expect(windowAt(at)).toBe(`closes ${LAST_DAY}`);
    }
  });

  it('is over at every hour of the day after, on both readings', () => {
    for (const at of hoursOf(DAY_AFTER)) {
      expect(outlookAt(at)).toBe(`shut on ${LAST_DAY}`);
      expect(windowAt(at)).toBe('none');
    }
  });
});
