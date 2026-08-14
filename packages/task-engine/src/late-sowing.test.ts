import { addDays, formatIsoDate } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { lastSowingThatMatures, nextSowWindow } from './dates.js';
import { generateCandidates, type GenerationResult } from './generate.js';
import {
  MINNEAPOLIS,
  contextAt,
  day,
  forecastFrom,
  planting,
  realCrops,
} from './fixtures.test-helper.js';

/**
 * The sowing a gardener can still make late in the year.
 *
 * The captain settled it on 13 August 2026: a shortlist offers only what can
 * still be sown today, and a plan reaches as far as the words on it. Neither is
 * worth anything if the engine refuses every sowing from June onward, which is
 * what it did: `sow_outdoor_weeks_relative_to_last_frost` closes radish six
 * weeks after the last spring frost, and a garden set up in August therefore
 * held zero jobs for the rest of the year.
 *
 * The arithmetic these tests pin down, for Minneapolis in 2027:
 *
 * - the curated band runs 24 March to 2 June, counted from the average last
 *   frost on 21 April, because radish is hardy
 * - the first autumn frost is 14 October and radish takes at most 45 days from
 *   sowing to picking, so the last sowing that still matures goes in on
 *   30 August
 * - so the late window runs 9 August to 30 August, which is the longest a
 *   sowing task's own window may be, ending on that day
 */

/** The same record with a different answer to the one field under test. */
function withHabit(crop: CropRecord, habit: CropRecord['sowing']['late_sowing_habit']): CropRecord {
  return { ...crop, sowing: { ...crop.sowing, late_sowing_habit: habit } };
}

/**
 * Whether this crop's late window opens before its curated band has shut.
 *
 * Both windows are read through `nextSowWindow`, which is the only way in, so
 * the second is asked for on the day after the first shuts.
 *
 * @param crop - The curated record.
 * @returns True where the two windows run into each other.
 */
function overlaps(crop: CropRecord): boolean {
  const band = bandOf(crop);
  const spring = nextSowWindow(crop, MINNEAPOLIS, new Date('2027-01-01T00:00:00.000Z'), band);
  if (spring === null) return false;
  const late = nextSowWindow(crop, MINNEAPOLIS, addDays(spring.closes, 1), band);
  if (late?.countedBackFromFrost !== true) return false;
  return late.opens.getTime() < spring.closes.getTime();
}

/** The record's own outdoor band, or a failure naming the record that lacks one. */
function bandOf(crop: CropRecord) {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error(`${crop.slug} states no outdoor sowing window.`);
  return weeks;
}

/** Whether a pass offered a direct sowing. */
function sowingOf(result: GenerationResult): boolean {
  return result.candidates.some((candidate) => candidate.family === 'sow.direct');
}

/** The reason a pass gave for declining to offer one. */
function heldReason(result: GenerationResult): string {
  return result.held.find((item) => item.family === 'sow.direct')?.reason ?? '';
}

/** A radish nobody has sown yet, which is what onboarding writes. */
function unsownRadish() {
  return [planting({ id: 'p1', crop_slug: 'radish' })];
}

/**
 * A soil warm enough for the crop, on the one day being generated for.
 *
 * August soil is well above radish's 4.4 C germination minimum in every year the
 * archive holds, so a forecast that said otherwise would be testing the soil gate
 * rather than the window.
 */
function augustForecast(date: string) {
  return forecastFrom([date], [{ soil_temperature_c: 20 }]);
}

let crops: Awaited<ReturnType<typeof realCrops>>;

beforeAll(async () => {
  crops = await realCrops();
});

describe('the last sowing that still matures', () => {
  it('counts a crop record back from the frost the crop is planned against', () => {
    const radish = crops.get('radish');
    if (radish === undefined) throw new Error('The curated set has no radish.');

    expect(formatIsoDate(lastSowingThatMatures(radish, MINNEAPOLIS, 2027) ?? new Date(0))).toBe(
      '2027-08-30',
    );
  });

  it('adds the lead time under cover where maturity is counted from transplanting', () => {
    // Cherry tomato is 70 days from transplanting and up to 8 weeks under cover
    // before that, so the span is 126 days rather than 70. It is also tender, so
    // the frost it is planned against is 25 September rather than 14 October.
    const tomato = crops.get('cherry-tomato');
    if (tomato === undefined) throw new Error('The curated set has no cherry tomato.');

    expect(formatIsoDate(lastSowingThatMatures(tomato, MINNEAPOLIS, 2027) ?? new Date(0))).toBe(
      '2027-05-22',
    );
  });
});

describe('the window a sowing would now fall in', () => {
  it('is the curated band while the curated band is open', () => {
    const radish = crops.get('radish');
    if (radish === undefined) throw new Error('The curated set has no radish.');
    const weeks = radish.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error('Radish states no outdoor sowing window.');

    const window = nextSowWindow(radish, MINNEAPOLIS, new Date('2027-04-15T00:00:00.000Z'), weeks);

    expect(formatIsoDate(window?.opens ?? new Date(0))).toBe('2027-03-24');
    expect(formatIsoDate(window?.closes ?? new Date(0))).toBe('2027-06-02');
  });

  it('is the late one once the curated band has shut', () => {
    const radish = crops.get('radish');
    if (radish === undefined) throw new Error('The curated set has no radish.');
    const weeks = radish.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error('Radish states no outdoor sowing window.');

    const window = nextSowWindow(radish, MINNEAPOLIS, new Date('2027-08-13T00:00:00.000Z'), weeks);

    expect(formatIsoDate(window?.opens ?? new Date(0))).toBe('2027-08-09');
    expect(formatIsoDate(window?.closes ?? new Date(0))).toBe('2027-08-30');
  });

  it('is nothing at all once the last sowing that matures is behind', () => {
    const radish = crops.get('radish');
    if (radish === undefined) throw new Error('The curated set has no radish.');
    const weeks = radish.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error('Radish states no outdoor sowing window.');

    expect(
      nextSowWindow(radish, MINNEAPOLIS, new Date('2027-09-01T00:00:00.000Z'), weeks),
    ).toBeNull();
  });
});

describe('sow.direct in the late window', () => {
  it('offers the sowing a gardener who set the garden up in August can still make', async () => {
    // The whole of B2, as one assertion. Before the late window this pass held
    // with "the outdoor sowing window closed on 2027-06-02", and a first season
    // built in August therefore held nothing whatsoever.
    const context = await contextAt('2027-08-13', unsownRadish(), {
      forecast: augustForecast('2027-08-13'),
    });

    expect(sowingOf(generateCandidates(context))).toBe(true);
  });

  it('says when the late window opens rather than that the season is over', async () => {
    const context = await contextAt('2027-06-10', unsownRadish(), {
      forecast: forecastFrom(['2027-06-10']),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      'the outdoor sowing window opens on 2027-08-09',
    );
  });

  it('does not reopen the curated band in between', async () => {
    // 5 July is past the curated close and five weeks short of the late window.
    // Running the two together would have the product telling a Minneapolis
    // gardener to sow radish in high summer, which is the reading the curator
    // closed the band on.
    const context = await contextAt('2027-07-05', unsownRadish(), {
      forecast: forecastFrom(['2027-07-05'], [{ soil_temperature_c: 22 }]),
    });

    expect(sowingOf(generateCandidates(context))).toBe(false);
  });

  it('names the day the last sowing had to go in once the year is out', async () => {
    const context = await contextAt('2027-09-15', unsownRadish(), {
      forecast: forecastFrom(['2027-09-15'], [{ soil_temperature_c: 15 }]),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      'the last outdoor sowing of this crop that could still be picked before the frost on 2027-10-14 had to go in by 2027-08-30',
    );
  });

  it('still holds a late sowing whose soil is too cold, which is the gate the records name', async () => {
    const context = await contextAt('2027-08-13', unsownRadish(), {
      forecast: forecastFrom(['2027-08-13'], [{ soil_temperature_c: 3 }]),
    });

    expect(heldReason(generateCandidates(context))).toContain('below the 4°C minimum');
  });
});

describe('the seed for a late sowing', () => {
  it('is dated against the sowing that can still happen', async () => {
    // Four weeks before the late window opens, which is the acquisition lead
    // time. Dated against the curated band instead, this pass held with "the
    // seed had to be here by 2027-03-10", about a job it was three weeks from
    // offering.
    const context = await contextAt('2027-07-15', unsownRadish(), {
      forecast: forecastFrom(['2027-07-15'], [{ soil_temperature_c: 22 }]),
    });
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'acquire')).toBe(true);
  });
});

describe('a day past the end of the forecast', () => {
  it('still sows, because a sowing needs the calendar and the record and not the weather', async () => {
    // The forecast covers one day and the pass runs on another, which is what
    // every day of a plan past the forecast horizon looks like. The soil gate
    // has nothing to read, so it stands aside rather than refusing.
    const context = await contextAt('2027-08-20', unsownRadish(), {
      forecast: { ...augustForecast('2027-08-13'), days: [day('2027-08-13')] },
    });

    expect(sowingOf(generateCandidates(context))).toBe(true);
  });
});

describe('which crops have a late sowing at all', () => {
  it('is the record that says so, not the arithmetic', () => {
    // Radish with one field changed and nothing else. Before the catalogue
    // carried the claim, this returned the derived window whatever the record
    // said, because the engine never read the record at all.
    const radish = crops.get('radish');
    if (radish === undefined) throw new Error('The curated set has no radish.');
    const at = new Date('2027-08-13T00:00:00.000Z');

    expect(nextSowWindow(radish, MINNEAPOLIS, at, bandOf(radish))).not.toBeNull();
    expect(nextSowWindow(withHabit(radish, 'none'), MINNEAPOLIS, at, bandOf(radish))).toBeNull();
  });

  it('has nothing left for a crop whose record states none', () => {
    // Winter squash on 25 May. Iowa State's tender fall table names summer
    // squash and not this species, Minnesota and New Hampshire name no squash at
    // all, so the record answers `none` and the curated band shutting on 19 May
    // is the end of it. The derived window ran on to 28 May, which is the
    // product telling a Minneapolis gardener to sow winter squash on a date no
    // consulted source supports.
    const squash = crops.get('squash');
    if (squash === undefined) throw new Error('The curated set has no winter squash.');

    expect(
      nextSowWindow(squash, MINNEAPOLIS, new Date('2027-05-25T00:00:00.000Z'), bandOf(squash)),
    ).toBeNull();
  });

  it('still derives one where nobody has curated the answer yet', () => {
    // Zinnia, and the six other ornamental annuals beside it. Every fall
    // gardening publication read for this field names vegetables only, so the
    // record says `not_curated` rather than inventing a refusal, and the
    // arithmetic answers as it did before. This is the case that goes when the
    // last of the seven is curated, and the derivation goes with it.
    const zinnia = crops.get('zinnia');
    if (zinnia === undefined) throw new Error('The curated set has no zinnia.');

    expect(zinnia.sowing.late_sowing_habit).toBe('not_curated');
    expect(
      nextSowWindow(zinnia, MINNEAPOLIS, new Date('2027-07-01T00:00:00.000Z'), bandOf(zinnia)),
    ).not.toBeNull();
  });
});

describe('the curated band and the late window', () => {
  it('never join, on any crop in the catalogue', () => {
    // The rule the whole late window is allowed to exist under: the closing of
    // the curated band is where the sources stop, so a late window that opened
    // before it would be the product sowing a crop in the weeks the curator shut
    // it out of. Asserted over every curated record rather than over one,
    // because the floor is a single line and a crop added later gets no test of
    // its own. Two records lean on it today, carrot and sunflower: carrot's band
    // shuts on 16 June and the run of days before its last sowing starts on the
    // 15th, so without the floor it opens a day inside the band the curator
    // shut.
    const joined = [...crops.values()]
      .filter((crop) => crop.sowing.sow_outdoor_weeks_relative_to_last_frost !== undefined)
      .map((crop) => (overlaps(crop) ? crop.slug : null))
      .filter((slug) => slug !== null);

    expect(joined).toStrictEqual([]);
  });
});
