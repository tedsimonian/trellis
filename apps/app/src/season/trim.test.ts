import { formatIsoDate, type ForecastDay, type GardenSpace } from '@trellis/domain';
import { endOfTheGrowingSeason } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf, type PlantingFixture } from '../garden/garden.test-helper';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededDay,
  type WireSeededSeason,
} from '../generated/seeded-season';
import { seasonOpenedOn, trimmedSeason } from './trim';

/**
 * What the plan keeps once a season is over.
 *
 * Three claims, and the captain's decision of 24 August 2026 rests on all
 * three. The boundary is read off the garden rather than off the calendar. The
 * plan behind it goes. And what the diary is written from stays, because the
 * diary is the one thing here that cannot be rebuilt.
 *
 * The garden is hand-built rather than replayed, because every claim is about
 * where the line falls and none of them is about what the engine released.
 * `five-yearly-returns.test.ts` is the other half and is the real engine over
 * five real seasons.
 */

/** The cell every fixture is planned against, which is the committed one. */
const CLIMATE = SEEDED_SEASON.climate;

/** The day a season ends in that cell, which is where every ended span stops. */
function seasonEndOf(year: number): string {
  return formatIsoDate(endOfTheGrowingSeason(CLIMATE, year));
}

/** One space of one bed, holding whatever plants a test is about. */
function bedOf(plantings: readonly PlantingFixture[]): GardenSpace {
  return gardenSpaceOf({
    id: 'space-trim',
    name: 'The one bed',
    containers: [{ id: 'bed' }],
    plantings,
  });
}

/** A candidate on a day, which is only ever read here by its identifier. */
function candidateOn(date: string, id: string): WireCandidate {
  const first = SEEDED_SEASON.days[0]?.released[0];
  if (first === undefined) throw new Error('The seeded season released nothing.');
  return {
    ...first,
    id,
    window_start: `${date}T00:00:00.000Z`,
    window_end: `${date}T00:00:00.000Z`,
  };
}

/** One day of a plan, holding one card and one held reason. */
function dayOn(date: string, id: string): WireSeededDay {
  return {
    date,
    released: [candidateOn(date, id)],
    held: [
      {
        planting_id: 'planting-2028',
        reason: { kind: 'watered_recently', days_ago: 1, cadence_days: 3 },
      },
    ],
    withdrawn: [],
  };
}

/** One row of weather, which nothing under test reads beyond its date. */
function weatherOn(date: string): ForecastDay {
  const first = SEEDED_SEASON.forecast.days[0];
  if (first === undefined) throw new Error('The seeded season carries no weather.');
  return { ...first, date };
}

/** What a test says about the season it is trimming. */
interface SeasonFixture {
  readonly plantings: readonly PlantingFixture[];
  readonly days: readonly WireSeededDay[];
}

/** A stored season, in the shape the device holds it. */
function seasonOf(fixture: SeasonFixture): WireSeededSeason {
  return {
    ...SEEDED_SEASON,
    spaces: [bedOf(fixture.plantings)],
    forecast: { ...SEEDED_SEASON.forecast, days: fixture.days.map((day) => weatherOn(day.date)) },
    days: fixture.days,
  };
}

/**
 * A gardener who gardened in 2027, stopped, and gardened again in 2028.
 *
 * The 2027 plant is over, so its run closed at the 2027 season's own end and the
 * 2028 plant opened a new one.
 */
const PICKED_IN_2027: PlantingFixture = {
  id: 'planting-2027',
  container: 'bed',
  crop: 'radish',
  status: 'harvested',
  stage: 'harvest',
  startedOn: '2027-04-10',
};

/** The plant standing in the bed this year, which leaves its own run open. */
const STANDING_IN_2028: PlantingFixture = {
  id: 'planting-2028',
  container: 'bed',
  crop: 'basil',
  status: 'active',
  stage: 'seedling',
  startedOn: '2028-03-04',
};

/** Both of them, which is the garden every claim below is made on. */
const TWO_SEASONS: readonly PlantingFixture[] = [PICKED_IN_2027, STANDING_IN_2028];

/** The day the trim is made on, which is far enough into 2028 to bind. */
const TODAY = '2028-06-01';

describe('the day the current season opened', () => {
  it('is the first day of the last unbroken run of plants', () => {
    const season = seasonOf({ plantings: TWO_SEASONS, days: [] });

    expect(seasonOpenedOn(season, TODAY)).toBe('2028-03-04');
  });

  it('is not moved by a batch sown part way through one season', () => {
    // The first sowing is pulled in May and a succession batch goes in in July.
    // Both belong to one season, because the run the first opened was still
    // going when the second joined it. Reading the standing plants alone would
    // have said the season opened in July and cut the spring out from under the
    // gardener's own book.
    const season = seasonOf({
      plantings: [
        {
          id: 'planting-first',
          container: 'bed',
          crop: 'radish',
          status: 'harvested',
          stage: 'harvest',
          startedOn: '2028-04-10',
        },
        {
          id: 'planting-batch',
          container: 'bed',
          crop: 'radish',
          status: 'active',
          stage: 'seedling',
          startedOn: '2028-07-02',
        },
      ],
      days: [],
    });

    expect(seasonOpenedOn(season, TODAY)).toBe('2028-04-10');
  });

  it('stays where a plant that carries over was planted, however many years pass', () => {
    // A perennial is not ended by a date and it is not ended by a frost, so the
    // season it went into is still the one the gardener is standing in. That is
    // the run staying open rather than a case anything tests for by name.
    const season = seasonOf({
      plantings: [
        {
          id: 'planting-perennial',
          container: 'bed',
          crop: 'radish',
          status: 'overwintering',
          stage: 'vegetative',
          startedOn: '2027-04-10',
        },
        ...TWO_SEASONS,
      ],
      days: [],
    });

    expect(seasonOpenedOn(season, TODAY)).toBe('2027-04-10');
  });

  it('is today where the garden holds no plants at all', () => {
    const season = seasonOf({ plantings: [], days: [] });

    expect(seasonOpenedOn(season, TODAY)).toBe(TODAY);
  });

  it('reads the plant rather than the calendar year it was planted in', () => {
    // The two plants are five months apart and both are in 2028, and the answer
    // is the day the first went in rather than the first of January.
    const season = seasonOf({ plantings: TWO_SEASONS, days: [] });

    expect(seasonOpenedOn(season, TODAY)).not.toBe('2028-01-01');
  });
});

/** The days of both seasons, one card each, with one of them answered. */
const BOTH_SEASONS: readonly WireSeededDay[] = [
  dayOn('2027-05-01', 'job-2027-unanswered'),
  dayOn('2027-05-02', 'job-2027-answered'),
  dayOn('2028-03-04', 'job-2028'),
  dayOn(TODAY, 'job-today'),
];

/** What the gardener answered, which is the one job the diary is written from. */
const ANSWERED = new Set(['job-2027-answered']);

/** The season above, trimmed on the day the gardener is standing in. */
function trimmed(): WireSeededSeason {
  return trimmedSeason({
    wire: seasonOf({ plantings: TWO_SEASONS, days: BOTH_SEASONS }),
    today: TODAY,
    answered: ANSWERED,
  });
}

/** Every card the trimmed plan still holds, by identifier. */
function cardsIn(season: WireSeededSeason): readonly string[] {
  return season.days.flatMap((day) => day.released.map((candidate) => candidate.id));
}

describe('trimming the plan back to the current season', () => {
  it('keeps every day from the day the season opened', () => {
    expect(trimmed().days.map((day) => day.date)).toContain('2028-03-04');
    expect(trimmed().days.map((day) => day.date)).toContain(TODAY);
  });

  it('drops a day of the season before it that nobody answered anything on', () => {
    expect(trimmed().days.map((day) => day.date)).not.toContain('2027-05-01');
    expect(cardsIn(trimmed())).not.toContain('job-2027-unanswered');
  });

  it('keeps the card the diary is written from, on the day it was handed over', () => {
    // The whole of what the captain kept. The diary resolves a completion months
    // afterwards by looking the card up in the season, so a plan that dropped it
    // would take the gardener's own entry out of the book for good.
    expect(cardsIn(trimmed())).toContain('job-2027-answered');
    expect(trimmed().days.map((day) => day.date)).toContain('2027-05-02');
  });

  it('drops the held reasons off a day it kept for the diary', () => {
    const kept = trimmed().days.find((day) => day.date === '2027-05-02');

    // A held reason explains a day to the screen that draws it, and no screen
    // draws a day a season behind.
    expect(kept?.held).toEqual([]);
  });

  it('cuts the weather at the same boundary the plan is cut at', () => {
    expect(trimmed().forecast.days.map((row) => row.date)).toEqual(['2028-03-04', TODAY]);
  });

  it('hands back the very same season when there is nothing to cut', () => {
    const once = trimmed();
    const twice = trimmedSeason({ wire: once, today: TODAY, answered: ANSWERED });

    expect(twice).toBe(once);
  });

  it('keeps the stretch behind today a rebuild still reads, whatever the season says', () => {
    // The season opened four days ago and the rebuild about to run still reads
    // the week the volume cap counts and the windows still covering today. A
    // boundary landing inside either would take work the gardener really was
    // given out of the count.
    const justOpened = '2028-03-08';
    const season = trimmedSeason({
      wire: seasonOf({
        plantings: TWO_SEASONS,
        days: [dayOn('2028-02-28', 'job-just-behind'), dayOn(justOpened, 'job-today')],
      }),
      today: justOpened,
      answered: new Set(),
    });

    expect(cardsIn(season)).toContain('job-just-behind');
  });

  it('leaves a season nothing has ended exactly as it is', () => {
    const standing = seasonOf({
      plantings: [STANDING_IN_2028],
      days: [dayOn('2028-03-04', 'job-2028'), dayOn(TODAY, 'job-today')],
    });

    expect(trimmedSeason({ wire: standing, today: TODAY, answered: new Set() })).toBe(standing);
  });

  it('keeps the last season a garden that holds nothing standing ever had', () => {
    // The run that closed is still the last run, so a gardener whose bed holds
    // only last year's spent plant is standing in last year. That is the
    // conservative direction on purpose: the trim gives a plan back rather than
    // deciding a gardener has no season at all.
    const spent = seasonOf({ plantings: [PICKED_IN_2027], days: BOTH_SEASONS });

    expect(cardsIn(trimmedSeason({ wire: spent, today: TODAY, answered: ANSWERED }))).toContain(
      'job-2027-unanswered',
    );
  });

  it('closes a run on the cell of the year the plant grew in, not the year it is read in', () => {
    // The 2027 run closes on the 2027 cell's own season end, which is the same
    // day `end.ts` ends a tender plant on. Dated by the year the trim runs in it
    // would still be open, and the whole of 2027 would be kept for ever.
    expect(seasonEndOf(2027).startsWith('2027-')).toBe(true);
    expect(seasonEndOf(2027) < '2028-03-04').toBe(true);
  });
});
