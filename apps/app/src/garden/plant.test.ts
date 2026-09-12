import { defaultUnitPreferences, type HeldNote, type Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { taskOf } from '../day/season.test-helper';
import { containerRowFor } from './containers';
import type { Garden } from './garden';
import { cropOf, cropsOf, gardenSpaceOf, startedBy } from './garden.test-helper';
import { containerNameUnder } from './naming';
import { plantDetail } from './plant';

/**
 * One plant, opened, as a value.
 *
 * The screen behind a row of the bed's own list, built on 3 September 2026
 * because the captain's playtest of that day asked for both halves of one
 * change: less on the space at rest, and a plant that opens for more. So what
 * this file holds is that the two agree. Every figure the screen states is read
 * off the module that already decided it, and a claim about the plant that the
 * bed's list also makes has to come back word for word.
 */

const SEASON = loadSeason();

/** A day the seeded season can speak about, which is what dates every group. */
const TODAY = SEASON.days[0]?.date ?? '2027-04-15';

/** A gardener reading metres and Celsius, which is what every caption is sized in. */
const METRIC = defaultUnitPreferences('DE');

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

/** A bed of two things to plant in, with a crop standing in each. */
const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [
    { id: 'first', label: 'The first bed' },
    { id: 'pot', label: 'The pot by the door' },
  ],
  plantings: [
    { id: 'radishes', container: 'first', crop: 'radish', quantity: 4 },
    { id: 'basil', container: 'pot', crop: 'basil', quantity: 2 },
  ],
});

const GARDEN: Garden = { spaces: [SPACE], crops: CROPS, climate: SEASON.climate };

/**
 * The screen for one plant of that bed.
 *
 * @param plantingId - Which plant to open.
 * @param tasks - The jobs open in the bed today, none by default.
 * @param held - What the day declined to ask for, none by default.
 * @returns The screen, or null.
 */
function detailOf(plantingId: string, tasks: readonly Task[] = [], held: readonly HeldNote[] = []) {
  return plantDetail(SPACE, GARDEN, plantingId, tasks, { shown: TODAY, held, units: METRIC });
}

describe('plantDetail', () => {
  it('states the plant in the same words the row that opened it says', () => {
    // A gardener who tapped a row reading one thing and met a screen calling it
    // another is reading two claims about one plant, so the label is
    // `PlantGroup.label` itself rather than a second wording of it.
    const detail = detailOf('radishes');

    expect(detail?.cropName).toBe('Radish');
    expect(detail?.count).toBe(4);
    expect(detail?.spaceName).toBe('Back beds');
    expect(detail?.label).toContain('Radish');
  });

  it('names which thing in the bed it stands in', () => {
    expect(detailOf('radishes')?.container?.label).toBe('The first bed');
    expect(detailOf('basil')?.container?.label).toBe('The pot by the door');
  });

  it("says what that container is in the words the bed's own list says", () => {
    // The caption is the row `containerList` already writes, read rather than
    // written again, so the row a gardener meets here and the row they meet one
    // level up cannot come to disagree about one container.
    const row = containerRowFor(SPACE, 'first', METRIC);

    expect(detailOf('radishes')?.container).toStrictEqual({
      containerId: 'first',
      label: 'The first bed',
      caption: row?.caption,
    });
  });

  it('names it even in a bed with one thing to plant in', () => {
    // `containerNameUnder` elides there, because its two readers are lists drawn
    // under a heading that has already named the bed. This screen is not a list,
    // and the captain's playtest of 11 September 2026 is that the gardener could
    // not tell what the plant was in, so it is named whatever else the bed holds.
    const bed = gardenSpaceOf({
      id: 'one',
      name: 'One bed',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'radishes', container: 'bed', crop: 'radish', quantity: 4 }],
    });
    const garden: Garden = { ...GARDEN, spaces: [bed] };
    const context = { shown: TODAY, held: [], units: METRIC };

    expect(containerNameUnder(bed, 'bed')).toBeNull();
    expect(plantDetail(bed, garden, 'radishes', [], context)?.container?.label).toBe('bed');
  });

  it("hands over every job open on this plant, and none of a neighbour's", () => {
    // Every one of them rather than the day's first few: the Tasks screen is
    // what paces a morning, and a gardener came here to find out what this
    // plant wants.
    const mine = [
      taskOf({ id: 'water', planting: 'radishes', from: TODAY, to: TODAY }),
      taskOf({ id: 'thin', planting: 'radishes', from: TODAY, to: TODAY }),
    ];
    const theirs = taskOf({ id: 'pinch', planting: 'basil', from: TODAY, to: TODAY });

    const detail = detailOf('radishes', [...mine, theirs]);

    expect(detail?.tasks.map((task) => task.id)).toStrictEqual(['water', 'thin']);
  });

  it('says when a chosen crop will be sown, from what the day held back', () => {
    // The row over it reads `Radish to plant`, which is a promise with no date
    // in it. The two dates come off the wire rather than off a second reading of
    // the sowing rule here; see `sowing-opens.ts`. It was the space's own line
    // until 3 September 2026, under the chips, and it is on the plant now
    // because that is where the sentence is about one thing rather than five.
    const detail = detailOf(
      'radishes',
      [],
      [
        {
          planting_id: 'radishes',
          reason: { kind: 'sowing_opens', opens_on: '2027-04-20', last_sowing_on: '2027-08-15' },
        },
      ],
    );

    expect(detail?.waiting).toStrictEqual({
      plantingId: 'radishes',
      cropName: 'Radish',
      sentence: 'I will not sow it until 20 April, and I will take no sowing after 15 August.',
    });
  });

  it('says nothing about a sowing where the day held nothing back about it', () => {
    expect(detailOf('radishes')?.waiting).toBeNull();
    // The neighbour's own wait is the neighbour's: a line naming a crop this
    // plant is not would be the screen answering about the wrong bed.
    const held: readonly HeldNote[] = [
      {
        planting_id: 'basil',
        reason: { kind: 'sowing_opens', opens_on: '2027-04-20', last_sowing_on: '2027-08-15' },
      },
    ];
    expect(detailOf('radishes', [], held)?.waiting).toBeNull();
    expect(detailOf('basil', [], held)?.waiting?.plantingId).toBe('basil');
  });

  it('leaves a sown batch alone where the batch beside it is still held', () => {
    // Two sowings of one crop in one bed are two plants a gardener opens
    // separately, and only the second of them is waiting on anything. Reading
    // the line off the crop told the gardener standing over a radish already in
    // the ground that it would not be sown until April.
    const bed = gardenSpaceOf({
      id: 'back-beds',
      name: 'Back beds',
      containers: [{ id: 'first', label: 'The first bed' }],
      plantings: [
        { id: 'sown-radishes', container: 'first', crop: 'radish', quantity: 4 },
        { id: 'later-radishes', container: 'first', crop: 'radish', status: 'planned' },
      ],
    });
    const garden: Garden = { ...GARDEN, spaces: [bed] };
    const held: readonly HeldNote[] = [
      {
        planting_id: 'later-radishes',
        reason: { kind: 'sowing_opens', opens_on: '2027-04-20', last_sowing_on: '2027-08-15' },
      },
    ];

    expect(
      plantDetail(bed, garden, 'sown-radishes', [], { shown: TODAY, held, units: METRIC })?.waiting,
    ).toBeNull();
    expect(
      plantDetail(bed, garden, 'later-radishes', [], { shown: TODAY, held, units: METRIC })?.waiting
        ?.plantingId,
    ).toBe('later-radishes');
  });

  it('says nothing about a sowing where the day held two windows for the plant', () => {
    // A crop publishing both ways of starting reaches both sowing rules, so the
    // day can hold two windows for one plant and neither note says which of them
    // it is about. The screen states a day it can stand behind or none, and it
    // says none whichever way the gardener is starting this plant and whichever
    // order the wire holds the two notes in. See `sowing-opens.ts`.
    const outdoors: HeldNote = {
      planting_id: 'radishes',
      reason: { kind: 'sowing_opens', opens_on: '2027-05-03', last_sowing_on: '2027-08-15' },
    };
    const underCover: HeldNote = {
      planting_id: 'radishes',
      reason: { kind: 'sowing_opens', opens_on: '2027-03-22', last_sowing_on: '2027-08-15' },
    };

    for (const raisedUnderCover of [true, false, undefined]) {
      const bed = gardenSpaceOf({
        id: 'back-beds',
        name: 'Back beds',
        containers: [{ id: 'first', label: 'The first bed' }],
        plantings: [
          {
            id: 'radishes',
            container: 'first',
            crop: 'radish',
            ...startedBy(raisedUnderCover),
            status: 'planned',
          },
        ],
      });
      const garden: Garden = { ...GARDEN, spaces: [bed] };

      const both = { shown: TODAY, held: [outdoors, underCover], units: METRIC };
      const theOtherWayRound = { shown: TODAY, held: [underCover, outdoors], units: METRIC };
      const one = { shown: TODAY, held: [outdoors], units: METRIC };

      expect(plantDetail(bed, garden, 'radishes', [], both)?.waiting).toBeNull();
      expect(plantDetail(bed, garden, 'radishes', [], theOtherWayRound)?.waiting).toBeNull();
      // The one-window answer is unchanged by any of it, so the silence above is
      // about the second note rather than about the route.
      expect(plantDetail(bed, garden, 'radishes', [], one)?.waiting?.sentence).toBe(
        'I will not sow it until 3 May, and I will take no sowing after 15 August.',
      );
    }
  });

  it('answers null where the garden no longer holds the plant', () => {
    // The screen is a route, so it can be standing when the plant under it goes.
    // Null rather than a throw, which is the answer `groupNamed` already gives.
    expect(detailOf('taken-out')).toBeNull();
  });
});
