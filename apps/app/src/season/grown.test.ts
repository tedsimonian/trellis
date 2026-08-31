import { describe, expect, it } from 'vitest';

import { addDays, formatIsoDate, parseIsoDate } from '@trellis/domain';
import { endOfTheGrowingSeason, seasonYearOf } from '@trellis/task-engine';

import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';

import { withGrowth } from './grown';
import { dayAt } from './season.test-helper';

/**
 * The device honouring what time alone settles about a plant.
 *
 * The committed season is what these are made against, because it is the one
 * garden in the repository with plants standing at more than one stage: a
 * fruiting tomato, a vegetative basil, a radish at seedling and a second radish
 * nobody has sown. The engine's own walk is held in
 * `packages/task-engine/src/stage.test.ts`; what is asserted here is the fold
 * over a stored season and the thing that has to be true of every write in this
 * app, which is that an ordinary day writes nothing.
 */

/** Where every plant in a stored season stands, keyed by planting. */
function stagesOf(wire: WireSeededSeason): Record<string, string> {
  const standing: Record<string, string> = {};
  for (const space of wire.spaces) {
    for (const planting of space.plantings) standing[planting.id] = planting.current_stage_key;
  }
  return standing;
}

/** The day the basil's own record says it reaches harvest, 42 days after vegetative. */
function basilHarvestDay(): string {
  const basil = SEEDED_SEASON.spaces
    .flatMap((space) => space.plantings)
    .find((planting) => planting.crop_slug === 'basil');
  if (basil === undefined) throw new Error('The seeded garden grows no basil.');
  const record = new Map(Object.entries(SEEDED_SEASON.crops)).get('basil');
  const gate = record?.stages.find((stage) => stage.stage_key === 'harvest');
  if (gate?.entry_condition.kind !== 'elapsed_days') {
    throw new Error('The basil record no longer enters harvest by time alone.');
  }
  const entered = new Date(`${basil.stage_entered_on}T00:00:00.000Z`);
  return new Date(entered.getTime() + gate.entry_condition.days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

describe('withGrowth', () => {
  it('hands the same season back on a day that moved nothing', () => {
    // Asked twice on one day, because the committed garden does move on its own
    // first morning: its radish entered `seedling` a week before day one, and
    // the record enters `vegetative` seven days after that. So the claim worth
    // making is that a day already grown costs nothing, which is what stops a
    // write firing on every render of every morning.
    const grown = withGrowth(SEEDED_SEASON, dayAt(0));
    expect(withGrowth(grown, dayAt(0))).toBe(grown);
  });

  it('moves a plant the day its own record says it moves, and not before', () => {
    const on = basilHarvestDay();
    const before = new Date(new Date(`${on}T00:00:00.000Z`).getTime() - 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(stagesOf(withGrowth(SEEDED_SEASON, before))['planting-basil']).toBe('vegetative');
    expect(stagesOf(withGrowth(SEEDED_SEASON, on))['planting-basil']).toBe('harvest');
  });

  it('leaves every plant the day did not reach exactly where it was', () => {
    const grown = withGrowth(SEEDED_SEASON, basilHarvestDay());
    const standing = stagesOf(grown);
    // The tomato waits on somebody looking at it, and the second radish has
    // never been sown, so neither moves however many days pass.
    expect(standing['planting-cherry-tomato']).toBe('fruiting');
    expect(standing['planting-radish-second']).toBe('sown');
  });

  it('reaches the same garden whether the days are walked or jumped', () => {
    const on = basilHarvestDay();
    let walked = SEEDED_SEASON;
    for (const day of SEEDED_SEASON.days) {
      if (day.date > on) break;
      walked = withGrowth(walked, day.date);
    }
    expect(stagesOf(walked)).toStrictEqual(stagesOf(withGrowth(SEEDED_SEASON, on)));
  });

  it('touches nothing about the plan itself', () => {
    const grown = withGrowth(SEEDED_SEASON, basilHarvestDay());
    // The rebuild is the engine's, and it has already happened: the plan the
    // device holds was built with these plants growing into it.
    expect(grown.days).toBe(SEEDED_SEASON.days);
    expect(grown.forecast).toBe(SEEDED_SEASON.forecast);
  });
});

/**
 * The plant the frost took, and the stage the product records it at.
 *
 * The device fold is where this bites hardest, because it is the one walker that
 * really jumps: `replaySeason` and the season simulator step a day at a time,
 * and a phone put down in October and picked up in April asks about one day six
 * months past the last one it saw. Until 25 August 2026 the answer depended on
 * which of those two mornings it was asked on.
 */
describe('a plant the first autumn frost ended', () => {
  /**
   * The committed garden with its basil put out too late to be picked from.
   *
   * The seeded basil enters `vegetative` on 14 July, and the record opens its
   * `harvest` stage 42 days later on 25 August, which is inside the season. Moved
   * to 15 September that gate falls on 27 October, thirteen days past the frost
   * that ends the plant, so the calendar alone would carry a dead plant into a
   * stage it never reached. Basil is the only curated record whose picking stage
   * is entered by time alone; see `packages/task-engine/src/end.test.ts`.
   */
  function gardenOfOneLateBasil(): WireSeededSeason {
    return {
      ...SEEDED_SEASON,
      spaces: SEEDED_SEASON.spaces.map((space) => ({
        ...space,
        plantings: space.plantings.map((planting) =>
          planting.crop_slug === 'basil'
            ? { ...planting, stage_entered_on: '2026-09-15' }
            : planting,
        ),
      })),
    };
  }

  /** How that one plant reads, as the status and the stage together. */
  function basilOf(wire: WireSeededSeason): string {
    const basil = wire.spaces
      .flatMap((space) => space.plantings)
      .find((planting) => planting.crop_slug === 'basil');
    if (basil === undefined) throw new Error('The seeded garden grows no basil.');
    return `${basil.status} at ${basil.current_stage_key}`;
  }

  it('reads the same on the morning after the frost and on the spring the gardener came back', () => {
    const wire = gardenOfOneLateBasil();
    const basil = wire.spaces
      .flatMap((space) => space.plantings)
      .find((planting) => planting.crop_slug === 'basil')!;
    // The cell's own median first autumn frost for the plant's own season, which
    // is the one date the engine, the diary and this fold all read.
    const frostDay = formatIsoDate(endOfTheGrowingSeason(wire.climate, seasonYearOf(basil)));

    const theMorningAfter = basilOf(
      withGrowth(wire, formatIsoDate(addDays(parseIsoDate(frostDay), 1))),
    );
    const theFollowingSpring = basilOf(withGrowth(wire, '2027-04-20'));

    // `endingsOf` in `diary/book.ts` files a "nothing came of it" entry off this
    // status, and `withGrowth` runs on every device day, so an answer that moves
    // is an entry that appears in October and is gone by the spring.
    expect(theFollowingSpring).toBe(theMorningAfter);
    expect(theMorningAfter).toBe('failed at vegetative');
  });

  it('leaves a plant that really was being picked recorded as harvested', () => {
    // The committed dates, where the same gate falls on 25 August and the plant
    // stood at `harvest` for seven weeks before the night that took it.
    const settled = withGrowth(SEEDED_SEASON, '2027-04-20');

    expect(basilOf(settled)).toBe('harvested at harvest');
  });
});
