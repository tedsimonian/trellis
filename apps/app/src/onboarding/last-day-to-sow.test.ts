import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  formatIsoDate,
  lastUsableDate,
  minutesAWeekOf,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { plannedSeason } from './season-for';
import { shortlistFor, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * The one last day a radish can be sown here, read from both ends of the seam.
 *
 * The crop shortlist and the plan disagreed about exactly one day of the year,
 * and MVP walkthrough 11 measured it: on 30 August 2027 a Minneapolis bed was
 * told "Nothing left to sow this year", and a garden created that same day was
 * handed the radish sowing and picked it fifteen days before the frost.
 *
 * Both sides asked `sowingOutlookFor`, which is the one judgement this seam
 * exists to keep, so the disagreement was not a second reading of the record. It
 * was the comparison underneath: a sowing window's `closes` is the midnight that
 * *starts* its own last day, and an instant compared against it directly calls
 * the whole of that day gone. It read correctly only for a caller holding a
 * midnight of its own. The season replay steps at UTC midnight and agreed with
 * itself; the shortlist reads the phone's own clock, and the scheduled pass runs
 * at five in the gardener's morning. `lastDayHasPassed` in `@trellis/domain` is
 * now the one definition of when a day named as a deadline is over.
 *
 * **The boundary day itself, and never a day near it.** Every shortlist test
 * before this one asked at `T00:00:00.000Z`, which is the one instant of the
 * closing day the old comparison got right, so the whole suite agreed with a
 * shortlist that was a day ahead of the plan for the rest of that day.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, keyed by slug, which is what the app carries. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/**
 * The last day a Minneapolis radish still reaches picking before the frost.
 *
 * Not a figure chosen here. Radish is hardy, so the cell's median first autumn
 * frost of 14 October is the anchor, and the record's own forty-five days from
 * sowing to picking counted back from it lands on this day.
 * `packages/task-engine/src/late-sowing.test.ts` pins the same arithmetic.
 */
const LAST_DAY = '2027-08-30';

/** The first day after it, which is the other side of the boundary. */
const DAY_AFTER = '2027-08-31';

/**
 * A day inside the late window and well clear of either end of it.
 *
 * The plan's own reading of the boundary is only visible from a garden that has
 * the whole run ahead of it: a sowing card is clamped to its family's ceiling,
 * so only the last card of the season is the one the band itself ends.
 */
const MIDSUMMER = '2027-06-15';

/** Milliseconds in one day, for walking a week of forecast forward. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `silenced-sowing.test.ts` measures against, so a claim about
 * what is offered is a claim about a garden this app can really be walked into.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 1,
  lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
  widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
  depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
  // Seven hours, which is the band that plans a radish exactly as the assumed
  // six did: the catalogue only decides at four, six and eight, and a radish
  // asks for six.
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
};

/** A forecast day with nothing in it that would hold a sowing. */
function day(date: string): ForecastDay {
  return {
    date,
    temperature_min_c: 14,
    temperature_max_c: 24,
    precipitation_mm: 0,
    precipitation_probability: null,
    soil_temperature_c: 20,
    sunshine_fraction: 0.5,
    // Null because no rule reads either yet: the two came back so a threshold
    // can be derived from recordings, and deriving one is a design decision.
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'multi_model',
    frost_member_count: 4,
  };
}

/** A week of forecast from a date, which is all a forecast ever covers. */
function weekFrom(first: string): Forecast {
  const start = new Date(`${first}T00:00:00.000Z`);
  return {
    cell_key: MINNEAPOLIS.cell_key,
    latitude: MINNEAPOLIS.latitude,
    longitude: MINNEAPOLIS.longitude,
    timezone: loadSeason().spaces[0].location.timezone,
    issued_at: `${first}T00:00:00.000Z`,
    provenance: 'Test fixture.',
    days: Array.from({ length: 7 }, (_unused, index) =>
      day(formatIsoDate(new Date(start.getTime() + index * MILLISECONDS_PER_DAY))),
    ),
  };
}

/**
 * A bed that rules nothing out except the date, asked at one instant.
 *
 * Deep and sunny on purpose, so a crop missing from the list below is missing
 * because of the day it was asked on rather than because the bed is wrong for
 * it. The instant is the whole point: this takes one rather than a date.
 */
function bedAt(instant: string): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm: 90 }],
    sunHours: 10,
    climate: MINNEAPOLIS,
    today: new Date(instant),
  };
}

/** Every crop that bed says a gardener could take at an instant, however it draws it. */
function offeredAt(instant: string): readonly string[] {
  const shortlist = shortlistFor({
    catalogue: Object.values(CATALOGUE),
    facts: bedAt(instant),
    // What setting up passes, so nothing is left off for being a flower rather
    // than for being unsowable, which is the only distinction this claim is
    // about.
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
  return [...shortlist.offered, ...shortlist.fits].map((row) => row.crop.slug);
}

/**
 * Every sowing the plan really offers a garden of one crop, created on a day.
 *
 * The whole season rather than the first morning of it, because a sowing card is
 * clamped to its family's ceiling and reissued when it expires, so the run the
 * band itself ends is the last of them. Each is written as the two days a
 * gardener reads off it: the day it opens, and the last day the work can still
 * be done, which is `lastUsableDate` and nothing derived here.
 *
 * @param slug - The crop the garden plants.
 * @param created - The day the garden was described, as `YYYY-MM-DD`.
 * @returns One `opens to lastDay` string per sowing, in the order released.
 */
function sowingsThePlanOffers(slug: string, created: string): readonly string[] {
  const answers = { ...ANSWERED, picks: [slug] };
  if (!isComplete(answers)) throw new Error('The seeded answers are not complete.');
  const space = spaceFrom({
    id: 'space-last-day',
    answers,
    units: UNITS,
    plannedOn: created,
    catalogue: CATALOGUE,
  });
  const crops = new Map([[slug, CATALOGUE[slug]]]) as ReadonlyMap<string, CropRecord>;
  return plannedSeason({
    spaces: [space],
    crops,
    forecast: weekFrom(created),
    climate: MINNEAPOLIS,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    today: created,
  })
    .season.days.flatMap((entry) => entry.released)
    .filter((candidate) => candidate.family === 'sow.direct')
    .map(
      (candidate) =>
        `${formatIsoDate(candidate.window_start)} to ${lastUsableDate({ window_end: candidate.window_end })}`,
    );
}

describe('the last day a radish can be sown in a Minneapolis bed', () => {
  it('is 30 August on the plan and on the shortlist alike, and 31 August on neither', () => {
    // The plan's reading. A radish chosen in June is offered a sowing all
    // summer, and the last of those cards is the one the band itself ends: it
    // opens on 30 August and 30 August is the last day it can be done on.
    // Nothing is offered after it.
    const allSummer = sowingsThePlanOffers('radish', MIDSUMMER);
    expect(allSummer[allSummer.length - 1]).toBe(`${LAST_DAY} to ${LAST_DAY}`);

    // The shortlist's reading, asked at three instants of that same day rather
    // than only at the midnight that starts it. Midnight was the one instant the
    // old comparison got right, so it is kept here beside the two that were
    // wrong: the whole day has to answer the same way.
    expect(offeredAt(`${LAST_DAY}T00:00:00.000Z`)).toContain('radish');
    expect(offeredAt(`${LAST_DAY}T17:00:00.000Z`)).toContain('radish');
    expect(offeredAt(`${LAST_DAY}T23:59:59.999Z`)).toContain('radish');

    // And the day after, on both readings. The plan takes no sowing past
    // 30 August at all, and the shortlist stops offering the crop on the same
    // day rather than a day before it.
    expect(allSummer).not.toContain(`${DAY_AFTER} to ${DAY_AFTER}`);
    expect(offeredAt(`${DAY_AFTER}T00:00:00.000Z`)).not.toContain('radish');
    expect(offeredAt(`${DAY_AFTER}T17:00:00.000Z`)).not.toContain('radish');
  });

  it('is a day a garden created on it really is sown on', () => {
    // The walkthrough's own garden, which is what made the disagreement visible:
    // set up on 30 August, the radish is sown that day. One card, opening and
    // closing on the boundary, because the band leaves the plan no more of the
    // year than that.
    expect(sowingsThePlanOffers('radish', LAST_DAY)).toStrictEqual([`${LAST_DAY} to ${LAST_DAY}`]);
  });
});
