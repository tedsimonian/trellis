import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  formatIsoDate,
  fromDayOfYear,
  type ForecastReading,
  type FrostAnsweredDay,
  type FrostBand,
  type GardenSpace,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  JOBS_IN_THE_TIGHTEST_WEEK,
  MINNEAPOLIS,
  THE_TIGHTEST_ANSWER,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { settledSpace } from './end.js';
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

/**
 * A whole replay from the seven April days, with whatever a test wants changed.
 *
 * The day the plan opens on is taken from the `dates` this helper built the
 * week from and is never read back off the forecast, which is the rule
 * `SeasonInput.from` exists for. A case about the two parting states its own
 * `from`.
 *
 * The forecast is this helper's own and cannot be overridden, because a case
 * that handed one over would have had it silently discarded and would prove
 * something other than what it reads as. A case wanting different weather
 * states different `dates`.
 */
function replay(
  overrides: Omit<Partial<SeasonInput>, 'forecast'> = {},
  dates: readonly string[] = APRIL_DATES,
) {
  return replaySeason({
    spaces: twoBeds(),
    crops,
    climate: MINNEAPOLIS,
    // Stated by this helper off the dates it built the week from, and never
    // read back off the forecast, which is the rule `SeasonInput.from` exists
    // for: a plan opens on the day being planned rather than on a row.
    from: dates[0] ?? '',
    ...overrides,
    forecast: forecastFrom(dates),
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

    expect(replay({}, november).days.map((day) => day.date)).toStrictEqual(november);
  });
});

describe('a season across two spaces', () => {
  it('plans both of them, and every job says which one it is in', () => {
    expect(spacesReleasedInto(replay())).toStrictEqual([FIRST_BED, SECOND_BED]);
  });

  it('spends one weekly budget across both spaces rather than one each', () => {
    const shared = firstWeekOf(replay({ timeInvestment: THE_TIGHTEST_ANSWER }));

    expect(releasedCount(shared)).toBe(JOBS_IN_THE_TIGHTEST_WEEK);
    expect(releasedCount(shared)).toBeLessThan(JOBS_IN_THE_TIGHTEST_WEEK * twoBeds().length);
  });

  it('lets the work in one space cost the other one its own jobs', () => {
    // The cost the captain accepted, stated as a measurement: under the tightest
    // band the first bed spends the whole first week and the second gets nothing
    // in it, where on its own it would have had work. Asserted so that nobody
    // later "fixes" one shared budget into a budget each.
    const shared = releasedIn(
      firstWeekOf(replay({ timeInvestment: THE_TIGHTEST_ANSWER })),
      SECOND_BED,
    );

    expect(releasedIn(firstWeekOf(replay()), SECOND_BED)).toBeGreaterThan(0);
    expect(shared).toBe(0);
  });
});

describe('a replay that starts part way through a season', () => {
  it('inherits the week behind it, so the shared budget survives the seam', () => {
    const whole = replay({ timeInvestment: THE_TIGHTEST_ANSWER });
    // The first day, handed back as history, and the six days after it replanned.
    const [carriedDay, ...rest] = firstWeekOf(whole);
    const replanned = replay(
      {
        timeInvestment: THE_TIGHTEST_ANSWER,
        carried: carriedDay === undefined ? [] : [carriedDay],
      },
      rest.map((day) => day.date),
    );

    expect(
      releasedCount(firstWeekOf(replanned).slice(0, rest.length)) +
        (carriedDay?.released.length ?? 0),
    ).toBe(JOBS_IN_THE_TIGHTEST_WEEK);
  });

  it('hands out a fresh week to a replay with nothing behind it', () => {
    const whole = replay({ timeInvestment: THE_TIGHTEST_ANSWER });
    const [carriedDay, ...rest] = firstWeekOf(whole);
    const forgetful = replay(
      { timeInvestment: THE_TIGHTEST_ANSWER },
      rest.map((day) => day.date),
    );

    // The same six days, planned as though the week before them never happened.
    // This is the state `carried` exists to prevent, and it is asserted so that
    // the test above is measuring something rather than agreeing with itself.
    expect(releasedCount(firstWeekOf(forgetful).slice(0, rest.length))).toBeGreaterThan(
      JOBS_IN_THE_TIGHTEST_WEEK - (carriedDay?.released.length ?? 0),
    );
  });
});

/**
 * A frost card the fresh forecast overtook, which is the one job a replay
 * replaces rather than repeats.
 *
 * `supersededWeatherTasks` is where the judgement lives and where the argument for
 * it is written. What only the replay can say is that the card really does leave
 * the ledger, so the fresh one is no longer refused as a duplicate and the
 * caller is told which day of its own history to drop it from.
 */
describe('a frost card the fresh forecast overtook', () => {
  /** The night both forecasts warn about, from either side of it. */
  const FROST_NIGHT = '2027-04-17';

  /** The day the first plan raised its card, and the day the rebuild starts from. */
  const RAISED_ON = '2027-04-15';
  const REBUILT_FROM = '2027-04-16';

  /** One bed of basil, which is tender at every stage its record names. */
  function basilBed(): readonly GardenSpace[] {
    return [
      outdoorSpaceNamed(FIRST_BED, [
        planting({
          id: 'basil-one',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
          stage_entered_on: '2027-04-10',
          started_on: '2027-04-05',
        }),
      ]),
    ];
  }

  /** The same days, with one frosty night in them at a stated band. */
  function withFrost(
    dates: readonly string[],
    band: FrostBand,
    probability: number,
  ): ForecastReading {
    const overrides: Partial<FrostAnsweredDay>[] = dates.map((date) =>
      date === FROST_NIGHT
        ? { frost_probability: probability, frost_band: band, temperature_min_c: -1 }
        : {},
    );
    return forecastFrom(dates, overrides);
  }

  /**
   * A plan over the given days, against a forecast the caller states.
   *
   * A first plan opens on the day it was raised and a rebuild on the day after,
   * which is what the carried day says: the plan is anchored on the day being
   * planned rather than on the first row of the weather handed to it.
   */
  function plan(forecast: ForecastReading, carried: readonly SeededDay[] = []) {
    return replaySeason({
      spaces: basilBed(),
      crops,
      climate: MINNEAPOLIS,
      forecast,
      from: carried.length === 0 ? RAISED_ON : REBUILT_FROM,
      carried,
    });
  }

  /** The frost card a day of a plan released, where it released one. */
  function frostCardOn(season: ReturnType<typeof plan>, date: string) {
    return season.days
      .find((day) => day.date === date)
      ?.released.find((candidate) => candidate.family === 'frost.protect');
  }

  it('drops the card out of the ledger and names it for the caller', () => {
    const stored = plan(withFrost(APRIL_DATES, 'elevated', 0.45));
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const card = frostCardOn(stored, RAISED_ON);
    expect(card?.urgency).toBe(4);

    const rebuilt = plan(
      withFrost(APRIL_DATES.slice(1), 'high', 0.75),
      raisedOn === undefined ? [] : [raisedOn],
    );

    // Retired rather than repeated: the band the card was minted at is the one
    // thing that decides whether the interrupt breaks through.
    expect(rebuilt.withdrawn).toEqual([card?.id]);
    expect(frostCardOn(rebuilt, REBUILT_FROM)?.urgency).toBe(5);
  });

  it('never retires a card the gardener has already answered', () => {
    // The device's own reading of the `status = 'released'` clause the
    // scheduled pass gets for free. A job somebody has answered is not a card
    // they are holding, and retiring it takes their answer, and the diary entry
    // written from it, off the record with no way to get either back.
    const stored = plan(withFrost(APRIL_DATES, 'elevated', 0.45));
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const card = frostCardOn(stored, RAISED_ON);
    expect(card).toBeDefined();

    const rebuilt = replaySeason({
      spaces: basilBed(),
      crops,
      climate: MINNEAPOLIS,
      forecast: withFrost(APRIL_DATES.slice(1), 'high', 0.75),
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
      answered: card === undefined ? [] : [card.id],
    });

    expect(rebuilt.withdrawn).toEqual([]);
  });

  it('repeats nothing where the forecast says what it said before', () => {
    const stored = plan(withFrost(APRIL_DATES, 'elevated', 0.45));
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);

    const rebuilt = plan(
      withFrost(APRIL_DATES.slice(1), 'elevated', 0.45),
      raisedOn === undefined ? [] : [raisedOn],
    );

    expect(rebuilt.withdrawn).toEqual([]);
    expect(frostCardOn(rebuilt, REBUILT_FROM)).toBeUndefined();
  });

  it('never replaces a card whose own night has already gone', () => {
    // A walk steps day by day at UTC midnight and a frost window ends at that
    // same midnight, so on the morning after a frost the card for last night is
    // still in the open set. The generator's first protective night has moved on
    // to the next one by then, so a supersession keyed on the night alone
    // retired a card that was correct and was shown, and the caller then dropped
    // it from the day it was released on.
    const twoNights = forecastFrom(
      APRIL_DATES,
      APRIL_DATES.map((date) =>
        date === '2027-04-17' || date === '2027-04-19'
          ? { frost_probability: 0.45, frost_band: 'elevated' as const, temperature_min_c: -1 }
          : {},
      ),
    );
    const season = plan(twoNights);

    expect(season.withdrawn).toEqual([]);
    // Both nights still got their own card, so nothing was lost to the guard.
    expect(frostCardOn(season, '2027-04-15')).toBeDefined();
    expect(frostCardOn(season, '2027-04-18')).toBeDefined();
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

describe('a plan that outlives one of its own plants', () => {
  /**
   * The 2027 median first autumn frost in the fixture cell, which is day 287.
   *
   * The same day `planningDays` walks the plan to and the same day `end.ts` reads
   * to finish a tender plant.
   */
  const FIRST_AUTUMN_FROST = '2027-10-14';

  /**
   * A bed holding one basil the frost catches before its picking stage opens.
   *
   * Vegetative on 15 September, and the record enters `harvest` 42 days later on
   * 27 October, so the calendar alone would carry a plant that died on 14 October
   * into a stage it never reached.
   */
  function bedOfOneLateBasil(): GardenSpace {
    return outdoorSpaceNamed(FIRST_BED, [
      planting({
        id: 'basil-late',
        crop_slug: 'basil',
        status: 'active',
        current_stage_key: 'vegetative',
        stage_entered_on: '2027-09-15',
        started_on: '2027-08-01',
        raised_under_cover: false,
      }),
    ]);
  }

  /**
   * Which garden the plan hands `runDay` on a given day.
   *
   * This is the call the loop in `replaySeason` makes, and it makes it from
   * `input.spaces` rather than from the space the day before left, because
   * `settledSpace` is derived rather than accumulated. So every day of a plan
   * asks the stored garden the same question about a different day, and each
   * answer has to be the same one about a plant whose season has already stopped.
   */
  function gardenThePlanUses(on: string): string {
    const settled = settledSpace(bedOfOneLateBasil(), crops, MINNEAPOLIS, on);
    const plant = settled.plantings[0];
    return `${plant?.status} at ${plant?.current_stage_key}`;
  }

  it('reaches one garden on every day after the plant stopped', () => {
    const asked = [FIRST_AUTUMN_FROST, '2027-10-15', '2027-10-28', '2027-11-14'].map(
      gardenThePlanUses,
    );

    // 27 October is the day the record would have carried it into `harvest`, so
    // the two days either side of it are the whole of the claim.
    expect(new Set(asked)).toStrictEqual(new Set(['failed at vegetative']));
  });

  it('plans no work at all for it when it is rebuilt the following spring', () => {
    // A plan walks to the end of its own growing season, so an ordinary season
    // stops on the frost day itself and never asks about a day beyond it. Where
    // the plan does meet a plant whose season has already stopped is the rebuild:
    // the restore path and `season/refresh.ts` both replay from a fresh forecast
    // on the day the gardener came back, and every day of that plan is after the
    // frost that ended last year's plants.
    const season = replay({ spaces: [bedOfOneLateBasil()] }, [
      '2028-04-20',
      '2028-04-21',
      '2028-04-22',
    ]);

    expect(season.days.every((day) => day.date > FIRST_AUTUMN_FROST)).toBe(true);
    expect(season.days.flatMap((day) => day.released)).toStrictEqual([]);
  });
});
