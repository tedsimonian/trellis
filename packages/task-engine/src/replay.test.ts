import { WEEKLY_RELEASE_CAP_BY_TIME_BUDGET, type GardenSpace } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { replaySeason, type SeasonInput } from './replay.js';

/**
 * A season across more than one space, under one shared weekly budget.
 *
 * The captain settled it on 12 August 2026: a gardener has one hour a week, not
 * one hour per space. Adding a space re-plans every space against that one
 * budget, which means the pass has to walk days on the outside and spaces on the
 * inside and count the week across all of them. These are the three claims that
 * makes: work lands in every space, the budget is shared rather than repeated,
 * and a replay that starts part way through a season inherits the week behind
 * it.
 */

/** The two beds. Different identifiers, because every space check is made on one. */
const FIRST_BED = 'space-first';
const SECOND_BED = 'space-second';

let crops: Awaited<ReturnType<typeof realCrops>>;

beforeAll(async () => {
  crops = await realCrops();
});

/** The crops each bed is planted with, chosen because all three generate work in April. */
const SOWN: readonly string[] = ['radish', 'lettuce', 'carrot'];

/** One bed, planted with all three. */
function bed(id: string): GardenSpace {
  return outdoorSpaceNamed(
    id,
    SOWN.map((slug) => planting({ id: `${id}-${slug}`, crop_slug: slug })),
  );
}

/**
 * A garden of two beds, each with enough in it to want more than the tightest
 * budget allows. That is what makes the sharing visible: a bed with one job in
 * it would fit inside any band and prove nothing.
 */
function twoBeds(): readonly GardenSpace[] {
  return [bed(FIRST_BED), bed(SECOND_BED)];
}

/** A whole replay over the seven April days, with whatever a test wants changed. */
function replay(overrides: Partial<SeasonInput> = {}) {
  return replaySeason({
    spaces: twoBeds(),
    crops,
    climate: MINNEAPOLIS,
    forecast: forecastFrom(APRIL_DATES),
    ...overrides,
  });
}

/** Which spaces the whole season released anything into. */
function spacesReleasedInto(season: ReturnType<typeof replay>): readonly string[] {
  const seen = new Set<string>();
  for (const day of season.days) {
    for (const candidate of day.released) seen.add(candidate.garden_space_id);
  }
  return [...seen].sort();
}

/** How many jobs the whole season released, across every space. */
function releasedCount(season: ReturnType<typeof replay>): number {
  return season.days.reduce((total, day) => total + day.released.length, 0);
}

/** How many of them landed in one particular space. */
function releasedIn(season: ReturnType<typeof replay>, spaceId: string): number {
  return season.days.reduce(
    (total, day) =>
      total + day.released.filter((candidate) => candidate.garden_space_id === spaceId).length,
    0,
  );
}

describe('a season across two spaces', () => {
  it('plans both of them, and every job says which one it is in', () => {
    expect(spacesReleasedInto(replay())).toStrictEqual([FIRST_BED, SECOND_BED]);
  });

  it('walks every day of the forecast exactly once, whatever the garden holds', () => {
    expect(replay().days.map((day) => day.date)).toStrictEqual(APRIL_DATES);
  });

  it('spends one weekly budget across both spaces rather than one each', () => {
    // Seven days is exactly the trailing window the budget is counted over, so
    // the whole run is one week and the cap is the whole run's ceiling.
    const cap = WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes;
    const shared = replay({ timeBudget: 'ten_minutes' });

    expect(releasedCount(shared)).toBe(cap);
    expect(releasedCount(shared)).toBeLessThan(cap * twoBeds().length);
  });

  it('lets the work in one space cost the other one its own jobs', () => {
    // The cost the captain accepted, stated as a measurement: under the tightest
    // band the first bed spends the whole week and the second gets nothing,
    // where on its own it would have had work. Asserted so that nobody later
    // "fixes" one shared budget into a budget each.
    const shared = releasedIn(replay({ timeBudget: 'ten_minutes' }), SECOND_BED);

    expect(releasedIn(replay(), SECOND_BED)).toBeGreaterThan(0);
    expect(shared).toBe(0);
  });
});

describe('a replay that starts part way through a season', () => {
  it('inherits the week behind it, so the shared budget survives the seam', () => {
    const whole = replay({ timeBudget: 'ten_minutes' });
    // The first day, handed back as history, and the six days after it replanned.
    const [carriedDay, ...rest] = whole.days;
    const replanned = replay({
      timeBudget: 'ten_minutes',
      carried: carriedDay === undefined ? [] : [carriedDay],
      forecast: forecastFrom(rest.map((day) => day.date)),
    });

    expect(releasedCount(replanned) + (carriedDay?.released.length ?? 0)).toBe(
      WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes,
    );
  });

  it('hands out a fresh week to a replay with nothing behind it', () => {
    const whole = replay({ timeBudget: 'ten_minutes' });
    const [carriedDay, ...rest] = whole.days;
    const forgetful = replay({
      timeBudget: 'ten_minutes',
      forecast: forecastFrom(rest.map((day) => day.date)),
    });

    // The same six days, planned as though the week before them never happened.
    // This is the state `carried` exists to prevent, and it is asserted so that
    // the test above is measuring something rather than agreeing with itself.
    expect(releasedCount(forgetful)).toBeGreaterThan(
      WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes - (carriedDay?.released.length ?? 0),
    );
  });
});

describe('a garden with nothing in it', () => {
  it('is refused rather than replayed into an empty season', () => {
    expect(() => replay({ spaces: [] })).toThrow(/at least one garden space/);
  });
});
