import {
  WEEKLY_RELEASE_CAP_BY_TIME_BUDGET,
  WEEKLY_RELEASE_WINDOW_DAYS,
  formatIsoDate,
  fromDayOfYear,
  type GardenSpace,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { replaySeason, type SeededDay, type SeasonInput } from './replay.js';

/**
 * A season across more than one space, under one shared weekly budget, and how
 * far forward it reaches.
 *
 * The captain settled the first thing on 12 August 2026: a gardener has one hour
 * a week, not one hour per space. Adding a space re-plans every space against
 * that one budget, which means the pass has to walk days on the outside and
 * spaces on the inside and count the week across all of them.
 *
 * The captain settled the second on 13 August 2026: a plan reaches as far as the
 * words on it, so the pass runs to the end of the growing season rather than to
 * the end of the forecast. Every budget claim below is therefore made over one
 * week of the plan rather than over the whole run, because the budget was always
 * a weekly promise and only looked like a whole-season one while a season was a
 * week long.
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

/**
 * One bed, with all three already growing.
 *
 * **Growing rather than planned, and that is load bearing.** Every budget claim
 * below is a claim about work the cap may withhold, and
 * `WITHHOLDING_COST_BY_FAMILY` puts a sowing and the trip that pays for it
 * outside the cap altogether. A bed of `planned` plantings would therefore
 * measure the exemption rather than the shared week.
 */
function bed(id: string): GardenSpace {
  return outdoorSpaceNamed(
    id,
    SOWN.map((slug) =>
      planting({
        id: `${id}-${slug}`,
        crop_slug: slug,
        status: 'active',
        current_stage_key: 'seedling',
        stage_entered_on: '2027-04-10',
        started_on: '2027-04-05',
      }),
    ),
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

/** A whole replay from the seven April days, with whatever a test wants changed. */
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

/**
 * The first week of a plan, which is the span every budget claim is made over.
 *
 * Exactly `WEEKLY_RELEASE_WINDOW_DAYS`, because that is the trailing window the
 * cap is counted across, so one week of the plan is one whole spend of it.
 */
function firstWeekOf(season: ReturnType<typeof replay>): readonly SeededDay[] {
  return season.days.slice(0, WEEKLY_RELEASE_WINDOW_DAYS);
}

/** How many jobs a run of days released, across every space. */
function releasedCount(days: readonly SeededDay[]): number {
  return days.reduce((total, day) => total + day.released.length, 0);
}

/** How many of them landed in one particular space. */
function releasedIn(days: readonly SeededDay[], spaceId: string): number {
  return days.reduce(
    (total, day) =>
      total + day.released.filter((candidate) => candidate.garden_space_id === spaceId).length,
    0,
  );
}

describe('how far a plan reaches', () => {
  it('runs from the first day of the forecast to the end of the growing season', () => {
    // Day 287 of 2027 is 14 October, which is the median first autumn frost and
    // therefore the far end of the same 176 days `growing_season_days` counts.
    // Before this the plan was the forecast and stopped on 21 April, while the
    // sheet drawn from it was headed "Your first season".
    const days = replay().days;

    expect(days[0]?.date).toBe(APRIL_DATES[0]);
    expect(days[days.length - 1]?.date).toBe(
      formatIsoDate(fromDayOfYear(2027, MINNEAPOLIS.first_autumn_frost.p50_day_of_year)),
    );
  });

  it('walks every day in between exactly once, in order', () => {
    const dates = replay().days.map((day) => day.date);

    expect(dates).toStrictEqual([...new Set(dates)]);
    expect(dates).toStrictEqual([...dates].sort());
    // 15 April to 14 October inclusive.
    expect(dates.length).toBe(183);
  });

  it('opens on the forecast, which is the part of it that is not an estimate', () => {
    // The seven day case, unchanged: inside the forecast horizon the plan is
    // built from the forecast, exactly as it always was.
    expect(
      replay()
        .days.slice(0, APRIL_DATES.length)
        .map((day) => day.date),
    ).toStrictEqual(APRIL_DATES);
  });

  it('is never shorter than the forecast, even past the end of the season', () => {
    // A garden set up in November has no season left to plan, and still gets the
    // week of real weather the product can say something true about.
    const november = ['2027-11-02', '2027-11-03', '2027-11-04'];

    expect(replay({ forecast: forecastFrom(november) }).days.map((day) => day.date)).toStrictEqual(
      november,
    );
  });
});

describe('a season across two spaces', () => {
  it('plans both of them, and every job says which one it is in', () => {
    expect(spacesReleasedInto(replay())).toStrictEqual([FIRST_BED, SECOND_BED]);
  });

  it('spends one weekly budget across both spaces rather than one each', () => {
    const cap = WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes;
    const shared = firstWeekOf(replay({ timeBudget: 'ten_minutes' }));

    expect(releasedCount(shared)).toBe(cap);
    expect(releasedCount(shared)).toBeLessThan(cap * twoBeds().length);
  });

  it('lets the work in one space cost the other one its own jobs', () => {
    // The cost the captain accepted, stated as a measurement: under the tightest
    // band the first bed spends the whole first week and the second gets nothing
    // in it, where on its own it would have had work. Asserted so that nobody
    // later "fixes" one shared budget into a budget each.
    const shared = releasedIn(firstWeekOf(replay({ timeBudget: 'ten_minutes' })), SECOND_BED);

    expect(releasedIn(firstWeekOf(replay()), SECOND_BED)).toBeGreaterThan(0);
    expect(shared).toBe(0);
  });
});

describe('a replay that starts part way through a season', () => {
  it('inherits the week behind it, so the shared budget survives the seam', () => {
    const whole = replay({ timeBudget: 'ten_minutes' });
    // The first day, handed back as history, and the six days after it replanned.
    const [carriedDay, ...rest] = firstWeekOf(whole);
    const replanned = replay({
      timeBudget: 'ten_minutes',
      carried: carriedDay === undefined ? [] : [carriedDay],
      forecast: forecastFrom(rest.map((day) => day.date)),
    });

    expect(
      releasedCount(firstWeekOf(replanned).slice(0, rest.length)) +
        (carriedDay?.released.length ?? 0),
    ).toBe(WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes);
  });

  it('hands out a fresh week to a replay with nothing behind it', () => {
    const whole = replay({ timeBudget: 'ten_minutes' });
    const [carriedDay, ...rest] = firstWeekOf(whole);
    const forgetful = replay({
      timeBudget: 'ten_minutes',
      forecast: forecastFrom(rest.map((day) => day.date)),
    });

    // The same six days, planned as though the week before them never happened.
    // This is the state `carried` exists to prevent, and it is asserted so that
    // the test above is measuring something rather than agreeing with itself.
    expect(releasedCount(firstWeekOf(forgetful).slice(0, rest.length))).toBeGreaterThan(
      WEEKLY_RELEASE_CAP_BY_TIME_BUDGET.ten_minutes - (carriedDay?.released.length ?? 0),
    );
  });
});

describe('a garden with nothing in it', () => {
  it('is refused rather than replayed into an empty season', () => {
    expect(() => replay({ spaces: [] })).toThrow(/at least one garden space/);
  });
});

/**
 * The plan walking the spine, which is what turns one stage into a season.
 *
 * `stage.ts` is where the rule lives and `stage.test.ts` is where it is held.
 * What is asserted here is the one thing only the replay can say: the plants
 * grow as the pass walks the days, so a plan reaches the work a later stage asks
 * for instead of freezing every planting at the stage it held on the first
 * morning. Until this ran, a radish sown in April was planned as a seedling into
 * October and sixteen of the nineteen rules had nothing to fire on.
 */
describe('a plan whose plants grow while it is being made', () => {
  /** A bed holding one radish, at whatever stage a test stands it on. */
  function radishAt(stageKey: 'germinated' | 'vegetative', enteredOn: string): GardenSpace {
    return outdoorSpaceNamed(FIRST_BED, [
      planting({
        id: 'radish-one',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: stageKey,
        stage_entered_on: enteredOn,
      }),
    ]);
  }

  /** Which stages a season's own jobs were generated at, in date order. */
  function stagesCited(season: ReturnType<typeof replay>): readonly string[] {
    const seen: string[] = [];
    for (const day of season.days) {
      for (const candidate of day.released) {
        for (const field of candidate.justification.crop_fields) {
          const stage = /^stages\.([a-z_]+)\./u.exec(field)?.[1];
          if (stage !== undefined && !seen.includes(stage)) seen.push(stage);
        }
      }
    }
    return seen;
  }

  it('generates for a stage the planting only reaches later in the run', () => {
    // Radish enters `seedling` seven days after `germinated` and `vegetative`
    // seven days after that, both by `elapsed_days` alone.
    const season = replay({ spaces: [radishAt('germinated', '2027-04-15')] });
    expect(stagesCited(season)).toStrictEqual(['germinated', 'seedling', 'vegetative']);
  });

  it('stops where the spine stops, rather than guessing an observation', () => {
    // `harvest` is the radish stage entered by looking at the plant, so a plan
    // that runs to October still never reaches it.
    const season = replay({ spaces: [radishAt('vegetative', '2027-04-15')] });
    expect(stagesCited(season)).toStrictEqual(['vegetative']);
    expect(season.days.some((day) => day.released.some((one) => one.family === 'harvest'))).toBe(
      false,
    );
  });

  it('leaves a planting nobody has started exactly where it is', () => {
    const chosen = outdoorSpaceNamed(FIRST_BED, [
      planting({
        id: 'radish-one',
        crop_slug: 'radish',
        status: 'planned',
        current_stage_key: 'sown',
        stage_entered_on: '2027-04-15',
      }),
    ]);
    // Nothing is generated from a stage at all, because `stageWanting` refuses a
    // planting that is not `active`, and the whole plan is the sowing job.
    expect(stagesCited(replay({ spaces: [chosen] }))).toStrictEqual([]);
  });
});
