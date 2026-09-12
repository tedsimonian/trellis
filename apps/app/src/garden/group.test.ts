import {
  PLANTING_STATUS_VALUES,
  PLAN_ALLOWANCES,
  STAGE_KEY_VALUES,
  type GardenSpace,
  type PlantingStatus,
  type StageKey,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenCaps } from '../entitlement/caps';
import { SEEDED_CLIMATE, cropOf, cropsOf, curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  GROUP_FLOOR,
  GROUP_STATES,
  countAfterStep,
  groupNamed,
  plantGroups,
  stepIsSpent,
} from './group';
import { drawnStateOf } from './stage';

/**
 * The group is what a tap acts on: one crop, in one container, sown on one day.
 *
 * Three counts, three questions, and none of them is the same number. These
 * tests hold the third one apart from the other two.
 */

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

/**
 * The day these gardens are read on.
 *
 * Inside the seeded season, so nothing here is judged against a year the cell
 * behind it has nothing to say about. None of the hand-built crops above states
 * a sowing at all, so none of them can be shut on any day; `sowing-closed.test.ts`
 * is where a crop that really can be is measured.
 */
const TODAY = '2027-04-15';

describe('plantGroups', () => {
  it('gives every planting its own group, including two successions of one crop', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'march', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'april', container: 'bed', crop: 'radish', quantity: 40 },
      ],
    });
    expect(
      plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY).map((group) => group.plantingId),
    ).toStrictEqual(['march', 'april']);
  });

  it('leaves no group out, however many the space holds', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'a', container: 'bed', crop: 'radish' },
        { id: 'b', container: 'bed', crop: 'basil' },
        { id: 'c', container: 'bed', crop: 'radish' },
      ],
    });
    expect(plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)).toHaveLength(3);
  });

  it('says sown rather than a count while nothing of it is above ground', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'basil', quantity: 3, stage: 'sown' }],
    });
    const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
    expect(group?.label).toBe('Basil sown');
    expect(group?.state).toBe('sown');
    // The count is still the group's own, because the `Add more` form is where
    // a count moves to what the gardener actually sowed.
    expect(group?.count).toBe(3);
  });

  it('says a plant whose season is over is over, rather than counting one that is gone', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'picked', container: 'bed', crop: 'radish', quantity: 40, status: 'harvested' },
      ],
    });
    const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
    // A count is a claim about a bed. The drawing already draws bare soil here,
    // and the label read `Radish 40` beside it until 2026-08-21.
    expect(group?.label).toBe('Radish, finished');
    expect(group?.state).toBe('finished');
  });

  it('tells a plant that came to nothing apart from one that was picked', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'picked', container: 'bed', crop: 'radish', status: 'harvested' },
        { id: 'lost', container: 'bed', crop: 'radish', status: 'failed', stage: 'seedling' },
      ],
    });
    const groups = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY);
    // `drawnStateOf` draws both spent on purpose, so the words are the only
    // place the difference can be said. `voice-rules.html` bans the status's
    // own word, so the row states the outcome instead.
    expect(groups.map((group) => group.state)).toStrictEqual(['finished', 'failed']);
    expect(groups[1]?.label).toContain('no harvest');
  });

  it('still counts a plant that is really growing, beside its name rather than in it', () => {
    // The captain asked for the badge on 11 September 2026, so the figure came
    // off the label and stands beside it. Up and growing is the one state that
    // ever stated one, which is why every other case below reads null.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'up', container: 'bed', crop: 'radish', quantity: 40 }],
    });
    const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
    expect(group?.label).toBe('Radish');
    expect(group?.shownCount).toBe(40);
    expect(group?.state).toBe('growing');
  });

  it('draws no group for a crop nothing has curated, rather than failing the bed', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'known', container: 'bed', crop: 'radish' },
        { id: 'unknown', container: 'bed', crop: 'nothing-curated' },
      ],
    });
    expect(
      plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY).map((group) => group.plantingId),
    ).toStrictEqual(['known']);
  });

  it('says a crop the gardener has only chosen is still to plant', () => {
    // It drew no group at all until 2026-08-20, so a bed whose crops were all
    // chosen had no row under its picture and the empty-space sentence over
    // it. See finding 3 of the fourth walkthrough.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', status: 'planned' }],
    });
    const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
    expect(group?.label).toBe('Radish to plant');
    expect(group?.state).toBe('planned');
  });

  it('never calls a chosen planting sown, whatever stage its record carries', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'p', container: 'bed', crop: 'radish', status: 'planned', stage: 'vegetative' },
      ],
    });
    expect(plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0]?.state).toBe('planned');
  });

  it('counts only what is in the ground on a row that states a count', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'in', container: 'bed', crop: 'radish', quantity: 6 },
        { id: 'next', container: 'bed', crop: 'radish', quantity: 40, status: 'planned' },
      ],
    });
    // Two sowings of one crop in one bed, so each row names its own batch: the
    // day the first went in, and the ordinal for the one that has no day yet.
    const groups = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY);
    expect(groups.map((group) => group.label)).toStrictEqual([
      'Radish, sown 19 Mar',
      'Radish to plant, batch 2',
    ]);
    // And only the one in the ground is counted, which is the claim the badge
    // carries now that the label states no figure.
    expect(groups.map((group) => group.shownCount)).toStrictEqual([6, null]);
  });
});

describe('the row for a plant the calendar has shut the door on', () => {
  /** The two crops the silence was measured on, as their real curated records. */
  const REAL = cropsOf([curatedCrop('cantaloupe'), curatedCrop('radish')]);

  /** The deep bed of `data/fixtures/minneapolis-melon-bed.yaml`, at 61 cm. */
  const MELON_BED = { id: 'deep-bed', depthCm: 61 } as const;

  /** The day the Garden tab was measured saying `Cantaloupe to plant`. */
  const HALLOWEEN = '2027-10-31';

  /** A day inside the melon's own three-day window. */
  const INSIDE_THE_WINDOW = '2027-05-04';

  /** The bed both crops are chosen for and neither has gone into. */
  const CHOSEN = gardenSpaceOf({
    id: 'space',
    containers: [MELON_BED],
    plantings: [
      { id: 'melon', container: MELON_BED.id, crop: 'cantaloupe', quantity: 2, status: 'planned' },
      { id: 'radish', container: MELON_BED.id, crop: 'radish', quantity: 40, status: 'planned' },
    ],
  });

  it('says the plant list’s own words rather than promising a planting', () => {
    // The whole fault, in one assertion. The melon's last sowing window shut on
    // 5 May and this row read `Cantaloupe to plant` on 31 October.
    expect(
      plantGroups(CHOSEN, REAL, SEEDED_CLIMATE, HALLOWEEN).map((group) => group.label),
    ).toStrictEqual(['Cantaloupe, past its sowing window', 'Radish, past its sowing window']);
  });

  it('goes on promising a planting while a window is still ahead of it', () => {
    expect(
      plantGroups(CHOSEN, REAL, SEEDED_CLIMATE, INSIDE_THE_WINDOW).map((group) => group.label),
    ).toStrictEqual(['Cantaloupe to plant', 'Radish to plant']);
  });

  it('reads as shut, which is the state only the words can tell from waiting', () => {
    const groups = plantGroups(CHOSEN, REAL, SEEDED_CLIMATE, HALLOWEEN);
    expect(groups.map((group) => group.state)).toStrictEqual(['shut', 'shut']);
  });
});

describe('the row for a plant the drawing has drained', () => {
  /**
   * Every pair of status and stage the drawing draws spent for.
   *
   * Two readings end a plant and neither implies the other. A terminal status
   * draws spent from any stage, and `senescence` or `dormant` draws spent under
   * any status. The row read the first and not the second until 2026-08-22, so
   * these six pairs drew a drained plant and counted it as one that was up.
   *
   * `data/enums/stage_key.yaml` reserves both stages for work that is queued
   * rather than shipped, so no curated record reaches one today and none of this
   * is on a phone yet. That is exactly why it is held here: `STAGE_BY_KEY`
   * already answers both, and the day a record carries one the row must not
   * have to be found out again.
   */
  const DRAWN_SPENT_AND_STILL_STANDING: readonly (readonly [PlantingStatus, StageKey])[] = [
    ['active', 'senescence'],
    ['active', 'dormant'],
    ['overwintering', 'senescence'],
    ['overwintering', 'dormant'],
    ['dormant', 'senescence'],
    ['dormant', 'dormant'],
  ];

  /** One bed holding one planting, at the status and stage being asked about. */
  function bedHolding(status: PlantingStatus, stage: StageKey): GardenSpace {
    return gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 40, stage, status }],
    });
  }

  it('never counts a plant the picture beside it has drained', () => {
    for (const [status, stage] of DRAWN_SPENT_AND_STILL_STANDING) {
      const space = bedHolding(status, stage);
      const planting = space.plantings[0];
      const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
      expect(planting === undefined ? null : drawnStateOf(planting)).toBe('spent');
      expect(group?.state).toBe('spent');
      expect(group?.label).toBe('Radish, spent');
    }
  });

  it('leaves every other pair of status and stage exactly where it was', () => {
    // The other half of the claim, and the one that says nothing else moved: a
    // plant the drawing has not drained still reads whatever it read before.
    const drained = new Set(
      DRAWN_SPENT_AND_STILL_STANDING.map(([status, stage]) => `${status}/${stage}`),
    );
    for (const status of PLANTING_STATUS_VALUES) {
      for (const stage of STAGE_KEY_VALUES) {
        if (drained.has(`${status}/${stage}`)) continue;
        expect(
          plantGroups(bedHolding(status, stage), CROPS, SEEDED_CLIMATE, TODAY)[0]?.state,
        ).not.toBe('spent');
      }
    }
  });

  it('still says which ending it was wherever the status names one', () => {
    // A status ending is the fact the drawing throws away on purpose, so it wins
    // over the shape: `harvested` at a senescent stage is finished and not spent.
    expect(
      plantGroups(bedHolding('harvested', 'senescence'), CROPS, SEEDED_CLIMATE, TODAY)[0]?.state,
    ).toBe('finished');
    expect(
      plantGroups(bedHolding('failed', 'dormant'), CROPS, SEEDED_CLIMATE, TODAY)[0]?.state,
    ).toBe('failed');
  });
});

describe('the states a row can be in', () => {
  it('holds the seven the row says, so an eighth has to be answered rather than added', () => {
    // The type is derived from this list, and the table that decides what a row
    // says in place of a count is keyed on the type. Widening that annotation to
    // get an eighth state past the compiler still fails here, which is the point
    // of stating the list at run time as well.
    expect([...GROUP_STATES]).toStrictEqual([
      'planned',
      'sown',
      'growing',
      'finished',
      'failed',
      'shut',
      'spent',
    ]);
  });
});

describe('groupNamed', () => {
  it('answers nothing for a planting the space no longer holds', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish' }],
    });
    const groups = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY);
    expect(groupNamed(groups, 'p')?.plantingId).toBe('p');
    expect(groupNamed(groups, 'gone')).toBeNull();
  });
});

describe('countAfterStep', () => {
  it('moves the count by one press', () => {
    expect(countAfterStep(4, 1)).toBe(5);
    expect(countAfterStep(4, -1)).toBe(3);
  });

  it('stops at the floor, because a group of nought is not a group', () => {
    expect(countAfterStep(GROUP_FLOOR, -1)).toBe(GROUP_FLOOR);
    expect(stepIsSpent(GROUP_FLOOR, -1)).toBe(true);
    expect(stepIsSpent(GROUP_FLOOR, 1)).toBe(false);
  });

  it('has no ceiling, because the plan meters plantings and not plants', () => {
    expect(countAfterStep(Number.MAX_SAFE_INTEGER - 1, 1)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe('the three counts stay three counts', () => {
  /**
   * The distinction the entitlement work landed with, held here because this is
   * the surface most likely to collapse it. Adding a plant to a sowing adds no
   * record, so the plan's planting ceiling does not move: metering it would
   * charge a gardener for thinning their own bed.
   */
  it('leaves the plan exactly where it was when a group grows', () => {
    const before = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 1 }],
    });
    const after = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 40 }],
    });
    const free = PLAN_ALLOWANCES.free;
    expect(gardenCaps([after], free).plantings).toStrictEqual(gardenCaps([before], free).plantings);
    // And the drawing does move, because that count asks a different question.
    expect(plantGroups(after, CROPS, SEEDED_CLIMATE, TODAY)[0]?.count).toBe(40);
  });
});

describe('a bed carrying several batches of one crop', () => {
  it('names every batch by the day it went in', () => {
    // Walkthrough 7's finding 5: nine sowings of radish in one bed, and nine
    // rows all reading `Radish 1`, which is the list refusing to answer what is
    // in the bed.
    const sownOn = ['2027-04-15', '2027-05-15', '2027-06-10', '2027-07-03'];
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: sownOn.map((day, index) => ({
        id: `batch-${String(index)}`,
        container: 'bed',
        crop: 'radish',
        quantity: 6,
        startedOn: day,
      })),
    });

    const groups = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY);
    expect(groups.map((group) => group.label)).toStrictEqual([
      'Radish, sown 15 Apr',
      'Radish, sown 15 May',
      'Radish, sown 10 Jun',
      'Radish, sown 3 Jul',
    ]);
    expect(groups.map((group) => group.shownCount)).toStrictEqual([6, 6, 6, 6]);
  });

  it('says nothing about batches where a crop stands alone in its container', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }, { id: 'pot' }],
      plantings: [
        { id: 'in-bed', container: 'bed', crop: 'radish', quantity: 6 },
        { id: 'in-pot', container: 'pot', crop: 'radish', quantity: 2 },
      ],
    });

    // One radish in the bed and one in the pot are two places rather than two
    // batches, so neither row is qualified. The two names are therefore the
    // same word, and what tells the rows apart is the badge beside each and the
    // container its own card names.
    const groups = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY);
    expect(groups.map((group) => group.label)).toStrictEqual(['Radish', 'Radish']);
    expect(groups.map((group) => group.shownCount)).toStrictEqual([6, 2]);
  });
});
