import type { HeldNote } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cropsOf, curatedCrop, gardenSpaceOf, startedBy } from './garden.test-helper';
import { waitingToSow } from './sowing-opens';

/** Two crops a Minneapolis bed really holds, so the names on the lines are real ones. */
const RADISH = curatedCrop('radish');
const LETTUCE = curatedCrop('lettuce');

/** The curated records behind them, keyed the way every screen reads them. */
const CROPS = cropsOf([RADISH, LETTUCE]);

/** A bed with both crops chosen and nothing of either in the ground yet. */
const BED = gardenSpaceOf({
  id: 'back-bed',
  containers: [{ id: 'bed-1', kind: 'raised_bed' }],
  plantings: [
    { id: 'planting-radish', container: 'bed-1', crop: 'radish', status: 'planned' },
    { id: 'planting-lettuce', container: 'bed-1', crop: 'lettuce', status: 'planned' },
  ],
});

/** A bed holding two sowings of one crop, which is what the fold used to lose. */
const TWO_SOWINGS = gardenSpaceOf({
  id: 'back-bed',
  containers: [{ id: 'bed-1', kind: 'raised_bed' }],
  plantings: [
    { id: 'first', container: 'bed-1', crop: 'radish', status: 'planned' },
    { id: 'second', container: 'bed-1', crop: 'radish', status: 'planned' },
  ],
});

/**
 * The same bed with one chosen radish, started the way the test says.
 *
 * Three answers rather than two, because that is what the column carries: the
 * gardener said a tray, said the seed went where it grows, or has said nothing.
 *
 * @param raisedUnderCover - Which of the three, with undefined for nobody having said.
 * @returns The bed.
 */
function bedStartedBy(raisedUnderCover: boolean | undefined) {
  return gardenSpaceOf({
    id: 'back-bed',
    containers: [{ id: 'bed-1', kind: 'raised_bed' }],
    plantings: [
      {
        id: 'planting-radish',
        container: 'bed-1',
        crop: 'radish',
        ...startedBy(raisedUnderCover),
        status: 'planned',
      },
    ],
  });
}

/** Every answer a planting can carry about the way it is being started. */
const EVERY_ROUTE: readonly (boolean | undefined)[] = [true, false, undefined];

/**
 * One sowing the engine is still waiting on.
 *
 * @param plantingId - Which planting it speaks for.
 * @param opensOn - The day the sowing opens.
 * @param lastSowingOn - The last day one is taken this year.
 * @returns The note, in the shape the wire carries.
 */
function waitingOn(plantingId: string, opensOn: string, lastSowingOn: string): HeldNote {
  return {
    planting_id: plantingId,
    reason: { kind: 'sowing_opens', opens_on: opensOn, last_sowing_on: lastSowingOn },
  };
}

describe('waitingToSow', () => {
  it('says both days for a plant whose sowing is still ahead', () => {
    const waiting = waitingToSow(
      BED,
      CROPS,
      [waitingOn('planting-radish', '2027-04-20', '2027-08-15')],
      'planting-radish',
    );

    expect(waiting).toStrictEqual({
      plantingId: 'planting-radish',
      cropName: RADISH.common_name,
      sentence: 'I will not sow it until 20 April, and I will take no sowing after 15 August.',
    });
  });

  it('says nothing at all about a day that held nothing back', () => {
    expect(waitingToSow(BED, CROPS, [], 'planting-radish')).toBeNull();
  });

  it('reads only the sowing kind, and never another fact off the same day', () => {
    const rain: HeldNote = {
      planting_id: 'planting-radish',
      reason: { kind: 'rain_covers_watering', forecast_days: 3 },
    };
    const watered: HeldNote = {
      planting_id: 'planting-lettuce',
      reason: { kind: 'watered_recently', days_ago: 1, cadence_days: 3 },
    };

    expect(waitingToSow(BED, CROPS, [rain, watered], 'planting-radish')).toBeNull();
  });

  it('answers each of two sowings of one crop for itself', () => {
    // The fold that answered per crop is what this replaces: it made the second
    // batch's window an answer about the first, which is a fact about a plant
    // nobody asked about.
    const held = [waitingOn('second', '2027-04-20', '2027-08-15')];

    expect(waitingToSow(TWO_SOWINGS, CROPS, held, 'first')).toBeNull();
    expect(waitingToSow(TWO_SOWINGS, CROPS, held, 'second')?.plantingId).toBe('second');
  });

  it('says nothing where the day held two windows for one plant', () => {
    // A day no pass can build since 12 September 2026: `sowingRouteFor` reads
    // the planting's own `raised_under_cover`, so one planting reaches one
    // sowing rule and one window. This is what the reader does with a wire that
    // contradicts itself all the same, because speaking the first of two is a
    // date on the screen chosen by the order they happen to arrive in.
    const bothWindows = [
      waitingOn('planting-radish', '2027-05-03', '2027-08-15'),
      waitingOn('planting-radish', '2027-03-22', '2027-08-15'),
    ];
    const theOtherWayRound = [...bothWindows].reverse();

    for (const route of EVERY_ROUTE) {
      const bed = bedStartedBy(route);

      // Silent whichever way the plant is being started, because the route says
      // which window would be the plant's and still cannot say which note is.
      expect(waitingToSow(bed, CROPS, bothWindows, 'planting-radish')).toBeNull();
      // And silent whichever order the wire holds them in, which is the half
      // that makes it a refusal rather than a different pick.
      expect(waitingToSow(bed, CROPS, theOtherWayRound, 'planting-radish')).toBeNull();
    }
  });

  it('still says the one window a plant started either way is waiting on', () => {
    // The silence above is about the second note and not about the route, so a
    // day holding one window speaks for the plant however it is being started.
    for (const route of EVERY_ROUTE) {
      const bed = bedStartedBy(route);
      const held = [waitingOn('planting-radish', '2027-05-03', '2027-08-15')];

      expect(waitingToSow(bed, CROPS, held, 'planting-radish')?.sentence).toBe(
        'I will not sow it until 3 May, and I will take no sowing after 15 August.',
      );
    }
  });

  it('says nothing about a planting in somebody else’s bed', () => {
    const held = [waitingOn('planting-in-the-greenhouse', '2027-04-20', '2027-08-15')];

    expect(waitingToSow(BED, CROPS, held, 'planting-in-the-greenhouse')).toBeNull();
    expect(waitingToSow(BED, CROPS, held, 'planting-radish')).toBeNull();
  });

  it('says nothing about a crop the catalogue has no record of', () => {
    expect(
      waitingToSow(
        BED,
        cropsOf([LETTUCE]),
        [waitingOn('planting-radish', '2027-04-20', '2027-08-15')],
        'planting-radish',
      ),
    ).toBeNull();
  });
});
