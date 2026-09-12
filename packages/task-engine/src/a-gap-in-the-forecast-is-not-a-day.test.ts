import type { FrostAnsweredDay, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * A day nothing forecast, and the two rules that used to count it anyway.
 *
 * A day the source gave an incomplete reading for is missing from the forecast
 * rather than stored as a day with no weather, so `forecast.days` can hold a gap
 * in the middle of it. Both rules here walked that list by position and read one
 * row as one calendar day, which turns the gap into a day the forecast never
 * had: a hot one for the heat interrupt, and a day of counted rain for the
 * watering hold.
 *
 * Either way it is a figure no source supplies, said to a gardener as though one
 * did, which is the same reading of silence as data that the whole of this path
 * exists to stop, only pointing the other way.
 *
 * A night no national model answered for is not one of these gaps. That day
 * keeps its place and says nobody answered, which is `frostUnansweredDaySchema`
 * and the file beside this one.
 */

/** The garden's own day every pass below runs on, and the first forecast row. */
const PASS_DAY = '2027-04-15';

/** The day after it, which is the last row before the gap. */
const THE_DAY_AFTER = '2027-04-16';

/** The days the forecast picks up on again, past the gap at 17 April. */
const PAST_THE_GAP: readonly string[] = ['2027-04-18', '2027-04-19', '2027-04-20', '2027-04-21'];

/**
 * A forecast with 17 April left out of it, one row per day it really reached.
 *
 * No national model answered for that day, so it is absent rather than present
 * and empty, and every case below is about what a rule makes of the hole.
 */
const DATES_WITH_A_GAP: readonly string[] = [PASS_DAY, THE_DAY_AFTER, ...PAST_THE_GAP];

/** A daily maximum well over the 26.7 C a radish record states as its heat onset. */
const HOT_C = 30;

/** A daily maximum well under it, so the day counts towards no run. */
const COOL_C = 15;

/** The key a justification cites one forecast row by, which is the cell and the day. */
function weatherRow(date: string): string {
  return `cell:44.98,-93.26:${date}`;
}

/** One radish standing in an open bed, at a stage its record puts at risk from heat. */
function radishAtRisk(): Planting {
  return planting({
    id: 'p1',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'vegetative',
  });
}

/** One radish seedling that has gone past the three days its record waters on. */
function thirstyRadish(): Planting {
  return planting({
    id: 'p1',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'seedling',
    last_watered_on: '2027-04-11',
  });
}

/** What one pass over the gapped forecast produced, released and held. */
async function passOverTheGap(plantings: readonly Planting[], rows: Partial<FrostAnsweredDay>[]) {
  const context = await contextAt(PASS_DAY, plantings, {
    forecast: forecastFrom(DATES_WITH_A_GAP, rows),
  });
  return generateCandidates(context);
}

describe('a heat run counted in days rather than in rows', () => {
  it('states the run the forecast really holds and stops at the gap', async () => {
    // Every row is hot, and only the first two of them are consecutive days.
    // Counted by position the card told the gardener the forecast still held six
    // days of heat from 15 April, one of which nothing had a reading for.
    const { candidates } = await passOverTheGap(
      [radishAtRisk()],
      DATES_WITH_A_GAP.map(() => ({ temperature_max_c: HOT_C })),
    );
    const heat = candidates.find((one) => one.family === 'heat.protect');

    expect(heat?.slot_values['run_days']).toBe(2);
    expect(heat?.justification.precondition).toContain('holds 2 days at or above');
    expect(heat?.justification.weather_rows).toStrictEqual([
      weatherRow(PASS_DAY),
      weatherRow(THE_DAY_AFTER),
    ]);
  });

  it('says nothing where the two hot rows sit either side of the gap', async () => {
    // 16 and 18 April are the hot ones, and the day between them is the day
    // nothing forecast. They are neighbours in the list and not in the calendar,
    // so they are one hot day each. Counted by position they were a run, and the
    // gardener was asked to get shade up for a spell nothing measured.
    const { candidates } = await passOverTheGap(
      [radishAtRisk()],
      [
        { temperature_max_c: COOL_C },
        { temperature_max_c: HOT_C },
        { temperature_max_c: HOT_C },
        { temperature_max_c: COOL_C },
        { temperature_max_c: COOL_C },
        { temperature_max_c: COOL_C },
      ],
    );

    expect(candidates.filter((one) => one.family === 'heat.protect')).toStrictEqual([]);
  });
});

/** What a radish record asks for over its three day cadence, which 20 mm covers. */
const RAIN_THAT_COVERS_IT_MM = 20;

describe('the rain a watering is weighed against', () => {
  it('is counted over the cadence in days and not over a count of rows', async () => {
    // The cadence is three days, which reaches to 17 April. Counted as three rows
    // it reached to 18 April instead, so a downpour a day past the cadence held
    // back a card the crop record wanted, under a sentence saying the rain was
    // forecast over the next three days.
    const { candidates, held } = await passOverTheGap(
      [thirstyRadish()],
      [{}, {}, { precipitation_mm: RAIN_THAT_COVERS_IT_MM }],
    );

    expect(candidates.filter((one) => one.family === 'water.outdoor')).toHaveLength(1);
    expect(held.find((one) => one.family === 'water.outdoor')).toBeUndefined();
  });

  it('cites only the days inside the cadence that the forecast really reached', async () => {
    const { candidates } = await passOverTheGap(
      [thirstyRadish()],
      [{}, {}, { precipitation_mm: RAIN_THAT_COVERS_IT_MM }],
    );
    const water = candidates.find((one) => one.family === 'water.outdoor');

    expect(water?.justification.weather_rows).toStrictEqual([
      weatherRow(PASS_DAY),
      weatherRow(THE_DAY_AFTER),
    ]);
  });

  it('tells the gardener the span the rain was counted over, not the rows it landed in', async () => {
    // The finding's own case. The cadence is three days from 15 April, 16 April
    // is missing from the forecast, and the downpour arrives on the 17th. The
    // rain really does cover what the crop wants over those three days, so the
    // watering is held; what may not happen is the sentence saying the rain is
    // forecast over the next two days, because the rows counted are two and the
    // days they span are three. The gardener would be told the rain arrives a
    // day sooner than the forecast says, on a figure no source supplies.
    const context = await contextAt(PASS_DAY, [thirstyRadish()], {
      forecast: forecastFrom(
        [PASS_DAY, '2027-04-17', '2027-04-18', '2027-04-19'],
        [{}, { precipitation_mm: RAIN_THAT_COVERS_IT_MM }],
      ),
    });
    const { held } = generateCandidates(context);
    const water = held.find((one) => one.family === 'water.outdoor');

    expect(water?.reason).toContain(
      `${String(RAIN_THAT_COVERS_IT_MM)} mm of rain is forecast over the next 3 days`,
    );
    // The wire half of the same sentence, which is what the phone says out loud
    // through `HELD_SENTENCE.rain_covers_watering`.
    expect(water?.note).toStrictEqual({ kind: 'rain_covers_watering', forecast_days: 3 });
  });

  it('still lets rain inside the cadence satisfy the job, gap or no gap', async () => {
    // The other half, so the fix cannot have been made by silencing the rain
    // hold. The same downpour one day earlier falls inside the cadence, and it
    // covers what the record asks for over those days.
    const { candidates, held } = await passOverTheGap(
      [thirstyRadish()],
      [{}, { precipitation_mm: RAIN_THAT_COVERS_IT_MM }],
    );

    expect(candidates.filter((one) => one.family === 'water.outdoor')).toStrictEqual([]);
    expect(held.find((one) => one.family === 'water.outdoor')?.reason).toContain(
      `${String(RAIN_THAT_COVERS_IT_MM)} mm of rain is forecast`,
    );
  });
});
