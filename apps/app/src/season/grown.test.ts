import { describe, expect, it } from 'vitest';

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
