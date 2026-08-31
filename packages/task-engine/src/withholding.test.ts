import {
  TASK_FAMILY_VALUES,
  TASK_VOLUME_CAPS,
  WEEKLY_RELEASE_CAP_BY_TIME_BUDGET,
  WITHHOLDING_COST_BY_FAMILY,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * What the volume cap is and is not allowed to withhold.
 *
 * The captain settled it on 20 August 2026: a sowing and a hardening-off day may
 * not be withheld by the cap. Measured before it, on nine crops in one outdoor
 * bed with every card answered: one fourteen-day hardening run took eighty-six
 * days, and under glass three of the nine plants stood at `planned` after two
 * hundred and forty-five days because only three indoor sowing cards were ever
 * released for the seven crops that needed one.
 *
 * Four claims here and they are the four the decision has to hold: one crop is
 * unchanged, nine crops all get sown, a week that overflows still gets its
 * plants, and a watering is capped exactly as it always was.
 */

/** The nine crops the walkthrough put in one bed, in the order it named them. */
const NINE: readonly string[] = [
  'aubergine',
  'basil',
  'broccoli',
  'cabbage',
  'cauliflower',
  'celosia',
  'cherry-tomato',
  'kale',
  'sweet-pepper',
];

/**
 * 1 March, which is the morning the nine-crop walk starts on.
 *
 * Five of the nine have an indoor sowing window open on it, which is what makes
 * the day a contest: five cards a plant's whole season stands behind, against a
 * per-day cap of three.
 */
const FIRST_MORNING = '2027-03-01';

/** The seven days a forecast issued that morning covers. */
const MARCH_DATES: readonly string[] = [
  '2027-03-01',
  '2027-03-02',
  '2027-03-03',
  '2027-03-04',
  '2027-03-05',
  '2027-03-06',
  '2027-03-07',
];

/** A cold Minneapolis start, which is what the archived recording holds for it. */
const MARCH_WEATHER = { temperature_min_c: -6, temperature_max_c: 2, soil_temperature_c: 1 };

/**
 * A bed of chosen crops on their first morning, none of them in the ground.
 *
 * `planned` is the state a sowing job is generated for, so a bed of them is a
 * bed where every plant's whole season is waiting on one card.
 */
async function chosenBed(
  slugs: readonly string[],
  overrides: Partial<GenerationContext> = {},
): Promise<GenerationContext> {
  const plantings = slugs.map((slug) =>
    planting({ id: `p-${slug}`, crop_slug: slug, stage_entered_on: FIRST_MORNING }),
  );
  return contextAt(FIRST_MORNING, plantings, {
    forecast: forecastFrom(
      MARCH_DATES,
      MARCH_DATES.map(() => MARCH_WEATHER),
    ),
    ...overrides,
  });
}

/** What the day hands the gardener. */
function releasedOn(context: GenerationContext): readonly TaskCandidate[] {
  const { candidates } = generateCandidates(context);
  return validateCandidates(context, candidates).validated;
}

/** The families a run of candidates covers, counted. */
function countOf(candidates: readonly TaskCandidate[], family: TaskFamily): number {
  return candidates.filter((one) => one.family === family).length;
}

/** Every sowing on the day, however the crop is started. */
function sowings(candidates: readonly TaskCandidate[]): readonly TaskCandidate[] {
  return candidates.filter((one) => one.family === 'sow.direct' || one.family === 'sow.indoor');
}

describe('the table a new task family has to answer', () => {
  it('covers every family in the catalogue, so none can be added without an answer', () => {
    expect(Object.keys(WITHHOLDING_COST_BY_FAMILY).sort()).toStrictEqual(
      [...TASK_FAMILY_VALUES].sort(),
    );
  });

  it('puts the two families the captain named outside the cap', () => {
    expect(WITHHOLDING_COST_BY_FAMILY['sow.direct']).toBe('the_plant');
    expect(WITHHOLDING_COST_BY_FAMILY['sow.indoor']).toBe('the_plant');
    expect(WITHHOLDING_COST_BY_FAMILY.harden_off).toBe('the_plant');
  });
});

describe('a bed with one crop in it', () => {
  it('is handed the same day it always was, because the cap never bound on it', async () => {
    // The claim the exemption has to leave alone. One crop generates less work
    // than the cap passes, so every candidate goes out and nothing is refused
    // for volume, exactly as before.
    const context = await chosenBed(['radish']);
    const { candidates } = generateCandidates(context);
    const { validated, judged } = validateCandidates(context, candidates);

    expect(validated).toHaveLength(candidates.length);
    expect(validated.length).toBeLessThanOrEqual(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    expect(judged.filter((row) => row.reason !== null)).toStrictEqual([]);
  });
});

describe('a bed with nine crops in it', () => {
  it('sows every one of them, where before the cap sowed three', async () => {
    const context = await chosenBed(NINE);
    const { candidates } = generateCandidates(context);
    const released = releasedOn(context);

    // Every crop whose window is open on the day gets its card, and the count
    // is read off the candidates rather than fixed here, because a crop whose
    // window is shut is honestly absent from both sides.
    expect(sowings(released)).toHaveLength(sowings(candidates).length);
    expect(sowings(released).length).toBeGreaterThan(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
  });

  it('refuses no sowing for volume, and says so through the judgements', async () => {
    const context = await chosenBed(NINE);
    const { candidates } = generateCandidates(context);
    const { judged } = validateCandidates(context, candidates);
    const refusedForVolume = judged.filter(
      (row) =>
        sowings([row.candidate]).length > 0 &&
        row.reason !== null &&
        (row.reason.includes('jobs a week') ||
          row.reason.includes('already had') ||
          row.reason.includes('pass cap') ||
          row.reason.includes('open tasks')),
    );

    expect(refusedForVolume).toStrictEqual([]);
  });

  it('hands over the trip that pays for every sowing it releases', async () => {
    const released = releasedOn(await chosenBed(NINE));
    const seedTrips = released.filter((one) => one.rule_id === 'acquire.seed');

    // A funder inherits what it pays for, so a sowing outside the cap takes its
    // seed job outside with it. A sowing released without one would be a job
    // the gardener has no way to do.
    expect(seedTrips.length).toBe(sowings(released).length);
  });
});

describe('a week that overflows', () => {
  it('gives the tightest band every sowing, because a band is not a number of plants', async () => {
    // The narrowest band there is, with the whole of it already spent. Before
    // 20 August 2026 this day released nothing at all.
    const context = await chosenBed(NINE, {
      timeBudget: 'ten_minutes',
      releasedThisWeek: WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes,
    });
    const { candidates } = generateCandidates(context);
    const released = releasedOn(context);

    expect(sowings(released)).toHaveLength(sowings(candidates).length);
  });

  it('spends the band on the plants first, and hands over nothing else', async () => {
    // What the promise means now. The band still binds, and what it binds is the
    // work a gardener could choose to skip: with the week already spent, nothing
    // that answers `a_day` is released at all.
    const context = await chosenBed(NINE, {
      timeBudget: 'ten_minutes',
      releasedThisWeek: WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes,
    });
    // Every acquisition is out of it rather than the seed alone, because an
    // acquisition inherits the answer of the job it funds: a bed's fill pays for
    // the same sowings the seed does, so both are released beside them. It
    // excluded `acquire.seed` by name until 25 August 2026, which held only
    // while the fill job for this bed happened to be dated against a chance
    // that had already gone.
    const optional = releasedOn(context).filter(
      (one) => WITHHOLDING_COST_BY_FAMILY[one.family] === 'a_day' && one.family !== 'acquire',
    );

    expect(optional).toStrictEqual([]);
  });
});

describe('a watering, which the cap still holds exactly as it did', () => {
  /** A bed of growing radishes in a dry week, which is nothing but cappable work. */
  async function dryBed(overrides: Partial<GenerationContext> = {}): Promise<GenerationContext> {
    const plantings = ['a', 'b', 'c', 'd'].map((suffix) =>
      planting({
        id: `p-${suffix}`,
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'seedling',
        stage_entered_on: '2027-04-12',
        started_on: '2027-04-05',
      }),
    );
    return contextAt('2027-04-15', plantings, {
      forecast: forecastFrom(APRIL_DATES),
      ...overrides,
    });
  }

  it('stops at the per-day cap, however many plants are thirsty', async () => {
    const context = await dryBed();
    const { candidates } = generateCandidates(context);
    const released = releasedOn(context);

    expect(countOf(candidates, 'water.outdoor')).toBeGreaterThan(
      TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay,
    );
    expect(released).toHaveLength(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
  });

  it('is refused outright once the gardener has had their week', async () => {
    const context = await dryBed({
      timeBudget: 'ten_minutes',
      releasedThisWeek: WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes,
    });

    expect(releasedOn(context)).toStrictEqual([]);
  });
});

describe('a frost card the pass is replacing', () => {
  /** One tender plant in a bed with a hard frost tomorrow, on a week already spent. */
  async function frostyWeekend(): Promise<GenerationContext> {
    return contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
          stage_entered_on: '2027-04-12',
          started_on: '2027-04-05',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
        timeBudget: 'ten_minutes',
        releasedThisWeek: WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes,
      },
    );
  }

  it('is withheld like any other weather job when it replaces nothing', async () => {
    // The control for the claim below. `frost.protect` answers
    // `the_plant_but_the_week_costs_more`, so an ordinary frost card is capped.
    const context = await frostyWeekend();
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(countOf(candidates, 'frost.protect')).toBe(1);
    expect(countOf(validated, 'frost.protect')).toBe(0);
  });

  it('is released anyway where it stands in for a card already retired', async () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. The stale card is retired on the strength of this one going
    // out, so withholding it would leave them holding nothing at all about a
    // night they were warned about a moment ago.
    const context = await frostyWeekend();
    const { candidates } = generateCandidates(context);
    const fresh = candidates.find((one) => one.family === 'frost.protect');
    const stale = synthesise(fresh!, context.at, context.units);
    const { validated } = validateCandidates(context, candidates, [stale]);

    expect(countOf(validated, 'frost.protect')).toBe(1);
  });
});
