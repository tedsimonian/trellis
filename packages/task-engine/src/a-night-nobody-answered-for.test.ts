import {
  addDays,
  forecastDays,
  lastUsableDate,
  parseIsoDate,
  type ForecastReading,
  type FrostAnsweredDay,
  type GardenSpace,
  type Planting,
  type Task,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  contextAt,
  dayNobodyAnsweredFor,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  rowsOf,
} from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { unjustifiedWeatherTasks } from './withdrawal.js';

/**
 * A night none of the four national models gave a minimum temperature for.
 *
 * The row is kept and says nobody answered, rather than being written down as a
 * night with no frost or taken out of the series altogether. Both of the things
 * it is not are faults this product has already paid for once: a probability of
 * nought raises no warning on a night that kills a bed of tender plants, and a
 * missing row makes every reader that walks the forecast by position state a
 * span no source supplied.
 *
 * So each rule that meets such a night has to answer for it out loud, and these
 * are those answers.
 */

/** The garden's own day every pass below runs on, and the first forecast row. */
const PASS_DAY = '2027-04-15';

/** The night in the middle of the week that nobody answered for. */
const THE_SILENT_NIGHT = '2027-04-16';

/** The last day of the spell the open heat card below is about. */
const THE_DAY_THE_SPELL_ENDS = '2027-04-17';

/** A daily maximum well over the 26.7 C a radish record states as its heat onset. */
const HOT_C = 30;

/** A daily maximum well under it, so the day counts towards no run. */
const COOL_C = 15;

/** A minimum cold enough that every model answering it would reach the high band. */
const FROSTY_C = -2;

/** One bed, named so a task and the space it belongs to can be matched up. */
function oneBed(plantings: readonly Planting[]): GardenSpace {
  return outdoorSpaceNamed('space-1', plantings);
}

/** One radish standing in that bed, at a stage its record puts at risk from heat. */
function radish(): Planting {
  return planting({
    id: 'planting-1',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'vegetative',
  });
}

/** One basil, which is tender enough that a frosty night is a card. */
function basil(): Planting {
  return planting({
    id: 'planting-1',
    crop_slug: 'basil',
    status: 'active',
    current_stage_key: 'vegetative',
  });
}

/**
 * The two days a heat card raised on the pass day covers, and no more.
 *
 * The heat card below runs to the silent night, so a week under it would leave
 * the run one hot day past that night and the card proposed again for a reason
 * that is not the one being tested.
 */
const TWO_DAY_DATES: readonly string[] = [PASS_DAY, THE_SILENT_NIGHT];

/**
 * The week, with one night nobody answered for standing in its own place.
 *
 * Every other figure on that row is real: it is the two temperatures and the
 * rain the aggregate published, and only the frost is unanswered.
 */
function weekWithASilentNight(
  rows: Partial<FrostAnsweredDay>[] = [],
  dates: readonly string[] = APRIL_DATES,
): ForecastReading {
  const week = forecastFrom(dates, rows);
  return {
    ...week,
    days: forecastDays(
      rowsOf(week).map((row) =>
        row.date === THE_SILENT_NIGHT
          ? dayNobodyAnsweredFor(row.date, {
              temperature_min_c: row.temperature_min_c,
              temperature_max_c: row.temperature_max_c,
              precipitation_mm: row.precipitation_mm,
            })
          : row,
      ),
    ),
  };
}

describe('the frost warning', () => {
  it('raises no card for a night nobody answered for, and says so rather than passing it over', async () => {
    // The aggregate says this night is well below freezing and not one national
    // model answered for it. There is no probability to state, so there is no
    // card to raise; what may not happen is the night going by in silence, as
    // though the rule had looked at it and found nothing.
    const context = await contextAt(PASS_DAY, [basil()], {
      space: oneBed([basil()]),
      forecast: weekWithASilentNight([{}, { temperature_min_c: FROSTY_C }]),
    });

    const { candidates, held } = generateCandidates(context);

    expect(candidates.filter((one) => one.family === 'frost.protect')).toStrictEqual([]);
    expect(held.find((one) => one.family === 'frost.protect')?.reason).toContain(
      `no national model gave a minimum temperature for ${THE_SILENT_NIGHT}`,
    );
  });

  it('still warns about a frosty night past the one nobody answered for', async () => {
    // The walk does not stop at the silent night. A night further out that the
    // models did answer for is a night the gardener is told to cover for, which
    // is what stops the hold above turning into a week of silence.
    //
    // Read off the validator rather than off the generator, because the claim is
    // that the gardener is warned and a candidate is one gate short of that.
    const context = await contextAt(PASS_DAY, [basil()], {
      space: oneBed([basil()]),
      forecast: weekWithASilentNight([
        {},
        {},
        { frost_probability: 1, frost_band: 'high', temperature_min_c: FROSTY_C },
      ]),
    });

    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);
    const frost = validated.find((one) => one.family === 'frost.protect');

    expect(frost?.slot_values['frost_probability_percent']).toBe(100);
    expect(frost?.justification.precondition).toContain('2027-04-17');
  });
});

describe('a heat card standing over a night nobody answered for', () => {
  /** The open card the gardener is already holding, about the run from the pass day. */
  function openHeatCard(overrides: Partial<Task> = {}): Task {
    return {
      id: 'task-heat',
      garden_space_id: 'space-1',
      planting_id: 'planting-1',
      subject_task_id: null,
      candidate_id: 'candidate-1',
      template_id: 'heat.protect.bolt',
      slot_values: {},
      crop_version: 1,
      headline: 'Shade the radish',
      card_body: 'Two days at or above 26.7C are forecast.',
      instructions: 'Get shade cloth over the bed before the middle of the day.',
      diary_headline: 'Shaded the radish',
      diary_note: 'A hot spell was forecast, so the bed was shaded.',
      success_criterion: 'The cloth is over the bed.',
      urgency: 4,
      weather_dependent: true,
      window_start: new Date('2027-04-15T00:00:00.000Z'),
      window_end: new Date('2027-04-18T00:00:00.000Z'),
      status: 'released',
      created_at: new Date('2027-04-15T00:00:00.000Z'),
      ...overrides,
    };
  }

  it('is not taken back, because the day is still a day of the run', async () => {
    // The spell runs 15 to 17 April and no national model answered for the 16th.
    // The row is kept, so the run is still three days, the pass proposes the job
    // again and the card stands. Dropping that row instead broke the run at the
    // gap: the pass proposed nothing, the card was cancelled as
    // `precondition_false`, and the gardener read "the weather that justified it
    // has changed" on a morning when the weather had not changed and the hot day
    // was still forecast.
    const space = oneBed([radish()]);
    const forecast = weekWithASilentNight([
      { temperature_max_c: HOT_C },
      { temperature_max_c: HOT_C },
      { temperature_max_c: HOT_C },
    ]);
    const context = await contextAt(PASS_DAY, [radish()], { space, forecast });

    const { candidates } = generateCandidates(context);

    expect(candidates.find((one) => one.family === 'heat.protect')?.slot_values['run_days']).toBe(
      3,
    );
    expect(
      unjustifiedWeatherTasks(space, [openHeatCard()], candidates, forecast, PASS_DAY),
    ).toStrictEqual([]);
  });

  it('keeps its card where the day it is about is missing from the series', async () => {
    // Not a counterfactual. A day the aggregate gave an incomplete reading for is
    // really dropped at the weather edge, so this is the live case: the card
    // names a spell running to 17 April and the pass holds no row for the 17th
    // at all. Nothing is proposed, because the run broke where the row went.
    //
    // Taking the card back on that writes "the weather that justified it has
    // changed" into the gardener's book on a morning when the weather did not
    // change and nobody knows what the day the card names will do. The pass has
    // no answer about that day, so the card stands.
    const space = oneBed([radish()]);
    const week = forecastFrom(APRIL_DATES, [
      { temperature_max_c: HOT_C },
      { temperature_max_c: COOL_C },
      { temperature_max_c: HOT_C },
    ]);
    const card = openHeatCard();
    const itsOwnDay = lastUsableDate(card);
    const gapped = {
      ...week,
      days: forecastDays(rowsOf(week).filter((row) => row.date !== itsOwnDay)),
    };
    const context = await contextAt(PASS_DAY, [radish()], { space, forecast: gapped });

    const { candidates } = generateCandidates(context);

    expect(itsOwnDay).toBe(THE_DAY_THE_SPELL_ENDS);
    expect(candidates.filter((one) => one.family === 'heat.protect')).toStrictEqual([]);
    expect(unjustifiedWeatherTasks(space, [card], candidates, gapped, PASS_DAY)).toStrictEqual([]);
  });

  it('is taken back where the heat really did go out of the forecast', async () => {
    // The other half, so the claim above is not the withdrawal rule being blind.
    // The same silent night, and a week that is no longer hot: the job is not
    // proposed, and the card goes.
    const space = oneBed([radish()]);
    const forecast = weekWithASilentNight([{ temperature_max_c: COOL_C }]);
    const context = await contextAt(PASS_DAY, [radish()], { space, forecast });

    const { candidates } = generateCandidates(context);
    const card = openHeatCard();

    expect(unjustifiedWeatherTasks(space, [card], candidates, forecast, PASS_DAY)).toStrictEqual([
      card,
    ]);
  });

  it('is taken back on the silent night itself, because the heat run turns on no frost figure', async () => {
    // The other side of the guard below, and the reason it is keyed per family
    // rather than on frost for everything. This card's own last day is the night
    // nobody answered for, and a heat card does not turn on the frost figure at
    // all: its own figure is the daily maximum, which the row states. So the
    // silence says nothing about this job and the cooled week withdraws it
    // exactly as it would on any other day.
    const space = oneBed([radish()]);
    const forecast = weekWithASilentNight([{ temperature_max_c: COOL_C }], TWO_DAY_DATES);
    const context = await contextAt(PASS_DAY, [radish()], { space, forecast });

    const { candidates } = generateCandidates(context);
    // A heat window shuts at the UTC end of its last hot day, so a card whose
    // own last day is the silent night ends at the midnight that opens the day
    // after it.
    const card = openHeatCard({ window_end: addDays(parseIsoDate(THE_SILENT_NIGHT), 1) });

    expect(lastUsableDate(card)).toBe(THE_SILENT_NIGHT);
    expect(unjustifiedWeatherTasks(space, [card], candidates, forecast, PASS_DAY)).toStrictEqual([
      card,
    ]);
  });
});

describe('a frost card standing over the night nobody answered for', () => {
  /**
   * The card an earlier pass raised about that night, still open this morning.
   *
   * Raised on the pass day itself, when every model put the night in the high
   * band, which is the trace this guard was reported against.
   */
  function openFrostCard(): Task {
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
      card_body: 'Frost is likely, at about 80 percent.',
      instructions: 'Cover the plants before dark and take it off in the morning.',
      diary_headline: 'Covered the basil',
      diary_note: 'Frost was forecast, so the plants were covered before dark.',
      success_criterion: 'The cover is over the plants and weighted at the edges.',
      urgency: 4,
      weather_dependent: true,
      window_start: new Date(`${PASS_DAY}T00:00:00.000Z`),
      // A frost window shuts at the UTC end of the frosty day, which is the
      // midnight that opens the day after it, so the card's own last usable day
      // is the silent night itself.
      window_end: addDays(parseIsoDate(THE_SILENT_NIGHT), 1),
      status: 'released',
      created_at: new Date(`${PASS_DAY}T00:00:00.000Z`),
    };
  }

  it('keeps its warning, because the pass has no answer about the night it names', async () => {
    // The worst shape of this defect. The models put the night in the high band
    // when the card was raised and have gone quiet about it since, so the frost
    // walk proposes nothing for it, by design: there is no probability to raise
    // a card from. Reading that absence as the frost having gone takes the one
    // warning this product interrupts a gardener for off the plan, on a night
    // that may still kill the bed, and there is no getting it back.
    const space = oneBed([basil()]);
    const forecast = weekWithASilentNight();
    const context = await contextAt(PASS_DAY, [basil()], { space, forecast });

    const { candidates } = generateCandidates(context);
    const card = openFrostCard();

    expect(lastUsableDate(card)).toBe(THE_SILENT_NIGHT);
    expect(candidates.filter((one) => one.family === 'frost.protect')).toStrictEqual([]);
    expect(unjustifiedWeatherTasks(space, [card], candidates, forecast, PASS_DAY)).toStrictEqual(
      [],
    );
  });

  it('is still taken back where the night was answered and the frost went', async () => {
    // The control, so the claim above is the guard holding rather than the
    // withdrawal rule having gone blind. The same card over a week every model
    // answered for, and the night it names has thawed: the pass really did have
    // something to judge the card on, and the card goes.
    const space = oneBed([basil()]);
    const forecast = forecastFrom(APRIL_DATES);
    const context = await contextAt(PASS_DAY, [basil()], { space, forecast });

    const { candidates } = generateCandidates(context);
    const card = openFrostCard();

    expect(unjustifiedWeatherTasks(space, [card], candidates, forecast, PASS_DAY)).toStrictEqual([
      card,
    ]);
  });

  it('keeps its warning where the night is missing from the series altogether', async () => {
    // Silence of the other kind, and the same answer. A day the aggregate gave
    // an incomplete reading for is absent from the series, so this pass knows
    // nothing whatever about the night the card names. A card taken back on that
    // is taken back on nothing.
    const space = oneBed([basil()]);
    const week = forecastFrom(APRIL_DATES);
    const gapped = {
      ...week,
      days: forecastDays(rowsOf(week).filter((row) => row.date !== THE_SILENT_NIGHT)),
    };
    const context = await contextAt(PASS_DAY, [basil()], { space, forecast: gapped });

    const { candidates } = generateCandidates(context);
    const card = openFrostCard();

    expect(unjustifiedWeatherTasks(space, [card], candidates, gapped, PASS_DAY)).toStrictEqual([]);
  });
});
