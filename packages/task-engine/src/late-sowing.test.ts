import { addDays, forecastDays, formatIsoDate } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { lastSowingThatMatures, nextSowWindow, outdoorSowWindows } from './dates.js';
import { generateCandidates, type GenerationResult } from './generate.js';
import { sowDirectFields } from './sowing-confidence.js';
import { validateCandidates } from './validate.js';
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
 * - radish is sown at intervals, so its late window runs the whole stretch
 *   between those two, 2 June to 30 August
 *
 * Lettuce is the crop the other half of that rule is read off, because its
 * record says `single_sowing`. Its curated band runs 31 March to 7 April and its
 * late window is the three weeks ending on 26 July, so it still has a stretch
 * with no sowing in it and that stretch is correct.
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
  if (late === null || late.dating === 'curated_band') return false;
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

/** The same, for the crop whose record says it is sown once a season. */
function unsownLettuce() {
  return [planting({ id: 'p1', crop_slug: 'lettuce' })];
}

/** The same again, for a crop whose record states no late sowing whatsoever. */
function unsownCantaloupe() {
  return [planting({ id: 'p1', crop_slug: 'cantaloupe' })];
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

    expect(formatIsoDate(window?.opens ?? new Date(0))).toBe('2027-06-02');
    expect(formatIsoDate(window?.closes ?? new Date(0))).toBe('2027-08-30');
  });

  it('is the three weeks before the last sowing where the crop is sown once', () => {
    // Lettuce, whose record says `single_sowing`. Iowa State's rule dates a late
    // single sowing to one day, so the run around it is the product's own slack
    // rather than a claim about the crop, and it is unchanged by the succession
    // rule above.
    const lettuce = crops.get('lettuce');
    if (lettuce === undefined) throw new Error('The curated set has no lettuce.');
    const weeks = lettuce.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error('Lettuce states no outdoor sowing window.');

    const window = nextSowWindow(lettuce, MINNEAPOLIS, new Date('2027-07-10T00:00:00.000Z'), weeks);

    expect(formatIsoDate(window?.opens ?? new Date(0))).toBe('2027-07-05');
    expect(formatIsoDate(window?.closes ?? new Date(0))).toBe('2027-07-26');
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
    // Lettuce, because radish no longer has a day this sentence could be said
    // on: its two windows abut. A crop sown once a season still has a stretch
    // between them, and on 10 June the lettuce one is 25 days off, which is past
    // the fortnight of lookahead a sowing is offered on.
    const context = await contextAt('2027-06-10', unsownLettuce(), {
      forecast: forecastFrom(['2027-06-10']),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      'the outdoor sowing window opens on 2027-07-05',
    );
  });

  it('names the day the last sowing had to go in once the year is out', async () => {
    const context = await contextAt('2027-09-15', unsownRadish(), {
      forecast: forecastFrom(['2027-09-15'], [{ soil_temperature_c: 15 }]),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      'the last outdoor sowing of this crop that could still be picked before the frost on 2027-10-14 had to go in by 2027-08-30',
    );
  });

  it('blames the record rather than the frost where the record is what shut the window', async () => {
    // Finding 3 of MVP walkthrough 8. Cantaloupe's curated band shuts on 5 May
    // in Minneapolis and `late_sowing_habit: none` means nothing follows it. Its
    // own countback from the frost puts the last sowing that still matures on
    // 2 July, eight weeks later, so the frost is not what ran out and a sentence
    // naming it was false about this crop on every day from 6 May.
    const context = await contextAt('2027-06-01', unsownCantaloupe(), {
      forecast: forecastFrom(['2027-06-01'], [{ soil_temperature_c: 20 }]),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      "the last outdoor sowing window this crop's record states shut on 2027-05-05",
    );

    // And the date it names is the deadline the plant list names too, which is
    // the whole discipline of this seam: `sowingIsShutFor` says "this crop has
    // no second sowing" about the same crop on the same day.
    const crop = crops.get('cantaloupe');
    if (crop === undefined) throw new Error('The catalogue has no cantaloupe.');
    expect(formatIsoDate(lastSowingThatMatures(crop, MINNEAPOLIS, 2027) ?? new Date(0))).toBe(
      '2027-07-02',
    );
  });

  it('still holds a late sowing whose soil is too cold, which is the gate the records name', async () => {
    const context = await contextAt('2027-08-13', unsownRadish(), {
      forecast: forecastFrom(['2027-08-13'], [{ soil_temperature_c: 3 }]),
    });

    expect(heldReason(generateCandidates(context))).toContain('below the 4°C minimum');
  });
});

describe('the stretch between the two windows', () => {
  /*
   * The dead stretch this shape was rewritten for. Every pass below runs in the
   * same garden against the same warm soil, so the only thing between them is
   * what each record says about how often its own crop is sown.
   *
   * The stretch was 67 days wide for radish and 54 for bush bean, and the two
   * crops sown at intervals no longer have one at all. The last case is lettuce,
   * whose record says `single_sowing`: it still has one, on the same day, and
   * that is correct.
   */

  it('is not there at all for a crop the record says is sown at intervals', async () => {
    const context = await contextAt('2027-07-05', unsownRadish(), {
      forecast: forecastFrom(['2027-07-05'], [{ soil_temperature_c: 22 }]),
    });

    expect(sowingOf(generateCandidates(context))).toBe(true);
  });

  it('is not there for a bush bean either, on a day its own sources sow one', async () => {
    // Utah State has bush beans sown "every 14-21 days until mid-July", and this
    // is the middle of that. The bean's curated band shut on 12 May and its last
    // sowing that matures goes in on 27 July, so the old shape opened nothing
    // until 6 July.
    const context = await contextAt(
      '2027-06-20',
      [planting({ id: 'p1', crop_slug: 'bush-bean' })],
      {
        forecast: forecastFrom(['2027-06-20'], [{ soil_temperature_c: 22 }]),
      },
    );

    expect(sowingOf(generateCandidates(context))).toBe(true);
  });

  it('is still there for a crop the record says is sown once a season', async () => {
    // Lettuce on the same day, and it must stay quiet. One sowing a season is
    // dated to one day by counting back from the frost, and nothing in this
    // change was evidence for spreading that across the summer.
    const context = await contextAt('2027-06-20', unsownLettuce(), {
      forecast: forecastFrom(['2027-06-20'], [{ soil_temperature_c: 22 }]),
    });

    expect(sowingOf(generateCandidates(context))).toBe(false);
    expect(heldReason(generateCandidates(context))).toBe(
      'the outdoor sowing window opens on 2027-07-05',
    );
  });
});

describe('a crop the record cannot honestly date', () => {
  it('stays silent through the whole stretch, however wide the window is', async () => {
    // Sunflower is sown at intervals, so the shape above gives it a late window
    // running from the day its band shuts. It is offered nothing all the same:
    // its record marks `sow_outdoor_weeks_relative_to_last_frost` low, and a
    // candidate citing a field the record marked low is refused outright. A
    // wider window is not evidence, so widening one must not turn a curated
    // silence into advice.
    // Sunflower names both ways of starting, so the gardener's own answer is
    // what puts this one on the outdoor sowing at all.
    const context = await contextAt(
      '2027-05-22',
      [planting({ id: 'p1', crop_slug: 'sunflower', raised_under_cover: false })],
      { forecast: forecastFrom(['2027-05-22'], [{ soil_temperature_c: 22 }]) },
    );
    const { candidates } = generateCandidates(context);
    const { validated, judged } = validateCandidates(context, candidates);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(true);
    expect(validated.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    expect(judged.find((row) => row.candidate.family === 'sow.direct')?.reason).toContain(
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
    );
  });
});

describe('the seed for a late sowing', () => {
  it('is dated against the sowing that can still happen', async () => {
    // Four weeks before the late window opens, which is the acquisition lead
    // time. Dated against the curated band instead, this pass held with "the
    // seed had to be here by 2027-03-10", about a job it was three weeks from
    // offering.
    //
    // Lettuce rather than radish, because a crop sown at intervals no longer has
    // a day with its late window still ahead of it: the two abut. The claim is
    // the same one and it is read off the same late window.
    const context = await contextAt('2027-06-10', unsownLettuce(), {
      forecast: forecastFrom(['2027-06-10'], [{ soil_temperature_c: 22 }]),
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
      forecast: {
        ...augustForecast('2027-08-13'),
        days: forecastDays([day('2027-08-13')]),
      },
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

describe('a crop whose autumn sowing overwinters', () => {
  it('is given an autumn window, dated by emergence rather than by picking', () => {
    // Sweet pea, and the first record in the catalogue to answer
    // `overwinters_from_autumn_sowing`. Three extension services publish an
    // autumn sowing for this crop and all three describe plants left in the
    // ground through the winter, so the sowing is not racing the frost to a
    // harvest: it is racing it to a seedling.
    //
    // The window that gave is 2 to 23 September in Minneapolis, which is
    // Cornell's slow end of germination, 21 days, counted back from the first
    // autumn frost on 14 October. Iowa State dates the same fall planting for
    // this group to mid to late September in Iowa, which is the check on it.
    //
    // Before the vocabulary could hold the claim the record read `not_curated`
    // and the engine counted 120 days to bloom back from that frost instead,
    // which put the "late" window at 26 May to 16 June: a spring sowing under
    // an autumn name, dated off a figure written for the Arizona low desert.
    const sweetPea = crops.get('sweet-pea');
    if (sweetPea === undefined) throw new Error('The curated set has no sweet pea.');
    const windows = outdoorSowWindows(sweetPea, MINNEAPOLIS, 2027, bandOf(sweetPea));

    expect(
      windows.map((window) => `${formatIsoDate(window.opens)}..${formatIsoDate(window.closes)}`),
    ).toStrictEqual(['2027-03-24..2027-03-31', '2027-09-02..2027-09-23']);
    expect(windows.at(-1)?.dating).toBe('overwinters');
  });

  it('rests on the germination period and never on the days to maturity', () => {
    // The mechanism behind the sowing rather than its dates. `validateCandidates`
    // refuses a candidate citing a field the record marks low, and sweet pea
    // marks its days to maturity low and still does, so this window can only
    // exist because it is dated from a different figure. A rule cites what it
    // used, so the citation is where that is provable.
    const sweetPea = crops.get('sweet-pea');
    if (sweetPea === undefined) throw new Error('The curated set has no sweet pea.');
    const late = nextSowWindow(
      sweetPea,
      MINNEAPOLIS,
      new Date('2027-09-10T00:00:00.000Z'),
      bandOf(sweetPea),
    );
    if (late === null) throw new Error('Sweet pea has no sowing window left on 10 September.');
    const fields = sowDirectFields(sweetPea, late);

    expect(fields).toContain('sowing.germination_days');
    expect(fields).toContain('sowing.late_sowing_habit');
    expect(fields).not.toContain('sowing.days_to_maturity');
  });

  it('goes back to the countback the moment the record stops claiming it', () => {
    // The same record with one field changed and nothing else, which is how the
    // rest of this file proves the engine reads the catalogue rather than
    // deciding for itself. `not_curated` is what sweet pea said until 22 August
    // 2026, and it is the derivation the enumeration keeps visible.
    const sweetPea = crops.get('sweet-pea');
    if (sweetPea === undefined) throw new Error('The curated set has no sweet pea.');
    const derived = withHabit(sweetPea, 'not_curated');
    const windows = outdoorSowWindows(derived, MINNEAPOLIS, 2027, bandOf(derived));

    expect(formatIsoDate(windows.at(-1)?.closes ?? new Date(0))).toBe('2027-06-16');
    expect(windows.at(-1)?.dating).toBe('matures_before_frost');
  });
});

describe('the curated band and the late window', () => {
  it('never overlap, on any crop in the catalogue', () => {
    // The rule the whole late window is allowed to exist under: the opening of
    // the curated band is the end of that field the sources do publish, so a
    // late window that opened before the band shut would be the product sowing a
    // crop earlier in the year than any source says it may go in. A crop sown at
    // intervals opens its late window on the day the band closes, which is that
    // floor read at its tightest; a crop sown once counts a run back from the
    // frost and is held to the same floor when the run reaches behind it.
    // Asserted over every curated record rather than over one, because the floor
    // is a single line and a crop added later gets no test of its own. Nothing
    // in Minneapolis leans on it hard today, but a short season does: marigold
    // and sweet pea at Flagstaff both have fewer than three weeks between the
    // day their band shuts and the last sowing that matures, so without the
    // floor each would open inside the band the curator shut.
    const joined = [...crops.values()]
      .filter((crop) => crop.sowing.sow_outdoor_weeks_relative_to_last_frost !== undefined)
      .map((crop) => (overlaps(crop) ? crop.slug : null))
      .filter((slug) => slug !== null);

    expect(joined).toStrictEqual([]);
  });
});
