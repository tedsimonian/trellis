import { describe, expect, it } from 'vitest';

import type { WireSeededSeason } from '../generated/seeded-season';

import { shadingsFrom, withShadings } from './shaded';
import {
  RECORDING,
  SEASON_DAYS,
  aloneInABed,
  answeredOn,
  cardsOf,
  drawn,
  firstCardOf,
  mostToOnePlant,
  shortestGapForOnePlant,
  stageOf,
  walked,
} from './walk.test-helper';

/**
 * A bed under the summer, walked through a real season on the path the app
 * itself takes.
 *
 * `packages/task-engine/src/generate.test.ts` proves the rule raises one card
 * for a bed and holds the next one back while the cloth is up. This proves the
 * loop closes on the phone: the gardener answers the card, the answer reaches
 * the garden, and it is there to be read on the next morning's pass, through
 * `season/shaded.ts`, `season/replan.ts` and the guard the store makes.
 *
 * **The two walks are the app as it ships against the app with this one bridge
 * taken out**, which is what `season/walk.test-helper.ts` provides. That second
 * walk is the app exactly as it stood before this bridge existed.
 *
 * The garden is radish sowing its succession, because radish is the crop the
 * heat group was built for, the committed Minneapolis recording runs well above
 * its 26.7 C onset for weeks at a time, and the chain keeps a plant standing in
 * the bed from March to October. One crop in one bed, so nothing else competes
 * for the volume cap and a count is a property of the rule rather than of the
 * day it landed on.
 */

/** What one plant of a stored season says about the shade over it. */
function shadedUntil(wire: WireSeededSeason, plantingId: string): string | undefined {
  return wire.spaces
    .flatMap((space) => space.plantings)
    .find((planting) => planting.id === plantingId)?.shade_up_until;
}

/** How many plants of a stored season carry a day the shade is up until. */
function bedsThatRememberTheCloth(wire: WireSeededSeason): number {
  return wire.spaces
    .flatMap((space) => space.plantings)
    .filter((planting) => planting.shade_up_until !== undefined).length;
}

/** The garden every count below is made on: one radish bed, sowing its succession. */
const RADISH = aloneInABed('radish', 'sown', 'planned');

/** The whole season walked both ways, which is what the counts are read off. */
const WITHOUT = walked(RADISH, 'shading');
const WITH = walked(RADISH, null);

describe('one radish bed sowing a succession, over the whole committed recording', () => {
  it('plans the whole season the recording covers', () => {
    // The denominator under every count below. A short plan would make all of
    // them agree with each other at nearly nothing.
    expect(RECORDING.days).toHaveLength(SEASON_DAYS);
    expect(RADISH.days).toHaveLength(SEASON_DAYS);
  });

  it('asks for shade at all, which is what makes every claim below about something', () => {
    expect(cardsOf(WITH, 'heat.protect')).toBeGreaterThan(1);
  });

  it('never hands the same bed a cover card the morning after the last one', () => {
    // The finding, stated as a measurement on the phone. A gap of one day is
    // the gardener being asked to shade a bed they shaded yesterday, and it is
    // what this season was full of: eighteen of the twenty-three cards one
    // radish batch was ever handed were this one sentence.
    //
    // No plant is handed two at all since 29 August 2026, so the shortest gap
    // is null rather than a number. A card the pass replaced or took back
    // leaves the plan the phone draws, so the two rows one spell used to leave
    // behind are now one standing card; see the claim under this one.
    const gap = shortestGapForOnePlant(WITH, 'heat.protect');

    expect(gap === null || gap > 1).toBe(true);
  });

  it('asks any one bed for cover once per spell, and never twice for one', () => {
    // Per plant, because the chain sows a fresh batch every ten days and each
    // batch stands through its own share of the summer. One is what the hottest
    // of them is asked, which is one card standing over one spell.
    //
    // The claim that stops the gap above being vacuous. Read together they say
    // the season really does ask for cover, five times over five batches, and
    // that no batch is ever asked twice.
    expect(cardsOf(WITH, 'heat.protect')).toBeGreaterThan(1);
    expect(mostToOnePlant(WITH, 'heat.protect')).toBe(1);
  });

  it('leaves the picking alone, because picking is not shading', () => {
    expect(cardsOf(WITH, 'harvest')).toBeGreaterThan(1);
  });
});

describe('what the record of the shade is worth on the phone', () => {
  it('leaves the day the cloth is up until on the beds that were covered', () => {
    // Nothing at all before, for the life of the app, which is the whole finding.
    expect(bedsThatRememberTheCloth(WITHOUT.wire)).toBe(0);
    expect(bedsThatRememberTheCloth(WITH.wire)).toBeGreaterThan(1);
  });

  it('hands the phone itself the same season either way, and that is the point', () => {
    // The phone's own list of open jobs holds a card from the morning it is
    // released to the moment its window shuts, whether or not it was answered,
    // so the window running to the end of the spell is already enough here and
    // the record changes nothing a gardener holding this phone would see.
    //
    // It is the two paths that read released work alone that need it: the
    // season simulator counts a card open only while it is unanswered, and
    // `apps/engine` reads tasks still at `released`. Measured on the standard
    // Minneapolis fixture on 21 August 2026: with the record, a diligent season
    // asks for cover fourteen times; with it taken out and everything else the
    // same, seventy-eight, which is where this began. So this equality is the
    // claim that the record is inert on the phone rather than that it is idle.
    expect(cardsOf(WITH, 'heat.protect')).toBe(cardsOf(WITHOUT, 'heat.protect'));
    expect(cardsOf(WITH, 'harvest')).toBe(cardsOf(WITHOUT, 'harvest'));
  });

  it('ends the season with the bed where the season without the bridge left it', () => {
    // The claim that stops every count above being bought with a garden that
    // stopped growing.
    expect(stageOf(WITH)).toBe(stageOf(WITHOUT));
  });
});

/**
 * The same bed with the radish already standing in it and already at risk.
 *
 * A bed whose seed is not in the ground yet is offered nothing on its first
 * morning, so the plan the rule below is read against has to be one holding
 * cards. The season this garden runs is a short one and is never walked here.
 */
const STANDING = aloneInABed('radish', 'vegetative', 'active');

describe('shadingsFrom', () => {
  it('says nothing at all while nothing has been answered', () => {
    expect(shadingsFrom(drawn(STANDING), [])).toStrictEqual([]);
  });

  it('reads the card’s own last usable day rather than the day it was answered', () => {
    const card = firstCardOf(STANDING, 'heat.protect');
    const [shading] = shadingsFrom(drawn(STANDING), [answeredOn(card.id, card.date)]);

    expect(shading?.family).toBe('heat.protect');
    // The window's last usable day, which is the last day the forecast had this
    // crop above its own onset. At or after the day it was answered on, never
    // before it.
    expect(shading?.until).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect((shading?.until ?? '') >= card.date).toBe(true);
  });

  it('says nothing about a job of any other family', () => {
    const card = firstCardOf(STANDING, 'water.outdoor');

    expect(shadingsFrom(drawn(STANDING), [answeredOn(card.id, card.date)])).toStrictEqual([]);
  });
});

describe('withShadings', () => {
  /** The bed the walk starts from, which is the only plant in it on day one. */
  const FIRST_PLANT = 'planting-radish';

  /** One record of the shade going up over that bed, to the day named. */
  function shadingUntil(until: string) {
    return {
      spaceId: RADISH.spaces[0]?.id ?? '',
      plantingId: FIRST_PLANT,
      family: 'heat.protect' as const,
      until,
    };
  }

  it('hands the same season back where there is nothing to write', () => {
    expect(withShadings(RADISH, [])).toBe(RADISH);
  });

  it('hands the same season back where the bed already knows a further day', () => {
    const first = withShadings(RADISH, [shadingUntil('2027-07-20')]);
    const backwards = withShadings(first, [shadingUntil('2027-07-10')]);

    expect(backwards).toBe(first);
    expect(shadedUntil(first, FIRST_PLANT)).toBe('2027-07-20');
  });
});
