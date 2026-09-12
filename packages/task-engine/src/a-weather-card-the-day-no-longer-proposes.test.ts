import {
  forecastDays,
  parseIsoDate,
  timeInvestmentForBand,
  type ForecastReading,
  type GardenSpace,
  type Task,
  type TaskCandidate,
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
import { replaySeason, type SeededDay } from './replay.js';
import { aDayIsLeftAfterToday, theDayCanBeJudged, unjustifiedWeatherTasks } from './withdrawal.js';

/**
 * A card the fresh generator no longer has a reason for, taken back off the
 * plan the phone draws.
 *
 * The five conditions the judgement rests on are each stated here as their own
 * claim, because a rule this quiet fails silently: nothing anywhere surfaces a
 * card that was withdrawn when it should have stood, or one that stood when it
 * should have gone, and the gardener meets it as a warning about weather that
 * is not coming or as no warning on the night it is.
 */

/**
 * The instant the open card's window runs out.
 *
 * A frost window ends at the UTC end of the frosty day, so a card about Friday
 * night ends at the midnight that starts Saturday and `lastUsableDate` reads it
 * back as Friday.
 */
const FRIDAY_NIGHT_ENDS = new Date('2027-04-18T00:00:00.000Z');

/** The day before that night, which is a day the gardener can still act on. */
const THURSDAY = '2027-04-16';

/** The night itself, which is the card's own last usable day. */
const FRIDAY = '2027-04-17';

/**
 * The week the pass read, with every night answered for.
 *
 * Answered throughout on purpose: these five claims are about the judgement
 * itself, and a silent night is a separate question with its own answer in
 * `a-night-nobody-answered-for.test.ts`.
 */
function theWeek(): ForecastReading {
  return forecastFrom(APRIL_DATES);
}

/** One bed with two plants standing in it, which is what a frost card groups over. */
function oneBed(): GardenSpace {
  return outdoorSpaceNamed('space-1', [
    planting({ id: 'planting-1', crop_slug: 'basil' }),
    planting({ id: 'planting-2', crop_slug: 'radish' }),
  ]);
}

/** The open frost card the gardener is holding. */
function openCard(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-frost',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    candidate_id: 'candidate-1',
    template_id: 'frost.protect.cover',
    slot_values: {},
    crop_version: 1,
    headline: 'Cover the basil',
    card_body: 'Frost is likely, at about 45 percent, with a low around -1°C.',
    instructions: 'Cover the plants before dark and take it off in the morning.',
    diary_headline: 'Covered the basil',
    diary_note: 'Frost was forecast, so the plants were covered before dark.',
    success_criterion: 'The cover is over the plants and weighted at the edges.',
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-14T00:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    status: 'released',
    created_at: new Date('2027-04-14T00:00:00.000Z'),
    ...overrides,
  };
}

/** Today's proposal for the same job, which is what keeps the card standing. */
function sameJob(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return {
    id: 'candidate-2',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: 'frost.protect.cover',
    slot_values: {},
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-16T00:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'frost probability on 2027-04-17 stays at or above the elevated band',
    },
    ...overrides,
  };
}

describe('unjustifiedWeatherTasks', () => {
  it('withdraws a weather card no candidate today holds', () => {
    // The whole of it. The frost walked back out of the forecast between the
    // pass that wrote the card and this one, so nothing proposes the job.
    expect(unjustifiedWeatherTasks(oneBed(), [openCard()], [], theWeek(), THURSDAY)).toHaveLength(
      1,
    );
  });

  it('leaves a card today still proposes', () => {
    expect(
      unjustifiedWeatherTasks(oneBed(), [openCard()], [sameJob()], theWeek(), THURSDAY),
    ).toEqual([]);
  });

  it('leaves a weather-independent card alone, whatever today proposes', () => {
    // Section 5.4's own table: every weather-independent family's "invalidated
    // by" column reads "nothing weather-related", so testing one would withdraw
    // a sowing job because the gardener moved a planting on.
    const sowing = openCard({
      template_id: 'sow.direct.open_window',
      weather_dependent: false,
    });
    expect(unjustifiedWeatherTasks(oneBed(), [sowing], [], theWeek(), THURSDAY)).toEqual([]);
  });

  it('pairs on the job rather than on the plant', () => {
    // A frost card names the least frost-tolerant plant in its bed read at the
    // stage that plant is standing on, so as stages advance the card moves to
    // its neighbour. Keying on the planting read that as a job that had lost
    // its weather and withdrew a live warning about the same bed.
    const neighbour = sameJob({ planting_id: 'planting-2' });
    expect(
      unjustifiedWeatherTasks(oneBed(), [openCard()], [neighbour], theWeek(), THURSDAY),
    ).toEqual([]);
  });

  it('never withdraws a card on its own last day', () => {
    // The one thing that holds a withdrawal back. There is no later pass to put
    // the card back before the window shuts, so this is the single mistake on
    // this road the gardener cannot recover from.
    expect(unjustifiedWeatherTasks(oneBed(), [openCard()], [], theWeek(), FRIDAY)).toEqual([]);
  });
});

describe('aDayIsLeftAfterToday', () => {
  it('reads two calendar days rather than two instants', () => {
    // The pass runs at five where the garden is and a weather window ends at
    // the UTC end of its own last day, so any comparison of instants answers
    // differently at different offsets. These two cannot.
    expect(aDayIsLeftAfterToday(openCard(), THURSDAY)).toBe(true);
    expect(aDayIsLeftAfterToday(openCard(), FRIDAY)).toBe(false);
    expect(aDayIsLeftAfterToday(openCard(), '2027-04-18')).toBe(false);
  });

  it('answers the same at every offset a garden can sit at', () => {
    // The window is one fixed pair of instants and the garden's day is a
    // string, so nothing here can read the machine's own zone. The sweep is
    // what says so rather than the shape of the code.
    for (const today of ['2027-04-15', THURSDAY]) {
      expect(aDayIsLeftAfterToday(openCard(), today)).toBe(true);
    }
    for (const today of [FRIDAY, '2027-04-18', '2027-04-19']) {
      expect(aDayIsLeftAfterToday(openCard(), today)).toBe(false);
    }
  });
});

/**
 * The whole judgement walked by the engine, over one bed the frost leaves.
 *
 * A hand-built pair proves the rule; this proves the rule reaches the plan. The
 * card is raised by a real pass against a forecast holding a frosty night, the
 * night is then taken out of the forecast, and the rebuild is asked what the
 * gardener is holding.
 */
describe('a frost that walked back out of the forecast', () => {
  /** The night the first plan warns about. */
  const FROST_NIGHT = '2027-04-17';

  /** The day the card is raised on, one day before the rebuild starts. */
  const RAISED_ON = '2027-04-15';

  /** The first day the rebuild plans, which is the day after the card went out. */
  const REBUILT_FROM = '2027-04-16';

  let crops: Awaited<ReturnType<typeof realCrops>>;

  beforeAll(async () => {
    crops = await realCrops();
  });

  /** One outdoor bed with a tender plant standing in it. */
  const BED: readonly GardenSpace[] = [
    outdoorSpaceNamed('space-one', [
      planting({
        id: 'basil-one',
        crop_slug: 'basil',
        status: 'active',
        current_stage_key: 'seedling',
        stage_entered_on: '2027-04-10',
        started_on: '2027-04-05',
        raised_under_cover: false,
      }),
    ]),
  ];

  /** The same days, with or without the frost in them. */
  function forecastWithFrost(dates: readonly string[], frosty: boolean) {
    return forecastFrom(
      dates,
      dates.map((date) =>
        frosty && date === FROST_NIGHT
          ? { frost_probability: 0.45, frost_band: 'elevated' as const, temperature_min_c: -1 }
          : {},
      ),
    );
  }

  /** Every frost card one day of a plan released. */
  function frostCardsOn(season: ReturnType<typeof replaySeason>, date: string) {
    return (
      season.days
        .find((day) => day.date === date)
        ?.released.filter((candidate) => candidate.family === 'frost.protect') ?? []
    );
  }

  it('takes the card back, and leaves it counted in the week it spent', () => {
    const stored = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastWithFrost(APRIL_DATES, true),
      from: RAISED_ON,
    });
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const card = frostCardsOn(stored, RAISED_ON)[0];
    expect(card).toBeDefined();

    const rebuilt = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastWithFrost(APRIL_DATES.slice(1), false),
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
    });

    // Named for the caller to move, which is the plan's half of the judgement.
    expect(rebuilt.withdrawn).toContain(card?.id);
    // And gone from every later day, so nothing draws a warning about a night
    // the forecast no longer has.
    for (const day of rebuilt.days) {
      expect(day.released.map((released) => released.id)).not.toContain(card?.id);
    }
  });

  it('keeps a card the gardener has already answered', () => {
    // The diary is written from the cards on the days behind today, so dropping
    // an answered one takes the record of real work off the book for good.
    // Three of the five weather families make the trap concrete, because
    // answering the card writes the very fact that then holds the rule.
    const stored = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastWithFrost(APRIL_DATES, true),
      from: RAISED_ON,
    });
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const card = frostCardsOn(stored, RAISED_ON)[0];
    expect(card).toBeDefined();

    const rebuilt = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastWithFrost(APRIL_DATES.slice(1), false),
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
      answered: card === undefined ? [] : [card.id],
    });

    expect(rebuilt.withdrawn).not.toContain(card?.id);
  });

  it('withdraws nothing at all where the rebuild planned no day', () => {
    // A replay that walked no days made no judgement, so a plan handed one that
    // ran out of forecast must come back holding everything it went in with.
    const stored = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastWithFrost(APRIL_DATES, true),
      from: RAISED_ON,
    });
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);

    const rebuilt = replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: { ...forecastWithFrost(APRIL_DATES, false), days: forecastDays([]) },
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
    });

    expect(rebuilt.days).toEqual([]);
    expect(rebuilt.withdrawn).toEqual([]);
  });
});

describe('theDayCanBeJudged', () => {
  it('answers no for a day the forecast does not reach', () => {
    // Past the end of the forecast every weather rule holds for want of a row,
    // so the silence there is the absence of evidence rather than evidence the
    // weather changed. A plan reaches the autumn frost and a forecast reaches
    // about a week, so this is most of a season rather than an edge: without it
    // the replay took back every weather card it had ever released the moment it
    // walked past its own forecast.
    const forecast = forecastFrom(['2027-04-15', '2027-04-16']);

    expect(theDayCanBeJudged(forecast, '2027-04-15')).toBe(true);
    expect(theDayCanBeJudged(forecast, '2027-04-16')).toBe(true);
    expect(theDayCanBeJudged(forecast, '2027-04-17')).toBe(false);
    expect(theDayCanBeJudged(forecast, '2027-04-14')).toBe(false);
  });

  it('answers no where there is no forecast at all', () => {
    expect(
      theDayCanBeJudged({ ...forecastFrom(['2027-04-15']), days: forecastDays([]) }, '2027-04-15'),
    ).toBe(false);
  });
});

/**
 * A card that was taken back still spent the week it was released into.
 *
 * The captain settled it on 29 August 2026. The gardener really was handed that
 * card: it was on the day screen, it took a slot of the four the day may hold,
 * and it took a slot of the week the product promised them. Giving the slot back
 * because the weather changed would hand out more work in a week than the band
 * they answered allows, and it is the same answer the account and the season
 * simulator already give, both of which count a retired card for ever.
 *
 * So a withdrawn card leaves `openIn`, where it can no longer suppress anything
 * or be counted as open, and stays in the ledger, where `releasedInTheWeekBefore`
 * and `carriedTasks` go on counting it.
 */
describe('the week a withdrawn card spent', () => {
  let crops: Awaited<ReturnType<typeof realCrops>>;

  beforeAll(async () => {
    crops = await realCrops();
  });

  /** The day before the plan starts, which the carried day sits on. */
  const CARRIED_ON = '2027-04-15';

  /** The first day the plan itself walks. */
  const REBUILT_FROM = '2027-04-16';

  /** One outdoor bed with one radish in it, at a stage several rules speak to. */
  const BED: readonly GardenSpace[] = [
    outdoorSpaceNamed('space-one', [
      planting({
        id: 'radish-one',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'vegetative',
        stage_entered_on: '2027-04-10',
        started_on: '2027-04-05',
        raised_under_cover: false,
      }),
    ]),
  ];

  /** A plan of the same shape, handed whatever the caller says it is carrying. */
  function planCarrying(
    carried: readonly SeededDay[],
    band: 'ten_minutes' | null = null,
  ): ReturnType<typeof replaySeason> {
    return replaySeason({
      spaces: BED,
      crops,
      climate: MINNEAPOLIS,
      forecast: forecastFrom(APRIL_DATES.slice(1)),
      from: REBUILT_FROM,
      timeInvestment: timeInvestmentForBand(band),
      carried,
    });
  }

  /** A carried day holding the given cards on the given side of the ledger. */
  function carriedDay(cards: readonly TaskCandidate[], taken: boolean): SeededDay {
    return {
      date: CARRIED_ON,
      released: taken ? [] : cards,
      held: [],
      withdrawn: taken ? cards : [],
    };
  }

  /**
   * What a plan of the same garden really released on the day before it starts.
   *
   * Read off a plan that walked that day rather than written by hand, so the
   * cards carry that day's own identifiers and windows: a candidate is keyed on
   * the day it was generated, so re-using today's cards as yesterday's would
   * hand the walk two rows with one identifier.
   */
  function cardsReleasedYesterday(): readonly TaskCandidate[] {
    return (
      replaySeason({
        spaces: BED,
        crops,
        climate: MINNEAPOLIS,
        forecast: forecastFrom(APRIL_DATES),
        from: CARRIED_ON,
      }).days.find((day) => day.date === CARRIED_ON)?.released ?? []
    );
  }

  /** How many jobs a plan released before the trailing week runs out. */
  function releasedBeforeTheWeekTurns(season: ReturnType<typeof replaySeason>): number {
    return season.days.slice(0, 5).reduce((count, day) => count + day.released.length, 0);
  }

  it('counts a withdrawn card against the week exactly as a standing one', () => {
    const yesterday = cardsReleasedYesterday();
    expect(yesterday.length).toBeGreaterThan(0);

    const nothingCarried = planCarrying([carriedDay([], false)], 'ten_minutes');
    const stillStanding = planCarrying([carriedDay(yesterday, false)], 'ten_minutes');
    const takenBack = planCarrying([carriedDay(yesterday, true)], 'ten_minutes');

    // The gardener really was handed those cards, so the week is spent whichever
    // side of the ledger they ended up on.
    expect(releasedBeforeTheWeekTurns(takenBack)).toBe(releasedBeforeTheWeekTurns(stillStanding));
    // And it really is a cost rather than two plans that were never bounded.
    expect(releasedBeforeTheWeekTurns(takenBack)).toBeLessThan(
      releasedBeforeTheWeekTurns(nothingCarried),
    );
  });

  it('leaves a withdrawn card out of the open set, so it suppresses nothing', () => {
    // A card whose window still covers the plan's first day, so the only thing
    // that can be keeping the job off that day is the card itself.
    const yesterday = cardsReleasedYesterday();
    const standing = yesterday.filter((card) => card.window_end > parseIsoDate(REBUILT_FROM));
    expect(standing.length).toBeGreaterThan(0);

    const stillStanding = planCarrying([carriedDay(standing, false)]);
    const takenBack = planCarrying([carriedDay(standing, true)]);

    const asksAgain = (season: ReturnType<typeof replaySeason>): boolean =>
      season.days[0]?.released.some((released) => released.family === standing[0]?.family) ?? false;

    // Held as work still standing, the duplicate rule refuses today's proposal
    // of the same job against it. Taken back, there is nothing to refuse against
    // and the day asks for the job on its own merits.
    expect(asksAgain(stillStanding)).toBe(false);
    expect(asksAgain(takenBack)).toBe(true);
  });
});
