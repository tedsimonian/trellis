import { REPEAT_BY_FAMILY, type TaskFamily } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog } from '../record/answers';

import { oneTimeJobsFrom, withOneTimeJobs } from './once';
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
  stageOf,
  walked,
  type Walk,
} from './walk.test-helper';

/**
 * A job the gardener finishes once, walked through a real season on the path the
 * app itself takes.
 *
 * `packages/task-engine/src/once.test.ts` proves the validator refuses a settled
 * job, and `tools/simulate-season/src/a-job-done-once.test.ts` proves the loop
 * closes in the season simulator. Neither says anything about the phone: the app
 * builds one plan and rebuilds it when an answer moves the garden, and until this
 * landed no answer on the phone ever wrote `jobs_done`. So the same claim is made
 * again here, through `season/once.ts`, `season/replan.ts` and the guard the
 * store makes, which is exactly what `record/use-new-answers.ts` fires.
 *
 * The garden is one cherry tomato alone outdoors, over the committed 245 day
 * recording, which is the garden finding 2 of MVP walkthrough 7 was counted on.
 * Alone, because nothing else then competes for the volume cap and the count is a
 * property of the rule rather than of the day it landed on.
 *
 * **The two walks are the app as it ships against the app with this one bridge
 * taken out**, which is what `season/walk.test-helper.ts` provides. Every other
 * bridge runs in both, so a count that moves between them moved because of this
 * one. Both walks gained the watering bridge on 21 August 2026, which moved the
 * staking count on the unrecorded plant from 22 to 23: a watering card that
 * stops coming back gives its place in the gardener's week to the work behind
 * it, so more of the staking cards the rule raises are actually released.
 *
 * `season/use-once.test.tsx` is the same seam through two real providers and a
 * write to the device.
 */

/** Every one-time job a walk left recorded on the garden, as template identifiers. */
function recordedBy(walk: Walk): readonly string[] {
  return walk.wire.spaces
    .flatMap((space) => space.plantings)
    .flatMap((planting) => planting.jobs_done)
    .map((row) => row.template_id);
}

/** What one plant of a stored season records having finished. */
function recordOn(wire: WireSeededSeason, plantingId: string): readonly { on: string }[] {
  return plantingIn(wire, plantingId).jobs_done;
}

/** The garden every count below is made on, chosen and not yet in the ground. */
const TOMATO_ALONE = aloneInABed('cherry-tomato', 'sown', 'planned');

/**
 * The same bed with the plant already standing where a stake is wanted.
 *
 * The claims about the rule itself are made against a plan that offers a staking
 * card on its very first morning, because a chosen plant has to be sown, raised,
 * hardened off and planted out before one is offered at all.
 */
const TOMATO_STANDING = aloneInABed('cherry-tomato', 'vegetative', 'active');

/** The whole season walked both ways, which is what the counts are read off. */
const WITHOUT = walked(TOMATO_ALONE, 'settling');
const WITH = walked(TOMATO_ALONE, null);

describe('a cherry tomato alone outdoors, over the whole committed recording', () => {
  it('plans the whole season the recording covers', () => {
    // The denominator under every count below. A short plan would make all of
    // them agree with each other at nearly nothing.
    expect(RECORDING.days).toHaveLength(SEASON_DAYS);
    expect(TOMATO_ALONE.days).toHaveLength(SEASON_DAYS);
  });

  it('handed the gardener a staking card on many mornings before this existed', () => {
    // The defect, stated as the baseline. Finding 2 of MVP walkthrough 7 counted
    // twenty-six of these in the engine; this is the same garden counted on the
    // path a gardener actually takes, and the whole point of the claim below.
    expect(cardsOf(WITHOUT, 'support')).toBeGreaterThan(20);
  });

  it('asks for the stake once, now that the answer reaches the garden', () => {
    expect(cardsOf(WITH, 'support')).toBe(1);
  });

  it('records the one-time jobs on the plant and nothing else at all', () => {
    // A record written for a repeating family would silence it too, so this is
    // the other half of every claim below about a job that comes back.
    //
    // Two of them since 25 August 2026, and the second is the whole of what
    // `pot_on.into_a_bigger_pot` added: this plant is raised under cover, so it
    // is asked to move out of the tray it outgrew on the way to the bed. Sorted,
    // because the order is the order the season released them in and the claim
    // is about the set.
    expect([...recordedBy(WITH)].sort()).toStrictEqual([
      'pot_on.into_a_bigger_pot',
      'support.stake',
    ]);
    expect(recordedBy(WITHOUT)).toStrictEqual([]);
  });

  it('asks for the potting on once as well, and never before this bridge', () => {
    // The same claim the staking one makes, said about the family that had no
    // template at all until 25 August 2026. Without the bridge the answer never
    // reaches the garden, so the card comes back for the rest of the stage.
    expect(cardsOf(WITH, 'pot_on')).toBe(1);
    expect(cardsOf(WITHOUT, 'pot_on')).toBeGreaterThan(1);
  });

  it('leaves every watering alone, because a watering is a new job every time', () => {
    expect(cardsOf(WITHOUT, 'water.outdoor')).toBeGreaterThan(1);
    // At least as many, and in practice more: a staking card that stops coming
    // back gives its place in the gardener's week back to the work behind it.
    // See `rejectForVolume`.
    expect(cardsOf(WITH, 'water.outdoor')).toBeGreaterThanOrEqual(
      cardsOf(WITHOUT, 'water.outdoor'),
    );
  });

  it('leaves the pinching alone, because side shoots keep coming back', () => {
    expect(cardsOf(WITHOUT, 'prune.pinch')).toBeGreaterThan(1);
    expect(cardsOf(WITH, 'prune.pinch')).toBeGreaterThanOrEqual(cardsOf(WITHOUT, 'prune.pinch'));
  });

  it('asked that one plant for the stake twenty-three times, and now asks once', () => {
    // Per plant rather than per garden, because a one-time job is one per plant.
    // This bed holds one, so the two counts agree here and part company on the
    // succession chain below. Twenty-two before the watering bridge landed on
    // 21 August 2026 and twenty-three after it, because a watering card that
    // stops coming back gives its place in the week to the work behind it.
    expect(mostToOnePlant(WITHOUT, 'support')).toBe(23);
    expect(mostToOnePlant(WITH, 'support')).toBe(1);
  });

  it('ends the season with the plant where the season without the bridge left it', () => {
    // The claim that stops the count above being bought with a garden that
    // stopped growing. Retiring a card must take the card away and nothing else.
    expect(stageOf(WITH)).toBe(stageOf(WITHOUT));
  });
});

/** The same bed sown with the crop the thinning family was measured on. */
const RADISH_ALONE = aloneInABed('radish', 'sown', 'planned');

/** That season walked both ways, which is where the thinning counts come from. */
const RADISH_WITHOUT = walked(RADISH_ALONE, 'settling');
const RADISH_WITH = walked(RADISH_ALONE, null);

describe('a radish bed sowing a succession, over the same recording', () => {
  it('thins each batch once rather than the bed again and again', () => {
    // Counted per plant and never per garden. The chain sows a fresh batch every
    // time the gardener confirms the last one, and each batch is a plant of its
    // own that wants thinning once, so the count over the whole garden climbs
    // with the chain and says nothing about the rule.
    //
    // Both walks sit at one, and the walk without the bridge is the one that
    // moved. It stood at two until 21 August 2026, when one batch of the
    // thirteen was thinned on 9 May and again on 16 May. Grouping the two
    // weather covers per bed changed the season this is counted on: a week with
    // room in it confirms each sowing on the morning it is offered, so the chain
    // now runs to fifteen even batches ten days apart and every one of them is
    // thinned twelve days after it was sown. No batch is left standing at the
    // thinning stage across two closed windows, so there is no second card here
    // for the record to prevent. What the record is worth to a one-time job is
    // measured on the staking above, where it still takes twenty-three cards to
    // one.
    expect(mostToOnePlant(RADISH_WITH, 'thin')).toBe(1);
    expect(mostToOnePlant(RADISH_WITHOUT, 'thin')).toBe(1);
  });

  it('records the thinning against each batch it was actually done to', () => {
    expect(new Set(recordedBy(RADISH_WITH))).toStrictEqual(new Set(['thin.seedlings']));
    expect(recordedBy(RADISH_WITHOUT)).toStrictEqual([]);
  });

  it('leaves the watering of every batch alone', () => {
    // The plainest statement that a repeating family is not silenced: a batch is
    // still handed many waterings either way.
    //
    // Not an equality, and deliberately. Retiring the thinning card frees a
    // place in the gardener's week, so the two walks release different work on
    // different mornings and the chain they end up with is a different chain.
    // Two counts taken off two different gardens can only be compared for the
    // thing that is a property of the rule, which is whether the family still
    // fires at all.
    expect(mostToOnePlant(RADISH_WITHOUT, 'water.outdoor')).toBeGreaterThan(1);
    expect(mostToOnePlant(RADISH_WITH, 'water.outdoor')).toBeGreaterThan(1);
  });

  it('keeps sowing the chain, which is a job that comes back by design', () => {
    expect(cardsOf(RADISH_WITHOUT, 'sow.succession')).toBeGreaterThan(1);
    expect(cardsOf(RADISH_WITH, 'sow.succession')).toBeGreaterThan(1);
  });
});

describe('which families an answer is recorded for', () => {
  /** Every family either walked garden ever offered a card of. */
  const OFFERED = [...new Set([...WITHOUT.handed.keys(), ...RADISH_WITHOUT.handed.keys()])].sort();

  it('covers a spread of all three kinds a family can be', () => {
    // Without this the claim below could pass on a plan that only ever offered
    // one-time jobs, or only ever offered repeating ones.
    const kinds = new Set(OFFERED.map((family) => REPEAT_BY_FAMILY[family as TaskFamily]));
    expect(kinds).toStrictEqual(
      new Set(['once_per_planting', 'once_and_already_settled', 'as_often_as_it_applies']),
    );
  });

  it.each(OFFERED)('records an answer to a %s job only where the table says so', (family) => {
    // The one claim that reaches a family neither garden offered. `greenhouse.vent`
    // and the two indoor waterings want a greenhouse, and this is what covers
    // them: the answer is read off `REPEAT_BY_FAMILY` rather than off a list kept
    // beside it, so a family this walk never saw behaves as the table says.
    //
    // The plan is the one the gardener was actually holding that morning. The
    // season a walk ends on cannot stand in for it: a rebuild rewrites the day it
    // plans from, so an acquisition answered on a morning is gone from that
    // morning by the evening.
    const walk = cardsOf(WITHOUT, family) > 0 ? WITHOUT : RADISH_WITHOUT;
    const morning = walk.firstSeen.get(family);
    if (morning === undefined) throw new Error(`No morning offered a ${family} job.`);
    const found = oneTimeJobsFrom(drawn(morning.plan), [answeredOn(morning.card.id, morning.date)]);
    expect(found).toHaveLength(
      REPEAT_BY_FAMILY[family as TaskFamily] === 'once_per_planting' ? 1 : 0,
    );
  });
});

describe('oneTimeJobsFrom', () => {
  it('says nothing at all while nothing has been answered', () => {
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), [])).toStrictEqual([]);
  });

  it('reads the template and the day off the job the gardener answered', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const [job] = oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    expect(job).toStrictEqual({
      spaceId: card.garden_space_id,
      plantingId: card.planting_id,
      templateId: 'support.stake',
      on: card.date,
    });
  });

  it('says nothing about a job that comes back every time its rule fires', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)])).toStrictEqual(
      [],
    );
  });

  it('says nothing about a job the gardener answered and then took back', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const log: AnswerLog = [
      answeredOn(card.id, card.date),
      { answer: 'declined', taskId: card.id, answeredOn: card.date, occurredAt: card.date },
    ];
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), log)).toStrictEqual([]);
  });

  it('says nothing about a job the plan no longer holds', () => {
    expect(
      oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn('a-job-nobody-planned', FIRST_DAY)]),
    ).toStrictEqual([]);
  });
});

describe('withOneTimeJobs', () => {
  it('hands the same season back where nothing was settled', () => {
    expect(withOneTimeJobs(TOMATO_STANDING, [])).toBe(TOMATO_STANDING);
  });

  it('writes the day the gardener says the work happened on the plant', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const written = withOneTimeJobs(
      TOMATO_ALONE,
      oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]),
    );
    expect(recordOn(written, card.planting_id ?? '')).toStrictEqual([
      { template_id: 'support.stake', on: card.date },
    ]);
  });

  it('keeps the first day when the same answer is folded a second time', () => {
    // The first answer is the true one, which is why `set_job_done` in
    // `0030_a_job_done_once_stays_done.sql` is `ON CONFLICT DO NOTHING`. A whole
    // log replayed on a later day must not move a fact about a day that has
    // already happened.
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const jobs = oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    const once = withOneTimeJobs(TOMATO_STANDING, jobs);
    const later = jobs.map((job) => ({ ...job, on: '2027-12-25' }));

    expect(withOneTimeJobs(once, later)).toBe(once);
    expect(recordOn(once, card.planting_id ?? '')[0]?.on).toBe(card.date);
  });

  it('settles the one plant the work was done to and never the bed', () => {
    // The difference from `season/stocked.ts`, which settles every plant sharing
    // a crop or a container: a crop's seed is bought once, and a stake is driven
    // in next to one plant.
    const twoPlants = aTwinIn(TOMATO_STANDING);
    const card = firstCardOf(twoPlants, 'support');
    const written = withOneTimeJobs(
      twoPlants,
      oneTimeJobsFrom(drawn(twoPlants), [answeredOn(card.id, card.date)]),
    );
    expect(recordOn(written, card.planting_id ?? '')).toHaveLength(1);
    expect(recordOn(written, TWIN)).toStrictEqual([]);
  });
});
