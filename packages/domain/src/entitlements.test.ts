import { describe, expect, it } from 'vitest';

import {
  FREE_GARDEN_SPACES,
  FREE_HEALTHY_VERDICTS,
  LIFETIME_FREE_DIAGNOSES,
  MVP_ALLOWANCES,
  PLAN_ALLOWANCES,
  TRIAL_DAYS,
  allowancesInForce,
  capState,
  containerCount,
  gardenScale,
  grantSurvives,
  payerForDiagnosis,
  tierOn,
  trialDaysLeft,
  type PlanAllowances,
} from './entitlements.js';
import { gardenSpaceSchema, type GardenSpace } from './garden.js';

/**
 * The captain's seven money numbers, and the one rule that is easiest to get
 * wrong: the entitlement and the drawing count different things.
 */

/** A space that parses, varied by whatever a case is about. */
function spaceOf(
  id: string,
  containers: readonly { readonly id: string; readonly quantity: number }[],
  plantings: readonly {
    readonly id: string;
    readonly containerId: string;
    readonly quantity: number;
  }[],
): GardenSpace {
  return gardenSpaceSchema.parse({
    id,
    name: id,
    exposure: 'outdoor',
    placement: 'backyard',
    location: {
      label: 'Minneapolis, MN',
      latitude: 44.98,
      longitude: -93.26,
      timezone: 'America/Chicago',
      country: 'US',
      source: 'manual',
    },
    sun_hours_estimate: 7,
    shade_level: 'light',
    grow_light: 'none',
    containers: containers.map((container) => ({
      id: container.id,
      kind: 'grow_bag',
      label: container.id,
      depth_cm: 30,
      quantity: container.quantity,
    })),
    plantings: plantings.map((planting) => ({
      id: planting.id,
      container_id: planting.containerId,
      crop_slug: 'radish',
      quantity: planting.quantity,
      source: 'seed',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-15',
    })),
  });
}

/** One bed of thirty radishes, in three grow bags, which is one sowing. */
const ONE_ROW_OF_THIRTY = spaceOf(
  'space-1',
  [{ id: 'bags', quantity: 3 }],
  [{ id: 'row', containerId: 'bags', quantity: 30 }],
);

describe('the figures the captain settled', () => {
  it('holds three spaces, three containers and ten plantings on the free plan', () => {
    expect(PLAN_ALLOWANCES.free.garden).toEqual({ spaces: 3, containers: 3, plantings: 10 });
  });

  it('takes the space figure from the constant that carries its reasoning', () => {
    // The figure is the last count at which the app still draws a way in to
    // adding a space, so it is a named constant with that reasoning on it
    // rather than a literal in the table. `apps/app/src/entitlement/caps.test.ts`
    // is where the ladder and this figure are held to each other.
    expect(PLAN_ALLOWANCES.free.garden.spaces).toBe(FREE_GARDEN_SPACES);
  });

  it('sets no garden ceiling on the paid plan, because the captain set none', () => {
    expect(PLAN_ALLOWANCES.paid.garden).toEqual({
      spaces: null,
      containers: null,
      plantings: null,
    });
  });

  it('pays for four free review cycles over a rolling thirty days', () => {
    expect(PLAN_ALLOWANCES.free.aiReviewCycles).toEqual({
      count: 4,
      window: { kind: 'rolling_days', days: 30 },
    });
  });

  it('includes eight paid photo diagnoses a calendar month', () => {
    expect(PLAN_ALLOWANCES.paid.photoDiagnoses).toEqual({
      count: 8,
      window: { kind: 'calendar_month' },
    });
  });

  it('meters no photo diagnosis on the free plan, which has the lifetime grant instead', () => {
    expect(PLAN_ALLOWANCES.free.photoDiagnoses).toBeNull();
    expect(LIFETIME_FREE_DIAGNOSES).toBe(1);
  });

  it('runs the trial for fourteen days and gives one free healthy verdict', () => {
    expect(TRIAL_DAYS).toBe(14);
    expect(FREE_HEALTHY_VERDICTS).toBe(1);
  });

  it('carries the grant on the table, so the two figures are reachable from it', () => {
    // Both were module constants read straight by `payerForDiagnosis` and
    // `grantSurvives` until 20 August 2026, which put them out of
    // `allowancesInForce`'s reach. The figures did not move.
    expect(PLAN_ALLOWANCES.free.diagnosisGrant).toEqual({
      lifetime: LIFETIME_FREE_DIAGNOSES,
      healthyVerdicts: FREE_HEALTHY_VERDICTS,
    });
  });

  it('repeats it on the paid plan, because the grant belongs to the account', () => {
    // The grant survives a trial, so a gardener the trial has made paid still
    // has it waiting. The two constants already answered for both tiers, so the
    // paid row states what a paid gardener already had.
    expect(PLAN_ALLOWANCES.paid.diagnosisGrant).toEqual(PLAN_ALLOWANCES.free.diagnosisGrant);
  });
});

describe('what is in force while the MVP is being tested', () => {
  it('meters no count at all, and says so with an absence rather than a big number', () => {
    // The captain's direction of 18 August 2026. Null is the shape `Ceiling`
    // already publishes for a count a plan does not meter, and every reader
    // already treats it as offer everything, so nothing had to learn a new
    // state. A large number would leave the gardener counted against a total
    // and one step from a paywall nobody can reach.
    expect(MVP_ALLOWANCES.garden).toEqual({ spaces: null, containers: null, plantings: null });
  });

  it('meters neither feature, and holds no figure the free plan set', () => {
    // Both read the free tier until 19 August 2026, which left four AI review
    // cycles per rolling thirty days inside the table that exists because the
    // MVP has no ceilings. Nothing reads either meter, so no gardener met one,
    // and this is the gate that keeps a reader from meeting one later. Null is
    // not unlimited on a meter, which is why neither is a number: see
    // `MVP_ALLOWANCES` for the shape that has to change the day one of these
    // features is built while the MVP runs.
    expect(MVP_ALLOWANCES.aiReviewCycles).toBeNull();
    expect(MVP_ALLOWANCES.photoDiagnoses).toBeNull();
    expect(MVP_ALLOWANCES.aiReviewCycles).not.toBe(PLAN_ALLOWANCES.free.aiReviewCycles);
  });

  it('puts no count on the grant either, which is the only thing that ever answers', () => {
    // With both meters null the grant is what pays for every photo diagnosis,
    // so a count on it is the last ceiling the MVP could still meet. Null is
    // `Ceiling`'s own no-ceiling rather than the meters' pays-for-none: the
    // grant counts what has been spent, so nothing had to learn a new state.
    expect(MVP_ALLOWANCES.diagnosisGrant).toEqual({ lifetime: null, healthyVerdicts: null });
  });

  it('pays for a photo diagnosis however many the gardener has already had', () => {
    const mvp = allowancesInForce('free', false);
    expect(payerForDiagnosis({ tier: 'free', usedInWindow: 0, grantSpent: 0 }, mvp)).toBe('grant');
    // The one this whole change is about: the second answered `none` while the
    // grant was a module constant, on the table that locks nothing.
    expect(payerForDiagnosis({ tier: 'free', usedInWindow: 0, grantSpent: 1 }, mvp)).toBe('grant');
    expect(payerForDiagnosis({ tier: 'free', usedInWindow: 9, grantSpent: 40 }, mvp)).toBe('grant');
  });

  it('never spends the grant on a healthy verdict, however many have been healthy', () => {
    expect(grantSurvives('healthy', 0, MVP_ALLOWANCES)).toBe(true);
    expect(grantSurvives('healthy', 12, MVP_ALLOWANCES)).toBe(true);
  });

  it('reaches no ceiling however much garden it is given', () => {
    const huge = gardenScale([ONE_ROW_OF_THIRTY, ONE_ROW_OF_THIRTY, ONE_ROW_OF_THIRTY]);
    for (const cap of ['spaces', 'containers', 'plantings'] as const) {
      expect(capState(huge, MVP_ALLOWANCES, cap)).toEqual({
        held: huge[cap],
        ceiling: null,
        left: null,
        reached: false,
      });
    }
  });
});

describe('turning plans back on', () => {
  it("is one argument, and the captain's own figures answer again", () => {
    // The whole of the reversal. Nothing else moves: the table above is
    // untouched, every function still takes an allowance as an argument, and
    // `apps/app/src/entitlement/plan.ts` is the one call site.
    expect(allowancesInForce('free', true)).toBe(PLAN_ALLOWANCES.free);
    expect(allowancesInForce('paid', true)).toBe(PLAN_ALLOWANCES.paid);
  });

  it('answers with the unmetered table for either tier while they are off', () => {
    expect(allowancesInForce('free', false)).toBe(MVP_ALLOWANCES);
    expect(allowancesInForce('paid', false)).toBe(MVP_ALLOWANCES);
  });

  it('brings back a refusal a free garden really would meet', () => {
    // The concept proved end to end rather than by reading a table: three
    // spaces is what the free plan holds, and it is held again the moment the
    // switch is on.
    const three = gardenScale([ONE_ROW_OF_THIRTY, ONE_ROW_OF_THIRTY, ONE_ROW_OF_THIRTY]);
    expect(capState(three, allowancesInForce('free', true), 'spaces').reached).toBe(true);
    expect(capState(three, allowancesInForce('free', false), 'spaces').reached).toBe(false);
    expect(three.spaces).toBe(FREE_GARDEN_SPACES);
  });
});

describe('the two counts, which are two questions', () => {
  it('counts a row of thirty radishes as one planting', () => {
    expect(gardenScale([ONE_ROW_OF_THIRTY]).plantings).toBe(1);
  });

  it('counts the thirty plants that same row holds, which the entitlement never reads', () => {
    // The number the drawing works from. `plantCount` in the app is what reads
    // it, and it is deliberately not what the ceiling above is measured against.
    const [planting] = ONE_ROW_OF_THIRTY.plantings;
    expect(planting?.quantity).toBe(30);
  });

  it('counts individual containers rather than container records', () => {
    expect(containerCount(ONE_ROW_OF_THIRTY)).toBe(3);
    expect(ONE_ROW_OF_THIRTY.containers).toHaveLength(1);
    expect(gardenScale([ONE_ROW_OF_THIRTY]).containers).toBe(3);
  });

  it('adds the counts up across every space', () => {
    const second = spaceOf(
      'space-2',
      [{ id: 'pot', quantity: 2 }],
      [
        { id: 'a', containerId: 'pot', quantity: 1 },
        { id: 'b', containerId: 'pot', quantity: 1 },
      ],
    );
    expect(gardenScale([ONE_ROW_OF_THIRTY, second])).toEqual({
      spaces: 2,
      containers: 5,
      plantings: 3,
    });
  });

  it('is nought on every count for a gardener with no garden', () => {
    expect(gardenScale([])).toEqual({ spaces: 0, containers: 0, plantings: 0 });
  });
});

describe('where a garden stands against a ceiling', () => {
  const FREE = PLAN_ALLOWANCES.free;

  it('reaches the space ceiling on the last space the plan holds', () => {
    expect(capState({ spaces: 3, containers: 1, plantings: 0 }, FREE, 'spaces')).toEqual({
      held: 3,
      ceiling: 3,
      left: 0,
      reached: true,
    });
  });

  it('leaves room under a ceiling', () => {
    expect(capState({ spaces: 1, containers: 1, plantings: 4 }, FREE, 'plantings')).toEqual({
      held: 4,
      ceiling: 10,
      left: 6,
      reached: false,
    });
  });

  it('never reports a negative remainder for a garden already past a ceiling', () => {
    // Reachable only by a plan changing under a garden that was built on a
    // wider one. The gardener keeps everything they have; what stops is adding.
    const over = capState({ spaces: 1, containers: 9, plantings: 0 }, FREE, 'containers');
    expect(over.left).toBe(0);
    expect(over.reached).toBe(true);
  });

  it('reaches nothing on a plan that sets no ceiling', () => {
    const paid = capState(
      { spaces: 40, containers: 400, plantings: 4000 },
      PLAN_ALLOWANCES.paid,
      'spaces',
    );
    expect(paid).toEqual({ held: 40, ceiling: null, left: null, reached: false });
  });
});

describe('changing a figure, which needs no migration and no code change', () => {
  /**
   * The same table with three different numbers in it.
   *
   * This is the whole proof that the figures are configuration. Nothing below
   * imports a schema, regenerates an artefact or reaches a database: the
   * ceilings are an argument, so a captain who moves one moves this table and
   * nothing else. `packages/db` holds the other half, which is that no
   * migration has a name for any of this.
   */
  const REVISED: PlanAllowances = {
    ...PLAN_ALLOWANCES.free,
    garden: { spaces: 6, containers: 6, plantings: 20 },
  };

  it('answers against whatever table it is given', () => {
    const scale = { spaces: 3, containers: 5, plantings: 12 };
    expect(capState(scale, PLAN_ALLOWANCES.free, 'spaces').reached).toBe(true);
    expect(capState(scale, REVISED, 'spaces').reached).toBe(false);
    expect(capState(scale, PLAN_ALLOWANCES.free, 'containers').left).toBe(0);
    expect(capState(scale, REVISED, 'containers').left).toBe(1);
    expect(capState(scale, PLAN_ALLOWANCES.free, 'plantings').reached).toBe(true);
    expect(capState(scale, REVISED, 'plantings').left).toBe(8);
  });

  it('leaves the published table untouched, so a revision is a table and not a mutation', () => {
    expect(PLAN_ALLOWANCES.free.garden).toEqual({ spaces: 3, containers: 3, plantings: 10 });
  });
});

describe('the trial', () => {
  const TRIALLING = { plan: 'free', trialStartedOn: '2027-04-01' } as const;

  it('pays the paid plan while it runs', () => {
    expect(tierOn(TRIALLING, '2027-04-01')).toBe('paid');
    expect(tierOn(TRIALLING, '2027-04-14')).toBe('paid');
  });

  it('ends on the fourteenth day and hands the gardener back to the free plan', () => {
    expect(trialDaysLeft(TRIALLING, '2027-04-14')).toBe(1);
    expect(trialDaysLeft(TRIALLING, '2027-04-15')).toBe(0);
    expect(tierOn(TRIALLING, '2027-04-15')).toBe('free');
  });

  it('counts nothing for a gardener who never started one', () => {
    expect(trialDaysLeft({ plan: 'free', trialStartedOn: null }, '2027-04-15')).toBe(0);
    expect(tierOn({ plan: 'free', trialStartedOn: null }, '2027-04-15')).toBe('free');
  });

  it('leaves a paying gardener paying once their trial has run out', () => {
    expect(tierOn({ plan: 'paid', trialStartedOn: '2027-04-01' }, '2027-05-01')).toBe('paid');
  });
});

describe('what pays for a photo diagnosis', () => {
  it('is the plan while the trial runs, so the trial never burns the grant', () => {
    const onTrial = { tier: 'paid', usedInWindow: 0, grantSpent: 0 } as const;
    expect(payerForDiagnosis(onTrial, PLAN_ALLOWANCES.paid)).toBe('plan');
  });

  it('leaves the grant waiting for a gardener who trials and declines', () => {
    const declined = { tier: 'free', usedInWindow: 0, grantSpent: 0 } as const;
    expect(payerForDiagnosis(declined, PLAN_ALLOWANCES.free)).toBe('grant');
  });

  it('is the grant once, and then nothing, on the free plan', () => {
    const spent = { tier: 'free', usedInWindow: 0, grantSpent: 1 } as const;
    expect(payerForDiagnosis(spent, PLAN_ALLOWANCES.free)).toBe('none');
  });

  it('runs out on the ninth diagnosis of a paid month', () => {
    const eighth = { tier: 'paid', usedInWindow: 7, grantSpent: 1 } as const;
    const ninth = { tier: 'paid', usedInWindow: 8, grantSpent: 1 } as const;
    expect(payerForDiagnosis(eighth, PLAN_ALLOWANCES.paid)).toBe('plan');
    expect(payerForDiagnosis(ninth, PLAN_ALLOWANCES.paid)).toBe('none');
  });
});

describe('the one free healthy verdict', () => {
  const FREE = PLAN_ALLOWANCES.free;

  it('leaves the grant unspent the first time a photo looks fine', () => {
    expect(grantSurvives('healthy', 0, FREE)).toBe(true);
  });

  it('spends it on the second healthy verdict', () => {
    expect(grantSurvives('healthy', 1, FREE)).toBe(false);
  });

  it('spends it on a verdict that found something, first time or not', () => {
    expect(grantSurvives('problem', 0, FREE)).toBe(false);
  });

  it('answers the same on the paid plan, because the grant belongs to the account', () => {
    expect(grantSurvives('healthy', 0, PLAN_ALLOWANCES.paid)).toBe(true);
    expect(grantSurvives('healthy', 1, PLAN_ALLOWANCES.paid)).toBe(false);
  });
});
