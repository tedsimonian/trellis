import { withSupplyMark, type Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { WireSeededSeason } from '../generated/seeded-season';

import { SEASON_DAYS, boughtAloneInABed, cardsOf, walked, type Walk } from './walk.test-helper';

/**
 * A plant the gardener bought, walked through a real season on the phone.
 *
 * `tools/simulate-season/src/a-bought-plant.test.ts` proves the same claim in
 * the season simulator and `packages/task-engine/src/supply.test.ts` proves the
 * move on its own. Neither says anything about the phone: the app builds one
 * plan and rebuilds it when an answer moves the garden, through a fold of its
 * own in `season/stocked.ts`, and until 22 August 2026 that fold wrote the
 * supply mark and nothing else. So a gardener who answered the one card a bought
 * plant is offered closed that card and heard nothing more all season, with no
 * held reason and no rejection anywhere to say why.
 *
 * The garden is one bought cherry tomato alone in a bed, over the committed 245
 * day recording. Alone, because nothing else then competes for the volume cap
 * and every count is a property of the route rather than of the day it landed
 * on. Bought rather than sown, because both sowing rules are gated on
 * `planting.source === 'seed'`, so the acquisition is the only card that can
 * ever reach it.
 *
 * **The two walks are the app as it ships against the app with this one bridge
 * taken out**, which is what `season/walk.test-helper.ts` provides. Every other
 * bridge runs in both, so a count that moves between them moved because of this
 * one.
 */

/** The crop, which is one the committed artefact carries a record for. */
const CROP = 'cherry-tomato';

/** The plan the gardener opens the app on: one bought plant, chosen, not collected. */
const BOUGHT = boughtAloneInABed(CROP);

/** The app as it ships. */
const SHIPPED: Walk = walked(BOUGHT, null);

/** The same season with the answer never reaching the garden. */
const WITHOUT: Walk = walked(BOUGHT, 'stocking');

/**
 * The same plan on a handset that answered the card before the route existed.
 *
 * The mark stands on the plant and the plant is still chosen, which is what the
 * fold used to leave behind. The plan and the answer log are untouched, so this
 * is a real device opening a newer build rather than a shape invented for a
 * test.
 *
 * @param wire - The plan the gardener opens the app on.
 * @returns The same plan, with the mark already given.
 */
function alreadySaidSo(wire: WireSeededSeason): WireSeededSeason {
  return {
    ...wire,
    spaces: wire.spaces.map((space) => ({
      ...space,
      plantings: space.plantings.map((planting) => withSupplyMark(planting, 'plant', 'have_it')),
    })),
  };
}

/** The one plant a walked garden left behind. */
function only(walk: Walk): Planting {
  const plant = walk.wire.spaces.flatMap((space) => space.plantings)[0];
  if (plant === undefined) throw new Error('The walk lost its planting.');
  return plant;
}

/** Every family a walk ever handed a card of, in the order they were counted. */
function familiesHandedBy(walk: Walk): readonly string[] {
  return [...walk.handed.keys()];
}

/** The day one family's first card was handed over. */
function firstDayOf(walk: Walk, family: string): string | undefined {
  return walk.firstSeen.get(family)?.date;
}

describe('the plan a bought plant is opened on', () => {
  it('offers no sowing job at all, which is why the acquisition is the only way in', () => {
    // Not an incidental fact about this crop. Both sowing rules read
    // `planting.source`, so no bought plant anywhere is offered one, and the
    // bridge that puts a sown planting in the ground can never fire for it.
    expect(cardsOf(SHIPPED, 'sow.direct') + cardsOf(SHIPPED, 'sow.indoor')).toBe(0);
  });

  it('asks the gardener to go and get the plants, once', () => {
    expect(cardsOf(SHIPPED, 'acquire')).toBe(1);
  });
});

describe('the gardener answering that one card', () => {
  it('puts the plant in the garden on the day they say it came', () => {
    // The day is the gardener's own answer and never the day the fold ran. The
    // walking gardener answers on the morning a card is handed over, so the day
    // the plant started is the day the acquisition was released.
    const plant = only(SHIPPED);

    expect(plant.status).toBe('active');
    expect(plant.started_on).toBe(firstDayOf(SHIPPED, 'acquire'));
  });

  it('leaves it chosen and untouched when the answer never reaches the garden', () => {
    // The fault, stated as the difference one bridge makes. This is the season
    // the gardener used to walk: they answered the card and the plant stayed
    // exactly where it was for the rest of the year.
    expect(only(WITHOUT).status).toBe('planned');
  });

  it('is the only thing the season ever holds, without it', () => {
    // The same shopping trip asked for again, and nothing else, for 245 days.
    // Nothing was held and nothing was refused either: there was simply nothing
    // to say, which is what made this the silence nobody could see from inside
    // the product.
    expect(WITHOUT.wire.days.length).toBe(SEASON_DAYS);
    expect(familiesHandedBy(WITHOUT)).toStrictEqual(['acquire']);
  });
});

describe('a gardener who said so before the route existed', () => {
  it('gets the plants into the garden the next time the app reads the log', () => {
    // The other end of the same silence. The answer is in the log and the mark
    // is on the plant, so a fold that skipped every plant already marked would
    // leave that gardener holding plants the product would never mention again.
    const walk = walked(alreadySaidSo(BOUGHT), null);
    const plant = walk.wire.spaces.flatMap((space) => space.plantings)[0];

    expect(plant?.status).toBe('active');
  });
});

describe('the season that follows from it', () => {
  it('hardens the plant off, which is the run the acquisition was dated against', () => {
    // `plantNeeds` dates the job so the plants are home by the day this run
    // opens rather than by the day they go in the ground, and `harden_off` is
    // gated on `active`, so the run could not begin until the plant crossed.
    expect(cardsOf(SHIPPED, 'harden_off')).toBeGreaterThan(0);
    expect(cardsOf(WITHOUT, 'harden_off')).toBe(0);
  });

  it('plants it out and goes on to ask for the rest of its year', () => {
    expect(cardsOf(SHIPPED, 'transplant')).toBeGreaterThan(0);
    expect(cardsOf(SHIPPED, 'harvest')).toBeGreaterThan(0);
  });
});
