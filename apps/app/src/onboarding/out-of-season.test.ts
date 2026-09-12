import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  formatIsoDate,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { KICKER_MAX_CHARS } from '../day/kicker-cap.test-helper';
import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { noSowingLeftLine, runsPastSeasonLine, tooLateThisYearLine } from './copy';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { plannedSeason } from './season-for';
import { struggleFor, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * A garden set up outside the spring sowing window, end to end.
 *
 * The captain settled both halves on 13 August 2026, and this is the pair of
 * claims they make. The shortlist offers only what can still be sown today, and
 * planting from it produces a season with real work in it.
 *
 * Before either landed, a gardener who set a Minneapolis garden up on this date
 * was offered four crops under a sentence reading "starting in April", and the
 * seven days that followed held zero jobs. Both halves are needed: narrowing the
 * shortlist alone would still have handed them a week of nothing, and lengthening
 * the plan alone would still have handed them crops whose year had gone.
 */

/** The day the garden is set up, which is the day the report was written on. */
const AUGUST = '2026-08-13';

/** The same day, as the instant every date rule takes. */
const AUGUST_INSTANT = new Date(`${AUGUST}T00:00:00.000Z`);

/** Late enough that nothing in the catalogue can still be started. */
const NOVEMBER_INSTANT = new Date('2026-11-20T00:00:00.000Z');

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, keyed by slug, which is what the app carries. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `use-onboarding.harness.ts` seeds the visual harness with,
 * because a claim about what a real gardener is offered should be made against
 * the garden the pictures are taken of.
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

/**
 * A week of forecast from a date, which is all a forecast ever covers.
 *
 * That is the point of the second half of this: the plan the app builds from it
 * has to reach past its last row, because the words on the sheet promise a
 * season.
 */
function weekFrom(first: string): Forecast {
  const start = new Date(`${first}T00:00:00.000Z`);
  const dates = Array.from({ length: 7 }, (_unused, index) =>
    formatIsoDate(new Date(start.getTime() + index * 24 * 60 * 60 * 1000)),
  );
  return {
    cell_key: MINNEAPOLIS.cell_key,
    latitude: MINNEAPOLIS.latitude,
    longitude: MINNEAPOLIS.longitude,
    timezone: loadSeason().spaces[0].location.timezone,
    issued_at: `${first}T00:00:00.000Z`,
    provenance: 'Test fixture.',
    days: dates.map(day),
  };
}

/** The shortlist a gardener is offered on a day. */
function shortlistOn(at: Date) {
  const shortlist = shortlistFrom(ANSWERED, UNITS, Object.values(CATALOGUE), at);
  if (shortlist === null) throw new Error('The seeded answers do not make a shortlist.');
  return shortlist;
}

/** The whole flow, from a shortlist to the days the engine released into. */
function seasonFromTicking(picks: readonly string[], at: string) {
  const answers = { ...ANSWERED, picks };
  if (!isComplete(answers)) throw new Error('The seeded answers are not complete.');
  const space = spaceFrom({
    id: 'space-out-of-season',
    answers,
    units: UNITS,
    plannedOn: at,
    catalogue: CATALOGUE,
  });
  const crops = new Map(
    space.plantings.map((entry) => [entry.crop_slug, CATALOGUE[entry.crop_slug]]),
  );
  return plannedSeason({
    spaces: [space],
    crops: crops as ReadonlyMap<string, CropRecord>,
    forecast: weekFrom(at),
    climate: MINNEAPOLIS,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    today: at,
  });
}

describe('the shortlist in August', () => {
  it('offers something rather than nothing', () => {
    expect(shortlistOn(AUGUST_INSTANT).offered.length).toBeGreaterThan(0);
  });

  it('offers only crops a sowing today would still bring to picking', () => {
    // The whole of the narrowing, as one claim. Radish takes at most 45 days and
    // the median first frost is 14 October, so it is in; lettuce takes up to 80
    // and is not.
    const offered = shortlistOn(AUGUST_INSTANT).offered.map((row) => row.crop.slug);

    expect(offered).toContain('radish');
    expect(offered).not.toContain('lettuce');
  });

  it('puts the crops whose year has gone under a reason that names both numbers', () => {
    const lettuce = shortlistOn(AUGUST_INSTANT).struggles.find(
      (row) => row.crop.slug === 'lettuce',
    );

    expect(lettuce?.struggle?.kind).toBe('too_late_this_year');
    expect(lettuce?.reason).toContain('Too late to start this year.');
    // 80 days from sowing, and 62 from 13 August to the frost on 14 October.
    expect(lettuce?.reason).toContain('80 days from sowing');
    expect(lettuce?.reason).toContain('you have 62');
  });

  it('says the year has run out rather than that nothing is curated, once it has', () => {
    const late = shortlistOn(NOVEMBER_INSTANT);

    expect(late.offered).toStrictEqual([]);
    expect(late.offeredNothingBecause).toBe('nothing_left_to_sow');
  });
});

describe('the season a gardener gets from it', () => {
  it('holds real work, where it used to hold none at all', () => {
    const picks = shortlistOn(AUGUST_INSTANT)
      .offered.slice(0, 3)
      .map((row) => row.crop.slug);
    const released = seasonFromTicking(picks, AUGUST).season.days.flatMap(
      (entry) => entry.released,
    );

    expect(released.length).toBeGreaterThan(0);
    expect(released.some((candidate) => candidate.family === 'sow.direct')).toBe(true);
  });

  it('reaches to the end of the season rather than to the end of the forecast', () => {
    const picks = shortlistOn(AUGUST_INSTANT)
      .offered.slice(0, 3)
      .map((row) => row.crop.slug);
    const { days } = seasonFromTicking(picks, AUGUST).season;

    expect(days[0]?.date).toBe(AUGUST);
    // The terrain guard says nothing about Minneapolis, so the plan runs to the
    // median first autumn frost the derived cell publishes.
    expect(days.length).toBeGreaterThan(7);
    expect(days[days.length - 1]?.date).toBe(
      formatIsoDate(new Date(Date.UTC(2026, 0, MINNEAPOLIS.first_autumn_frost.p50_day_of_year))),
    );
  });

  it('offers work on days the forecast never covered', () => {
    const picks = shortlistOn(AUGUST_INSTANT)
      .offered.slice(0, 3)
      .map((row) => row.crop.slug);
    const { days } = seasonFromTicking(picks, AUGUST).season;
    const pastTheForecast = days.slice(7);

    expect(pastTheForecast.some((entry) => entry.released.length > 0)).toBe(true);
  });
});

/**
 * A bed that rules nothing out except the date.
 *
 * Deep and sunny on purpose. Winter squash and the melons all want more depth
 * than the seeded bed has, so through `shortlistFrom` they are struggled out on
 * the container before the calendar is ever read, and the claim below would pass
 * whatever the date did.
 *
 * @param today - The day the gardener is asking on.
 * @returns The facts `struggleFor` reads.
 */
function generousBedOn(today: string): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm: 90 }],
    sunHours: 10,
    climate: MINNEAPOLIS,
    today: new Date(`${today}T00:00:00.000Z`),
  };
}

/** How this bed struggles one crop on one day. */
function struggleOn(slug: string, today: string) {
  const crop = CATALOGUE[slug];
  if (crop === undefined) throw new Error(`The catalogue has no ${slug}.`);
  return struggleFor(crop, generousBedOn(today), (cm) => `${String(cm)} cm`, 'a raised bed');
}

describe('a crop whose record states no late sowing', () => {
  it('leaves the shortlist the day its one window shuts', () => {
    // Cantaloupe, 20 June. Its curated band shut on 5 May and the record says
    // there is no second sowing, so it cannot be started. Before the catalogue
    // carried the claim the engine derived one running to 2 July, so this bed
    // was offered a cantaloupe today and the plan built from it held no sowing
    // whatsoever, which is the week of nothing this flow exists to prevent.
    expect(struggleOn('cantaloupe', '2027-06-20')?.kind).toBe('no_sowing_left');
  });

  it('says the window shut rather than that the season is too short', () => {
    // Both facts are about the calendar and only one of them is true here. The
    // season is long enough for a cantaloupe and 97 days of it are left, so
    // "It needs 85 days from sowing and you have 97 before the first frost"
    // would be a sum that argues against its own conclusion.
    const reason = struggleOn('cantaloupe', '2027-06-20')?.reason ?? '';

    expect(reason).toBe(
      'Past its sowing window. It shut 46 days ago and this crop has no second sowing.',
    );
  });

  it('is still offered while that one window is open', () => {
    // 1 May, four days before the band shuts. The check is about the date and
    // not about the crop, so it has to let the same crop through on a day it
    // can still be sown.
    expect(struggleOn('cantaloupe', '2027-05-01')).toBeNull();
  });

  it('leaves a crop that does have a late sowing alone', () => {
    // Radish on the same day, which the record says has a sowing left. The two
    // rows are next to each other on the same list, so the check has to tell
    // them apart off the record rather than off the date.
    expect(struggleOn('radish', '2027-06-20')).toBeNull();
  });
});

describe('the three refusals the calendar writes', () => {
  // Any figure at all. A label is the sentence up to its first full stop, and
  // every number these three write falls after it.
  const EXAMPLE_DAYS = 40;

  // The three labels, which is each sentence up to its first full stop. The
  // plant-list card draws every one of them alone as the kicker beside a crop
  // name on the escape-route teaser, where there is no sentence under it to
  // tell two labels apart.
  const labels = [
    runsPastSeasonLine(EXAMPLE_DAYS, EXAMPLE_DAYS),
    tooLateThisYearLine(EXAMPLE_DAYS, EXAMPLE_DAYS),
    noSowingLeftLine(EXAMPLE_DAYS),
  ].map((line) => line.slice(0, line.indexOf('.')));

  it('opens each one with different words', () => {
    // `scenario-plant-list.html`: "No two refusals may open with the same
    // words". A Minneapolis raised bed on 20 June 2027 draws cabbage,
    // cantaloupe and cauliflower next to each other, so a gardener meets at
    // least two of these on one screen. "Too late to sow this year" was refused
    // by name for standing one verb away from "Too late to start this year".
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).not.toContain('Too late to sow this year');
  });

  it('holds each one inside the kicker cap', () => {
    // The card measures them at 21, 27 and 22 characters, and states that a
    // fourth reason is bound by the same cap. The cap is the derived one rather
    // than `renderRule.kickerMaxChars`, which published 31 until token version
    // 4.0.1 and is more than a container holds:
    // `day/kicker-cap.test-helper.ts` says where 27 comes from, and the token
    // publishes that same 27 now. The longest of these three is at it exactly.
    for (const label of labels) {
      expect(label.length).toBeLessThanOrEqual(KICKER_MAX_CHARS);
    }
  });
});
