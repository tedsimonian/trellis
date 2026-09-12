import {
  BASE_URGENCY_BY_FAMILY,
  HARDENING_FULL_DAY_HOURS,
  NOTIFICATION_POLICY,
  TASK_VOLUME_CAPS,
  addDays,
  dayAndShortMonth,
  differenceInDays,
  forecastDays,
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { hardeningOffOpens, plantOutDate } from './dates.js';
import { generateCandidates, type GenerationResult } from './generate.js';
import { hardeningSchedule } from './hardening.js';
import { replaySeason, type ReplayedSeason } from './replay.js';
import { validateCandidates } from './validate.js';
import {
  MINNEAPOLIS,
  contextAt,
  dayNobodyAnsweredFor,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
  rowsOf,
} from './fixtures.test-helper.js';

/**
 * Hardening off, and the gardener who bought a plant instead of sowing a seed.
 *
 * Cherry tomato is the crop every test here uses, because it is the one a
 * beginner walks out of a garden centre holding. Its record states 14 days of
 * hardening off, cited to NC State chapter 13, and it is `tender`, so its
 * planting-out date is held to the late end of the spring frost band.
 *
 * The arithmetic these tests pin down, for Minneapolis in 2027:
 *
 * - the average last spring frost is 21 April and the ninth-in-ten date is 3 May
 * - the record sets the plants out two weeks after the average, which is 5 May,
 *   and that is later than 3 May, so 5 May stands
 * - 14 days of hardening off before that opens the run on 21 April
 * - a bought plant therefore has to be in the garden by 21 April, which is a
 *   fortnight before the day it goes in the ground
 *
 * And for Flagstaff, where the derived frost dates cannot be trusted and the
 * terrain guard pulls the planting window in by 34 days at each end:
 *
 * - the raw cell would set the plants out on 15 May and open the run on 1 May
 * - the guarded cell sets them out on 18 June and opens the run on 4 June
 */

/**
 * How far the terrain guard pulls the planting window in at each end, in days.
 *
 * Restated here rather than imported, because `packages/climate` is not a
 * dependency of the engine and must not become one: the guard is applied where a
 * cell is read, on the way in. The composition of the two, which is the thing
 * that actually protects a mountain gardener, is proved at the seam where they
 * meet, in `tools/simulate/src/frost-guarded-scheduling.test.ts`. If the margin
 * moves there, this figure fails here and says so.
 */
const TERRAIN_GUARD_MARGIN_DAYS = 34;

/** The Flagstaff cell as `data/climate` records it, which is a measurement. */
const FLAGSTAFF_MEASURED: ClimateCell = {
  cell_key: '35.14,-111.67',
  latitude: 35.14,
  longitude: -111.67,
  // The official map says 6a and the same temperature series the frost dates
  // come from derives 7a. Two half-zones apart is what makes the guard fire.
  hardiness_zone: '6a',
  zone_source: 'usda_phzm',
  derived_hardiness_zone: '7a',
  mean_annual_extreme_min_c: -16.2,
  // 29 April, and 15 May at the ninetieth percentile.
  last_spring_frost: { p10_day_of_year: 106, p50_day_of_year: 119, p90_day_of_year: 135 },
  first_autumn_frost: { p10_day_of_year: 273, p50_day_of_year: 288, p90_day_of_year: 309 },
  growing_season_days: 169,
  soil_temp_10c_day_of_year: 99,
  source_note: 'Inline test fixture matching the derived Flagstaff cell.',
  computed_at: '2026-08-09T00:00:00.000Z',
};

/**
 * The same cell after the terrain guard has moved it, which is what the product
 * plans a mountain garden against.
 *
 * The whole spring band moves, not only the median, because a tender crop is
 * anchored on the ninetieth percentile and that anchor has to move with the rest
 * of it.
 */
const FLAGSTAFF_GUARDED: ClimateCell = {
  ...FLAGSTAFF_MEASURED,
  last_spring_frost: {
    p10_day_of_year: 106 + TERRAIN_GUARD_MARGIN_DAYS,
    p50_day_of_year: 119 + TERRAIN_GUARD_MARGIN_DAYS,
    p90_day_of_year: 135 + TERRAIN_GUARD_MARGIN_DAYS,
  },
  first_autumn_frost: {
    p10_day_of_year: 273 - TERRAIN_GUARD_MARGIN_DAYS,
    p50_day_of_year: 288 - TERRAIN_GUARD_MARGIN_DAYS,
    p90_day_of_year: 309 - TERRAIN_GUARD_MARGIN_DAYS,
  },
};

/** Seven consecutive dates from one, which is the forecast horizon the engine sees. */
function weekFrom(start: string): readonly string[] {
  const first = parseIsoDate(start);
  return Array.from({ length: 7 }, (_unused, offset) => formatIsoDate(addDays(first, offset)));
}

/** A bought cherry tomato plant, standing where a bought plant stands. */
function boughtPlant(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'p1',
    crop_slug: 'cherry-tomato',
    quantity: 3,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-21',
    started_on: '2027-04-21',
    ...overrides,
  });
}

/** The hardening candidate a pass produced, if it produced one. */
function hardeningOf(result: GenerationResult): TaskCandidate | undefined {
  return result.candidates.find((candidate) => candidate.family === 'harden_off');
}

/** The reason a pass gave for declining to produce one. */
function heldReason(result: GenerationResult, family: string): string | undefined {
  return result.held.find((item) => item.family === family)?.reason;
}

/** A context on a date, with a forecast that actually covers that date. */
async function dayIn(
  date: string,
  plantings: readonly Planting[],
  overrides: Partial<GenerationContext> = {},
): Promise<GenerationContext> {
  return contextAt(date, plantings, { forecast: forecastFrom(weekFrom(date)), ...overrides });
}

describe('the derived hardening-off schedule', () => {
  it('lands on every figure both sources publish, over the fourteen days the record states', () => {
    const schedule = hardeningSchedule(14);

    expect(schedule).not.toBeNull();
    // Michigan State's single hour on day one, climbing at the gentler of the
    // two rates it publishes.
    expect(schedule?.[0]).toEqual({ day: 1, hours: 1, phase: 'sheltered' });
    // Illinois's "2-3 hours" on the first days.
    expect(schedule?.slice(1, 3).map((step) => step.hours)).toEqual([2, 3]);
    // Illinois's "10-12 hours a day for a few days", which is where the plants
    // come out of shelter and into the open sun.
    expect(schedule?.slice(9, 12)).toEqual([
      { day: 10, hours: 10, phase: 'open_sun' },
      { day: 11, hours: 11, phase: 'open_sun' },
      { day: 12, hours: 12, phase: 'open_sun' },
    ]);
    // And its couple of nights out to finish.
    expect(schedule?.slice(12)).toEqual([
      { day: 13, hours: null, phase: 'overnight' },
      { day: 14, hours: null, phase: 'overnight' },
    ]);
  });

  it('never asks for more hours than a full day, however long the record makes the run', () => {
    const schedule = hardeningSchedule(21);
    const hours = schedule?.map((step) => step.hours ?? 0) ?? [];

    expect(Math.max(...hours)).toBe(HARDENING_FULL_DAY_HOURS.max);
  });

  it('takes the faster published rate when the run is short enough to need it', () => {
    // Ten days leaves eight to ramp in, and one hour a day would only reach
    // eight. Two hours a day is the other rate Michigan State publishes and it
    // reaches a full day, so it is the one taken.
    const schedule = hardeningSchedule(10);

    expect(schedule?.[1]?.hours).toBe(3);
    expect(schedule?.[7]?.hours).toBe(HARDENING_FULL_DAY_HOURS.max);
  });

  it('refuses to invent a ramp for a run too short for any published rate', () => {
    // Six days leaves four to climb eleven hours in, which is nearly three hours
    // a day and no source publishes that. Silence rather than a steeper ramp of
    // the engine's own.
    expect(hardeningSchedule(6)).toBeNull();
    expect(hardeningSchedule(2)).toBeNull();
  });
});

describe('scheduling the run backwards from planting out', () => {
  it("opens it the record's own number of days before the plants go out", async () => {
    const context = await dayIn('2027-04-21', [boughtPlant()]);

    expect(formatIsoDate(plantOutDate(context, context.crops.get('cherry-tomato')!)!)).toBe(
      '2027-05-05',
    );
    expect(formatIsoDate(hardeningOffOpens(context, context.crops.get('cherry-tomato')!)!)).toBe(
      '2027-04-21',
    );
  });

  it('says nothing before that day, and names the date it will start', async () => {
    const context = await dayIn('2027-04-18', [boughtPlant()]);
    const result = generateCandidates(context);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain('2027-04-21');
    expect(heldReason(result, 'harden_off')).toContain('2027-05-05');
  });

  it('offers the first day on the day it opens, and explains what it is for', async () => {
    const context = await dayIn('2027-04-21', [boughtPlant()]);
    const candidate = hardeningOf(generateCandidates(context));

    expect(candidate?.template_id).toBe('harden_off.first_day');
    expect(candidate?.slot_values['hardening_days']).toBe(14);
    expect(candidate?.slot_values['planting_out_date']).toBe(dayAndShortMonth('2027-05-05'));
    expect(candidate?.justification.crop_fields).toContain('sowing.hardening_off_days');
  });

  it('gives one day of the run a window one day long', async () => {
    const context = await dayIn('2027-04-21', [boughtPlant()]);
    const candidate = hardeningOf(generateCandidates(context))!;
    const hours =
      (candidate.window_end.getTime() - candidate.window_start.getTime()) / (60 * 60 * 1000);

    // A window as long as the run would be markable as done on day one, and the
    // product would then believe a soft plant was ready.
    expect(hours).toBe(24);
  });
});

describe('the widened margin where the frost dates cannot be trusted', () => {
  it('moves the whole run by the margin the guard widened the window by', async () => {
    const raw = await dayIn('2027-06-04', [boughtPlant()], { climate: FLAGSTAFF_MEASURED });
    const guarded = await dayIn('2027-06-04', [boughtPlant()], { climate: FLAGSTAFF_GUARDED });
    const crop = raw.crops.get('cherry-tomato')!;

    expect(formatIsoDate(hardeningOffOpens(raw, crop)!)).toBe('2027-05-01');
    expect(formatIsoDate(hardeningOffOpens(guarded, crop)!)).toBe('2027-06-04');
    expect(formatIsoDate(plantOutDate(guarded, crop)!)).toBe('2027-06-18');
    expect(differenceInDays(hardeningOffOpens(raw, crop)!, hardeningOffOpens(guarded, crop)!)).toBe(
      TERRAIN_GUARD_MARGIN_DAYS,
    );
  });

  it('starts a mountain gardener on the guarded date and not the measured one', async () => {
    // The failure this guards against, stated as two runs of the same garden on
    // the same day. On 1 May the measured cell says start now; the guarded cell
    // says the run does not open for another five weeks. A gardener handed the
    // measured date has soft plants standing ready in the middle of May and puts
    // them out into a frost.
    const measured = await dayIn('2027-05-01', [boughtPlant()], { climate: FLAGSTAFF_MEASURED });
    const guarded = await dayIn('2027-05-01', [boughtPlant()], { climate: FLAGSTAFF_GUARDED });

    expect(hardeningOf(generateCandidates(measured))?.template_id).toBe('harden_off.first_day');

    const result = generateCandidates(guarded);
    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain('2027-06-04');
    expect(heldReason(result, 'harden_off')).toContain('2027-06-18');
  });

  it('carries the shifted planting-out date onto the card the gardener reads', async () => {
    const guarded = await dayIn('2027-06-04', [boughtPlant()], { climate: FLAGSTAFF_GUARDED });

    expect(hardeningOf(generateCandidates(guarded))?.slot_values['planting_out_date']).toBe(
      dayAndShortMonth('2027-06-18'),
    );
  });
});

describe('a day the gardener missed', () => {
  it('offers the day they stopped on rather than the day the plan is on', async () => {
    // Three days done, the last of them four days ago. The plan says today is
    // day seven; the plant has had three days of conditioning and knows nothing
    // about the plan.
    const context = await dayIn('2027-04-27', [
      boughtPlant({ hardening_off_days_done: 3, last_hardened_off_on: '2027-04-23' }),
    ]);
    const candidate = hardeningOf(generateCandidates(context));

    expect(candidate?.template_id).toBe('harden_off.sheltered');
    expect(candidate?.slot_values['hardening_day']).toBe(4);
    expect(candidate?.slot_values['outdoor_hours']).toBe(4);
  });

  it('moves the planting-out date by exactly what the missed days cost', async () => {
    // Day four of fourteen falls on 27 April, so eleven days remain including
    // today and the earliest the plants can go in is 8 May. The climate date was
    // 5 May, and the three days lost are the three days it moved.
    const context = await dayIn('2027-04-27', [
      boughtPlant({ hardening_off_days_done: 3, last_hardened_off_on: '2027-04-23' }),
    ]);
    const candidate = hardeningOf(generateCandidates(context));

    expect(candidate?.slot_values['planting_out_date']).toBe(dayAndShortMonth('2027-05-08'));
  });

  it('leaves the date alone for a run that has lost nothing', async () => {
    const context = await dayIn('2027-04-24', [
      boughtPlant({ hardening_off_days_done: 3, last_hardened_off_on: '2027-04-23' }),
    ]);
    const candidate = hardeningOf(generateCandidates(context));

    expect(candidate?.slot_values['hardening_day']).toBe(4);
    expect(candidate?.slot_values['planting_out_date']).toBe(dayAndShortMonth('2027-05-05'));
  });

  it('does not ask twice on a day already answered for', async () => {
    const context = await dayIn('2027-04-24', [
      boughtPlant({ hardening_off_days_done: 4, last_hardened_off_on: '2027-04-24' }),
    ]);
    const result = generateCandidates(context);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain('confirmed on 2027-04-24');
  });

  it('counts the group by the plant that has had the least of it', async () => {
    // Two trays of the same crop, one of them four days behind. One card, and it
    // is the card for the tray that is behind, because they go in the ground
    // together and the group is only as hardened as its least hardened plant.
    const context = await dayIn('2027-04-27', [
      boughtPlant({ id: 'ahead', hardening_off_days_done: 6, last_hardened_off_on: '2027-04-26' }),
      boughtPlant({ id: 'behind', hardening_off_days_done: 2, last_hardened_off_on: '2027-04-23' }),
    ]);
    const result = generateCandidates(context);
    const candidates = result.candidates.filter((row) => row.family === 'harden_off');

    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.planting_id).toBe('behind');
    expect(candidates[0]?.slot_values['hardening_day']).toBe(3);
  });
});

describe('the weather each kind of day is exposed to', () => {
  /** Day thirteen of fourteen, which is the first of the two nights out. */
  const THE_FIRST_NIGHT_OUT = '2027-05-03';

  it('keeps a soft plant in when the day never warms up', async () => {
    const context = await dayIn('2027-04-21', [boughtPlant()], {
      forecast: forecastFrom(weekFrom('2027-04-21'), [{ temperature_max_c: 5 }]),
    });
    const result = generateCandidates(context);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain('does not go outside below');
  });

  it('holds a night out when frost is forecast for that night', async () => {
    // Day 13, the first of the two nights out, and the one night in the run when
    // a frost undoes all of it.
    const context = await dayIn(
      THE_FIRST_NIGHT_OUT,
      [boughtPlant({ hardening_off_days_done: 12, last_hardened_off_on: '2027-05-02' })],
      {
        forecast: forecastFrom(weekFrom(THE_FIRST_NIGHT_OUT), [
          { frost_band: 'high', frost_probability: 0.8, temperature_min_c: -1 },
        ]),
      },
    );
    const result = generateCandidates(context);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain('night out');
  });

  it('holds the same night out where the row is there and no model answered for it', async () => {
    // The row is present and says nothing about the frost, which is the gate
    // this branch exists for. The plants are outside until morning, so the step
    // is held rather than offered on a reading nobody made.
    const week = forecastFrom(weekFrom(THE_FIRST_NIGHT_OUT));
    const context = await dayIn(
      THE_FIRST_NIGHT_OUT,
      [boughtPlant({ hardening_off_days_done: 12, last_hardened_off_on: '2027-05-02' })],
      {
        forecast: {
          ...week,
          days: forecastDays(
            rowsOf(week).map((row) =>
              row.date === THE_FIRST_NIGHT_OUT ? dayNobodyAnsweredFor(row.date) : row,
            ),
          ),
        },
      },
    );
    const result = generateCandidates(context);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain(
      'no national model gave a minimum temperature for tonight',
    );
  });

  it('still puts them out for the day when the frost is only at night', async () => {
    // The case the old whole-horizon check got wrong. A frost tonight says
    // nothing about an hour outside this afternoon, and the plants come back in
    // before dusk anyway.
    const context = await dayIn('2027-04-21', [boughtPlant()], {
      forecast: forecastFrom(weekFrom('2027-04-21'), [
        {
          frost_band: 'high',
          frost_probability: 0.8,
          temperature_min_c: -1,
          temperature_max_c: 14,
        },
      ]),
    });

    expect(hardeningOf(generateCandidates(context))?.template_id).toBe('harden_off.first_day');
  });
});

/**
 * The day no row was forecast for, and which of the two it is.
 *
 * A forecast that reaches this day and holds no row for it is silence, and a
 * forecast that stops before this day is the ordinary distance of a plan. The
 * rows cannot tell the two apart, which is why `GenerationContext.forecastReach`
 * carries the answer: an empty day list is silence on the scheduled pass, which
 * plans one day against a forecast issued for that day, and distance on the far
 * side of a recording, and a day list with rows in it is silence wherever the
 * missing one is, whether the source answered short of a day in the middle of
 * the series or short of this morning and left the forecast opening on tomorrow.
 *
 * Both gates in the rule read a figure off today's row, so on silence the run
 * stops for a day rather than going ahead on a reading nobody made. The night
 * out is the case that costs the plants: they are outside until morning with no
 * frost figure consulted, and it is the one step of the run that undoes the rest
 * of it. On distance the step goes out on the strength of the run's own
 * schedule, which is what it was built from, because hardening off is the one
 * weather family that reaches past the forecast horizon.
 */
describe('a day the forecast holds no row for', () => {
  /** Day thirteen of fourteen, which is the first of the two nights out. */
  const THE_NIGHT_OUT = '2027-05-03';

  /** Day four of fourteen, which is a sheltered afternoon rather than a night. */
  const THE_DAY_OUT = '2027-04-24';

  /** The plant standing at the first of its two nights out. */
  function readyForTheNightOut(): Planting {
    return boughtPlant({ hardening_off_days_done: 12, last_hardened_off_on: '2027-05-02' });
  }

  /** The same plant a fortnight earlier, with three days of the run behind it. */
  function readyForTheDayOut(): Planting {
    return boughtPlant({ hardening_off_days_done: 3, last_hardened_off_on: '2027-04-23' });
  }

  /** A pass on a day whose own row the forecast opens the morning after. */
  async function passWithoutTodaysRow(
    date: string,
    plantings: readonly Planting[],
  ): Promise<GenerationResult> {
    const context = await contextAt(date, plantings, {
      forecast: forecastFrom(weekFrom(formatIsoDate(addDays(parseIsoDate(date), 1)))),
    });
    return generateCandidates(context);
  }

  it('holds the night out, because nothing says whether the night is frosty', async () => {
    const result = await passWithoutTodaysRow(THE_NIGHT_OUT, [readyForTheNightOut()]);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain(`holds no row for ${THE_NIGHT_OUT}`);
    expect(heldReason(result, 'harden_off')).toContain('whether a night out is safe');
  });

  it('gives the gardener the same sentence a night nobody answered for gets', async () => {
    // The words rather than the outcome. A row that is there and says nothing
    // about the frost already files this sentence, and an absent row is the same
    // fact about the pass, so it may not be told a different thing.
    const result = await passWithoutTodaysRow(THE_NIGHT_OUT, [readyForTheNightOut()]);

    expect(result.held.find((row) => row.family === 'harden_off')?.said).toBe(
      'nothing said whether tonight would be frosty',
    );
  });

  it('holds a day out on the same silence, because that gate reads the row too', async () => {
    const result = await passWithoutTodaysRow(THE_DAY_OUT, [readyForTheDayOut()]);

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain(`holds no row for ${THE_DAY_OUT}`);
    expect(heldReason(result, 'harden_off')).toContain('a soft plant goes outside above');
  });

  it('offers both of them the moment the day has a row of its own', async () => {
    // The control arm, and what says the two above are the absence rather than
    // anything else about either day. The same gardens on the same dates, with
    // the day's own row back in the forecast.
    const night = generateCandidates(
      await contextAt(THE_NIGHT_OUT, [readyForTheNightOut()], {
        forecast: forecastFrom(weekFrom(THE_NIGHT_OUT)),
      }),
    );
    const day = generateCandidates(
      await contextAt(THE_DAY_OUT, [readyForTheDayOut()], {
        forecast: forecastFrom(weekFrom(THE_DAY_OUT)),
      }),
    );

    expect(hardeningOf(night)?.template_id).toBe('harden_off.overnight');
    expect(hardeningOf(day)?.template_id).toBe('harden_off.sheltered');
  });

  it('holds the night out where the forecast came back with no rows at all', async () => {
    // The scheduled pass plans one day and it plans it against a forecast issued
    // for that day, so a forecast holding nothing is total silence about tonight
    // rather than a plan that has walked out past the weather.
    const result = generateCandidates(
      await contextAt(THE_NIGHT_OUT, [readyForTheNightOut()], { forecast: forecastFrom([]) }),
    );

    expect(hardeningOf(result)).toBeUndefined();
    expect(heldReason(result, 'harden_off')).toContain(`holds no row for ${THE_NIGHT_OUT}`);
  });

  it('offers it on that same empty forecast where the plan has outrun the weather', async () => {
    // The same absent row and the opposite answer, which is the whole of what
    // the reach is carried for: one of these is a pass with nothing to read and
    // the other is the ordinary distance of a plan, and the rows cannot say
    // which.
    const context = await contextAt(THE_NIGHT_OUT, [readyForTheNightOut()], {
      forecast: forecastFrom([]),
      forecastReach: 'stops_short_of_today',
    });

    expect(hardeningOf(generateCandidates(context))?.template_id).toBe('harden_off.overnight');
  });

  it('still offers the night out past the end of the recording', async () => {
    // The straddle, and what the two readings of an absent row are for. A plan
    // reaches the autumn frost and a forecast reaches about a week, so on a
    // replayed season most days of the plan carry no weather at all, and holding
    // every one of them takes the run out of the forward plan rather than
    // keeping a plant off a frosty lawn.
    const season = await replayedFrom(THE_NIGHT_OUT, weekFrom(THE_NIGHT_OUT));

    expect(releasedOn(season, PAST_THE_RECORDING)).toContain('harden_off.overnight');
  });

  it('holds the night out on a replayed day whose own row was dropped', async () => {
    // The day being planned is the day the recording opens the morning after,
    // which is what `SeasonInput.from` exists for: the weather reaches past this
    // day and said nothing about it. The test below is the control, the same
    // garden on the same date with that row back.
    const season = await replayedFrom(THE_NIGHT_OUT, weekFrom(THE_MORNING_AFTER));

    expect(releasedOn(season, THE_NIGHT_OUT)).not.toContain('harden_off.overnight');
  });

  it('offers it inside the recording, on a day whose own row is there', async () => {
    const season = await replayedFrom(THE_NIGHT_OUT, weekFrom(THE_NIGHT_OUT));

    expect(releasedOn(season, THE_NIGHT_OUT)).toContain('harden_off.overnight');
  });

  it('holds a day the recording skipped inside its own span', async () => {
    // A gap in the middle of a recording is the same silence as a gap at the
    // front of one, and both arms are here because the day list is empty either
    // way: it is the recording reaching past this day that makes it silence.
    const skipped = await replayedFrom(THE_NIGHT_OUT, weekWithoutTheSkippedDay());
    const whole = await replayedFrom(THE_NIGHT_OUT, weekFrom(THE_NIGHT_OUT));

    expect(releasedOn(skipped, THE_SKIPPED_DAY)).not.toContain('harden_off.overnight');
    expect(releasedOn(whole, THE_SKIPPED_DAY)).toContain('harden_off.overnight');
  });

  /** Three days past the last row of a week-long recording, which is a plain day of the plan. */
  const PAST_THE_RECORDING = '2027-05-12';

  /** A day in the middle of that recording, with rows on both sides of it. */
  const THE_SKIPPED_DAY = '2027-05-06';

  /** The morning after the night out, which is where a recording missing its front opens. */
  const THE_MORNING_AFTER = '2027-05-04';

  /** The same week with one day's row dropped, the way an incomplete reading drops one. */
  function weekWithoutTheSkippedDay(): readonly string[] {
    return weekFrom(THE_NIGHT_OUT).filter((date) => date !== THE_SKIPPED_DAY);
  }

  /** What one day of a replayed season released, as template identifiers. */
  function releasedOn(season: ReplayedSeason, date: string): readonly string[] {
    const day = season.days.find((entry) => entry.date === date);
    if (day === undefined) throw new Error(`The replay never planned ${date}.`);
    return day.released.map((row) => row.template_id);
  }

  /** One garden walked a day at a time, which is what the device does. */
  async function replayedFrom(from: string, dates: readonly string[]): Promise<ReplayedSeason> {
    return replaySeason({
      spaces: [outdoorSpaceNamed('space-1', [readyForTheNightOut()])],
      crops: await realCrops(),
      climate: MINNEAPOLIS,
      forecast: forecastFrom(dates),
      from,
    });
  }
});

describe('what a day of the run is allowed to displace', () => {
  it('never notifies, because a fortnight of small daily jobs would spend the whole budget', () => {
    expect(BASE_URGENCY_BY_FAMILY.harden_off).toBeLessThan(
      NOTIFICATION_POLICY.minimumDigestUrgency,
    );
  });

  it('goes out beside a frost tonight when the day has room for only one card', async () => {
    // A garden with two jobs in it and room for one. Covering the plants in the
    // ground takes the room, because urgency still decides the order; the day of
    // the run goes out anyway, because the chain counts confirmed days, so a day
    // the cap took is a day added to the fortnight and a day the plants go out
    // later. The captain settled on 20 August 2026 that the cap may not make
    // that choice, and this is the day it used to make it on.
    const context = await dayIn(
      '2027-04-21',
      [boughtPlant(), boughtPlant({ id: 'in-the-ground', current_stage_key: 'vegetative' })],
      {
        forecast: forecastFrom(weekFrom('2027-04-21'), [
          {
            frost_band: 'high',
            frost_probability: 0.8,
            temperature_min_c: -2,
            temperature_max_c: 14,
          },
        ]),
        releasedToday: TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay - 1,
      },
    );
    const { validated, judged } = validateCandidates(
      context,
      generateCandidates(context).candidates,
    );

    // The frost is still first, because urgency still decides the order.
    expect(validated.map((row) => row.family)).toEqual(['frost.protect', 'harden_off']);
    expect(judged.find((row) => row.candidate.family === 'harden_off')?.reason).toBeNull();
  });

  it('says nothing about covering a tray that is still indoors', async () => {
    // The frost interrupt is the one family allowed to break through the
    // notification budget, so it must never spend itself on a plant a frost
    // cannot reach. The nights this tray does spend outside are the last two
    // days of the run, and the run holds those itself when frost is forecast.
    const context = await dayIn('2027-04-21', [boughtPlant()], {
      forecast: forecastFrom(weekFrom('2027-04-21'), [
        {
          frost_band: 'high',
          frost_probability: 0.8,
          temperature_min_c: -2,
          temperature_max_c: 14,
        },
      ]),
    });
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(false);
    expect(result.candidates.some((row) => row.family === 'water.outdoor')).toBe(false);
  });
});

describe('planting out, which waits for the run as well as for the frosts', () => {
  it('refuses to plant out a plant that has not finished hardening off', async () => {
    const context = await dayIn('2027-05-05', [
      boughtPlant({ hardening_off_days_done: 9, last_hardened_off_on: '2027-05-04' }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'transplant')).toBe(false);
    expect(heldReason(result, 'transplant')).toContain('5 of the 14 days');
  });

  it('holds a fully hardened plant back until the frosts have finished', async () => {
    const context = await dayIn('2027-05-01', [
      boughtPlant({ hardening_off_days_done: 14, last_hardened_off_on: '2027-04-30' }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'transplant')).toBe(false);
    expect(heldReason(result, 'transplant')).toContain('2027-05-05');
  });

  it('offers it once both are true', async () => {
    const context = await dayIn('2027-05-05', [
      boughtPlant({ hardening_off_days_done: 14, last_hardened_off_on: '2027-05-04' }),
    ]);
    const candidate = generateCandidates(context).candidates.find(
      (row) => row.family === 'transplant',
    );

    expect(candidate?.template_id).toBe('transplant.plant_out');
    expect(candidate?.slot_values['spacing']).toBe(61);
    expect(candidate?.justification.crop_fields).toContain('sowing.hardening_off_days');
  });
});

describe('a planting that begins at a bought plant rather than at a seed', () => {
  it('is never told to sow anything', async () => {
    const context = await dayIn('2027-04-15', [
      boughtPlant({ status: 'planned', started_on: undefined }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family.startsWith('sow.'))).toBe(false);
    expect(result.held.some((row) => row.family.startsWith('sow.'))).toBe(false);
  });

  it('is told to find the plants, dated against the day hardening off starts', async () => {
    // The lead time is the acquisition family's own, unchanged: the item has to
    // be in hand a fortnight before the job opens, and the task opens a
    // fortnight before that. The job here is the hardening-off run on 21 April,
    // so the task opens on 24 March and the plants have to be here by 7 April.
    const context = await dayIn('2027-04-07', [
      boughtPlant({ status: 'planned', started_on: undefined }),
    ]);
    const candidate = generateCandidates(context).candidates.find(
      (row) => row.template_id === 'acquire.plant',
    );

    expect(candidate?.slot_values['plant_count']).toBe(3);
    expect(candidate?.slot_values['needed_by']).toBe(dayAndShortMonth('2027-04-07'));
    expect(candidate?.slot_values['hardening_days']).toBe(14);
  });

  it('stops asking once the gardener says the plants are here', async () => {
    const context = await dayIn('2027-04-07', [
      boughtPlant({
        status: 'planned',
        started_on: undefined,
        supply_marks: [{ supply: 'plant', mark: 'have_it' }],
      }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.template_id === 'acquire.plant')).toBe(false);
  });

  it('needs no seed, because somebody else already sowed it', async () => {
    const context = await dayIn('2027-04-07', [
      boughtPlant({ status: 'planned', started_on: undefined }),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.template_id === 'acquire.seed')).toBe(false);
  });
});

describe('the same run for a plant the gardener raised from seed', () => {
  it('hardens off exactly as a bought plant does, because the plant is the same', async () => {
    // The whole point of putting the beginning on the planting rather than in a
    // second crop record. Two plantings, one sown under cover in March and one
    // bought in April, standing at the same stage on the same day, get the same
    // card.
    const context = await dayIn('2027-04-21', [
      boughtPlant({ id: 'sown', source: 'seed', started_on: '2027-03-10' }),
    ]);
    const candidate = hardeningOf(generateCandidates(context));

    expect(candidate?.template_id).toBe('harden_off.first_day');
    expect(candidate?.planting_id).toBe('sown');
  });
});

describe('a seed sown under cover, from the day it goes into the tray', () => {
  /**
   * A cherry tomato the gardener has just sown indoors.
   *
   * The state answering a `sow.indoor` job Done leaves a planting in, as of
   * 19 August 2026: growing, and standing on the first stage of its own spine
   * because that is the stage the record's own entry condition names. It is a
   * tray on a windowsill, and it stays one until it is planted out.
   *
   * @param overrides - Whatever a test needs to say about it.
   * @returns The planting.
   */
  function justSown(overrides: Partial<Planting> = {}): Planting {
    return planting({
      id: 'sown-indoors',
      crop_slug: 'cherry-tomato',
      quantity: 3,
      source: 'seed',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-03-10',
      started_on: '2027-03-10',
      ...overrides,
    });
  }

  it('is not asked to be covered against a frost it is indoors for', async () => {
    // The same claim the bought plant above makes, one stage earlier. Nothing
    // could reach this state until answering a sowing job started moving a
    // planting to `active`, and reaching it wrongly would spend the one family
    // allowed to break through the notification budget on a tray in a kitchen.
    const context = await dayIn('2027-04-21', [justSown()], {
      forecast: forecastFrom(weekFrom('2027-04-21'), [
        {
          frost_band: 'high',
          frost_probability: 0.8,
          temperature_min_c: -2,
          temperature_max_c: 14,
        },
      ]),
    });
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(false);
    expect(result.candidates.some((row) => row.family === 'water.outdoor')).toBe(false);
  });

  it('is asked to be covered once it is out in the garden', async () => {
    // The other side of the same predicate, so a widening cannot quietly become
    // a crop that is never warned about a frost at all. `vegetative` is the
    // stage this record enters by being planted out.
    const context = await dayIn(
      '2027-05-20',
      [justSown({ current_stage_key: 'vegetative', stage_entered_on: '2027-05-05' })],
      {
        forecast: forecastFrom(weekFrom('2027-05-20'), [
          {
            frost_band: 'high',
            frost_probability: 0.8,
            temperature_min_c: -2,
            temperature_max_c: 14,
          },
        ]),
      },
    );
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(true);
  });

  it('is asked to be covered where the crop is only ever sown where it grows', async () => {
    // A crop with no planting-out stage on its spine has no under-cover state to
    // be in, and a seed sown in the bed is in the bed from the day it goes in.
    // Sweetcorn rather than radish, because radish is hardy and would be silent
    // for a different reason.
    const context = await dayIn(
      '2027-05-20',
      [justSown({ crop_slug: 'sweetcorn', current_stage_key: 'sown' })],
      {
        forecast: forecastFrom(weekFrom('2027-05-20'), [
          {
            frost_band: 'high',
            frost_probability: 0.8,
            temperature_min_c: -2,
            temperature_max_c: 14,
          },
        ]),
      },
    );
    const result = generateCandidates(context);

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(true);
  });
});

describe('a seed of a crop that can be sown either way', () => {
  /**
   * A basil the gardener has just sown, wherever they sowed it.
   *
   * Basil is one of the four crops whose record settles nothing:
   * `sowing.propagation_methods` names both routes, so a seed of it can be in a
   * tray on a windowsill or in the bed, and until the planting carried an answer
   * the engine read every one of them as standing in the bed. It is
   * `very_tender`, so a frost the plant can actually reach always raises a card
   * and the two readings cannot be silent for the same reason.
   *
   * @param overrides - Whatever a test needs to say about it.
   * @returns The planting.
   */
  function justSown(overrides: Partial<Planting> = {}): Planting {
    return planting({
      id: 'basil-sown',
      crop_slug: 'basil',
      quantity: 6,
      source: 'seed',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-04-14',
      started_on: '2027-04-14',
      ...overrides,
    });
  }

  /** The day this garden is planned on, with a hard frost in the forecast. */
  async function frostyDay(plant: Planting): Promise<GenerationContext> {
    return dayIn('2027-04-21', [plant], {
      forecast: forecastFrom(weekFrom('2027-04-21'), [
        {
          frost_band: 'high',
          frost_probability: 0.8,
          temperature_min_c: -2,
          temperature_max_c: 14,
        },
      ]),
    });
  }

  it('is not asked to cover a tray the gardener says they sowed under cover', async () => {
    // The whole of this change. The seed is on a windowsill, the record cannot
    // say so, and the planting can.
    const result = generateCandidates(await frostyDay(justSown({ raised_under_cover: true })));

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(false);
    expect(result.candidates.some((row) => row.family === 'water.outdoor')).toBe(false);
  });

  it('is asked to cover the same seed where the gardener sowed it in the bed', async () => {
    // The other side of the same answer, so a widening cannot quietly become a
    // crop that is never warned about a frost at all.
    const result = generateCandidates(await frostyDay(justSown({ raised_under_cover: false })));

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(true);
  });

  it('reads the crop record for a planting nobody has answered for', async () => {
    // Every planting written before the field existed. The record names both
    // routes, so it settles nothing and the seed is read as standing in the bed,
    // which is exactly what it did before the field existed. An old row does not
    // change its mind.
    const plant = justSown();
    expect(plant.raised_under_cover).toBeUndefined();

    const result = generateCandidates(await frostyDay(plant));

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(true);
  });

  it('keeps reading the record for a crop that has only ever the one route', async () => {
    // Cherry tomato, whose record excludes direct sowing, with nothing said on
    // the planting. The fallback is what answers, and it answers as it always
    // has.
    const plant = justSown({ crop_slug: 'cherry-tomato', id: 'tomato-sown' });
    const result = generateCandidates(await frostyDay(plant));

    expect(result.candidates.some((row) => row.family === 'frost.protect')).toBe(false);
  });

  it('stays under cover at every stage between the tray and the bed', async () => {
    // Not only the stage the seed goes in at. A tray that has germinated is the
    // same tray, and it is on the same windowsill until it is planted out.
    const germinated: Partial<Planting> = {
      current_stage_key: 'germinated',
      stage_entered_on: '2027-04-19',
    };
    const undercover = generateCandidates(
      await frostyDay(justSown({ ...germinated, raised_under_cover: true })),
    );
    const inTheBed = generateCandidates(await frostyDay(justSown(germinated)));

    expect(undercover.candidates.some((row) => row.family === 'frost.protect')).toBe(false);
    expect(inTheBed.candidates.some((row) => row.family === 'frost.protect')).toBe(true);
  });
});

describe('the schedule under glass', () => {
  it('says nothing at all in a greenhouse space', async () => {
    const context = await dayIn('2027-04-21', [boughtPlant()]);
    const greenhouse = await contextAt('2027-04-21', [boughtPlant()], {
      forecast: forecastFrom(weekFrom('2027-04-21')),
      space: { ...context.space, exposure: 'greenhouse' },
    });
    const result = generateCandidates(greenhouse);

    expect(hardeningOf(result)).toBeUndefined();
    expect(result.held.some((row) => row.family === 'harden_off')).toBe(false);
  });
});

describe('the Minneapolis climate these dates rest on', () => {
  it('still puts the average last frost on 21 April and the late one on 3 May', () => {
    // The anchor every date above is counted from. If the derivation moves, this
    // fails first and says so, rather than every assertion above failing at once.
    expect(MINNEAPOLIS.last_spring_frost.p50_day_of_year).toBe(111);
    expect(MINNEAPOLIS.last_spring_frost.p90_day_of_year).toBe(123);
  });
});
