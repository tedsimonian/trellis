import { WATERS_THE_PLANT_BY_FAMILY, type TaskFamily } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog } from '../record/answers';

import {
  FIRST_DAY,
  RECORDING,
  SEASON_DAYS,
  TWIN,
  aTwinIn,
  aloneInABed,
  answeredOn,
  cardsOf,
  drawn,
  firstCardOf,
  mostToOnePlant,
  plantingIn,
  shortestGapForOnePlant,
  stageOf,
  walked,
} from './walk.test-helper';
import { wateringsFrom, withWaterings } from './watered';

/**
 * A plant the gardener has just watered, walked through a real season on the
 * path the app itself takes.
 *
 * `packages/task-engine/src/watering.test.ts` proves the two rules hold their
 * card back on `last_watered_on`. This proves the loop closes on the phone: the
 * gardener answers the card, the answer reaches the garden, and the rule reads it
 * on the next morning's pass, through `season/watered.ts`, `season/replan.ts` and
 * the guard the store makes, which is exactly what `record/use-new-answers.ts`
 * fires.
 *
 * **The two walks are the app as it ships against the app with this one bridge
 * taken out**, which is what `season/walk.test-helper.ts` provides. That second
 * walk is the app exactly as it stood before 21 August 2026: five bridges, none
 * of which wrote the field, so both watering rules held on a value that was
 * `undefined` for the life of the app.
 *
 * The garden is one cherry tomato alone outdoors, which is the same garden
 * `season/once.test.ts` counts on. Alone, because nothing else then competes for
 * the volume cap and the count is a property of the rule rather than of the day
 * it landed on.
 */

/**
 * The shortest gap a cherry tomato's record ever asks between two waterings.
 *
 * Two days, at `sown`, `germinated` and `seedling`; three from `vegetative`
 * onward. Stated here and checked against the curated record by the first case
 * below, so a recuration that moved it fails loudly rather than quietly making
 * every gap claim vacuous.
 */
const TOMATO_SHORTEST_CADENCE = 2;

/** What one plant of a stored season says about the last time it was watered. */
function wateredOn(wire: WireSeededSeason, plantingId: string): string | undefined {
  return plantingIn(wire, plantingId).last_watered_on;
}

/** The garden every count below is made on, chosen and not yet in the ground. */
const TOMATO_ALONE = aloneInABed('cherry-tomato', 'sown', 'planned');

/**
 * The same bed with the plant already standing and wanting water.
 *
 * The claims about the fold itself are made against a plan that offers a
 * watering card on its very first morning, because a chosen plant has to be sown
 * before one is offered at all.
 */
const TOMATO_STANDING = aloneInABed('cherry-tomato', 'vegetative', 'active');

/** The whole season walked both ways, which is what the counts are read off. */
const WITHOUT = walked(TOMATO_ALONE, 'watering');
const WITH = walked(TOMATO_ALONE, null);

describe('the cadence every curated record states', () => {
  it('is stated by this crop, so the claims below are about something', () => {
    const stated = TOMATO_ALONE.crops['cherry-tomato']?.stages
      .map((stage) => stage.task_cadence_days)
      .filter((days): days is number => days !== undefined);
    expect(stated?.length).toBeGreaterThan(0);
    expect(Math.min(...(stated ?? []))).toBe(TOMATO_SHORTEST_CADENCE);
  });
});

describe('a cherry tomato alone outdoors, over the whole committed recording', () => {
  it('plans the whole season the recording covers', () => {
    // The denominator under every count below. A short plan would make all of
    // them agree with each other at nearly nothing.
    expect(RECORDING.days).toHaveLength(SEASON_DAYS);
    expect(TOMATO_ALONE.days).toHaveLength(SEASON_DAYS);
  });

  it('handed the same plant a watering card the morning after one was answered', () => {
    // The defect, stated as the baseline. A gap of one day is a card handed over
    // on the morning after the gardener said they watered, on a record whose
    // shortest cadence is two.
    expect(shortestGapForOnePlant(WITHOUT, 'water.outdoor')).toBe(1);
  });

  it('never hands one over sooner than the record says the plant wants water', () => {
    const gap = shortestGapForOnePlant(WITH, 'water.outdoor');
    expect(gap).not.toBeNull();
    expect(gap).toBeGreaterThanOrEqual(TOMATO_SHORTEST_CADENCE);
  });

  it('still asks for water many times over the season', () => {
    // The half that matters most. A fix that silenced the largest family in the
    // product would be worse than the defect it cured, so the claim above is
    // only worth anything beside this one.
    expect(mostToOnePlant(WITH, 'water.outdoor')).toBeGreaterThan(20);
  });

  it('asks fewer times than it did, because the record now says it was watered', () => {
    expect(mostToOnePlant(WITH, 'water.outdoor')).toBeLessThan(
      mostToOnePlant(WITHOUT, 'water.outdoor'),
    );
  });

  it('leaves the day of the last watering on the plant', () => {
    // Nothing at all before, for the life of the app, which is the whole finding.
    expect(wateredOn(WITHOUT.wire, 'planting-cherry-tomato')).toBeUndefined();
    expect(wateredOn(WITH.wire, 'planting-cherry-tomato')).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
  });

  it('leaves the picking alone, because picking is not watering', () => {
    expect(cardsOf(WITHOUT, 'harvest')).toBeGreaterThan(1);
    expect(cardsOf(WITH, 'harvest')).toBeGreaterThan(1);
  });

  it('ends the season with the plant where the season without the bridge left it', () => {
    // The claim that stops the counts above being bought with a garden that
    // stopped growing. Holding a card back must take the card away and nothing
    // else.
    expect(stageOf(WITH)).toBe(stageOf(WITHOUT));
  });
});

/** The same bed under glass, where rain can never satisfy the job instead. */
const TOMATO_UNDER_GLASS = underGlass(aloneInABed('cherry-tomato', 'vegetative', 'active'));

/** That season walked both ways, which is where the greenhouse counts come from. */
const GLASS_WITHOUT = walked(TOMATO_UNDER_GLASS, 'watering');
const GLASS_WITH = walked(TOMATO_UNDER_GLASS, null);

/**
 * The same garden with its one space moved into a greenhouse.
 *
 * The profile is `data/fixtures/minneapolis-greenhouse.yaml`'s own, which is the
 * unheated house the simulator already walks, so the claims below are about a
 * greenhouse somebody could actually have rather than one invented here.
 */
function underGlass(wire: WireSeededSeason): WireSeededSeason {
  return {
    ...wire,
    spaces: wire.spaces.map((space) => ({
      ...space,
      exposure: 'greenhouse' as const,
      placement: 'greenhouse_interior' as const,
      greenhouse: {
        structure: 'freestanding_polycarbonate' as const,
        heating: 'none' as const,
        ventilation: 'manual_vents_only' as const,
        shading: 'none' as const,
        thermometer: 'min_max_thermometer' as const,
        glazing_layers: 1,
        floor_area_m2: 6,
      },
    })),
  };
}

describe('the same plant under glass, where nothing but a person waters it', () => {
  it('is the second rule and it was just as dead', () => {
    // `ruleWaterGreenhouse` reads the same field. Measured on 21 August 2026: an
    // aubergine under glass over this recording was handed 214 watering cards,
    // 207 of them on the morning after the last.
    expect(shortestGapForOnePlant(GLASS_WITHOUT, 'water.greenhouse')).toBe(1);
  });

  it('never hands one over sooner than the record says the plant wants water', () => {
    const gap = shortestGapForOnePlant(GLASS_WITH, 'water.greenhouse');
    expect(gap).not.toBeNull();
    expect(gap).toBeGreaterThanOrEqual(TOMATO_SHORTEST_CADENCE);
  });

  it('still asks for water many times over the season', () => {
    expect(mostToOnePlant(GLASS_WITH, 'water.greenhouse')).toBeGreaterThan(20);
  });
});

describe('wateringsFrom', () => {
  it('says nothing at all while nothing has been answered', () => {
    expect(wateringsFrom(drawn(TOMATO_STANDING), [])).toStrictEqual([]);
  });

  it('reads the plant, the family and the day off the job the gardener answered', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const [watering] = wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    expect(watering).toStrictEqual({
      spaceId: card.garden_space_id,
      plantingId: card.planting_id,
      family: 'water.outdoor',
      on: card.date,
    });
  });

  it('says nothing about a job that is not a watering', () => {
    const card = firstCardOf(TOMATO_STANDING, 'prune.pinch');
    expect(wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)])).toStrictEqual(
      [],
    );
  });

  it('says nothing about a job the gardener answered and then took back', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const log: AnswerLog = [
      answeredOn(card.id, card.date),
      { answer: 'declined', taskId: card.id, answeredOn: card.date, occurredAt: card.date },
    ];
    expect(wateringsFrom(drawn(TOMATO_STANDING), log)).toStrictEqual([]);
  });

  it('says nothing about a job the plan no longer holds', () => {
    expect(
      wateringsFrom(drawn(TOMATO_STANDING), [answeredOn('a-job-nobody-planned', FIRST_DAY)]),
    ).toStrictEqual([]);
  });

  it('reads the answer off the table both the app and the server read', () => {
    // The table is the one declaration, so a fourth watering family added to the
    // enumeration reaches this fold and the server's own derivation together.
    const watering = Object.entries(WATERS_THE_PLANT_BY_FAMILY)
      .filter(([, waters]) => waters)
      .map(([family]) => family as TaskFamily);
    expect([...watering].sort()).toStrictEqual([
      'water.greenhouse',
      'water.indoor',
      'water.outdoor',
    ]);
  });
});

describe('withWaterings', () => {
  it('hands the same season back where nothing was watered', () => {
    expect(withWaterings(TOMATO_STANDING, [])).toBe(TOMATO_STANDING);
  });

  it('writes the day the gardener says they watered on the plant', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const written = withWaterings(
      TOMATO_STANDING,
      wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]),
    );
    expect(wateredOn(written, card.planting_id ?? '')).toBe(card.date);
  });

  it('takes the later day when the same log is folded again with a newer answer', () => {
    // The whole difference from `season/once.ts`, which keeps its first day.
    // Watering is a thing that happens again, so the latest answer is the true
    // one and a season replayed on a later day has to move with it.
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const waterings = wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    const once = withWaterings(TOMATO_STANDING, waterings);
    const later = waterings.map((watering) => ({ ...watering, on: '2027-12-25' }));

    expect(wateredOn(withWaterings(once, later), card.planting_id ?? '')).toBe('2027-12-25');
  });

  it('hands the same season back when the plant already knows that day', () => {
    // Object identity, because this is what stops a rebuild and a device write
    // firing on every ordinary morning. Replaying a season of waterings must
    // cost one comparison each and not one replan each.
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const waterings = wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    const once = withWaterings(TOMATO_STANDING, waterings);
    expect(withWaterings(once, waterings)).toBe(once);
  });

  it('refuses to be pulled backwards by an answer given late', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    const waterings = wateringsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    const once = withWaterings(TOMATO_STANDING, waterings);
    const earlier = waterings.map((watering) => ({ ...watering, on: FIRST_DAY }));

    expect(withWaterings(once, earlier)).toBe(once);
  });

  it('waters the one plant the card was about and never the bed', () => {
    // The same reading `season/once.ts` takes and the opposite of a supply job:
    // a crop's seed is bought once for the whole bed, and a can of water goes on
    // one plant.
    const twoPlants = aTwinIn(TOMATO_STANDING);
    const card = firstCardOf(twoPlants, 'water.outdoor');
    const written = withWaterings(
      twoPlants,
      wateringsFrom(drawn(twoPlants), [answeredOn(card.id, card.date)]),
    );
    expect(wateredOn(written, card.planting_id ?? '')).toBe(card.date);
    expect(wateredOn(written, TWIN)).toBeUndefined();
  });
});
