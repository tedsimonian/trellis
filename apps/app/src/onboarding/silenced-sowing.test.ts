import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  defaultUnitPreferences,
  formatIsoDate,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { plannedSeason } from './season-for';
import { shortlistFor, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * The crops the shortlist stops offering, because no sowing job can be built
 * for them.
 *
 * `validateCandidates` refuses a candidate citing a crop field the record marks
 * `field_confidence: low`, and `AGENTS.md` states that as an invariant: a field
 * marked low blocks every task built from it. Until 20 August 2026 this list
 * did not consult it. It offered a crop on the strength of a figure the
 * validator would then refuse, the gardener picked it, was never offered a
 * sowing job for it, and had no Done to press. The fourth MVP walkthrough
 * measured it on three live gardens: three crops chosen, one plant growing.
 *
 * Seven of thirty-five curated records ask for that silence. Three mark
 * `sow_outdoor_weeks_relative_to_last_frost` low, which every direct sowing
 * rests on; four mark `days_to_maturity` low, which only a sowing counted back
 * from the frost rests on, so those four are real in spring and silent in
 * August. For a gardener setting a garden up in August the late window is the
 * only window there is.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, keyed by slug, which is what the app carries. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/** The day a gardener setting up in August is asking on. */
const AUGUST = '2026-08-13';

/** Inside the band spring onion's and sweet pea's own offsets open. */
const MARCH = '2027-03-25';

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `use-onboarding.harness.ts` seeds the visual harness with and
 * `out-of-season.test.ts` measures against, so a claim about how many crops are
 * offered is a claim about the garden the pictures are taken of.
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
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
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
      day(formatIsoDate(new Date(start.getTime() + index * 24 * 60 * 60 * 1000))),
    ),
  };
}

/**
 * A bed that rules nothing out except the date.
 *
 * Deep and sunny on purpose, so that a crop missing from a list below is missing
 * because of what its record says rather than because the bed is too shallow for
 * it.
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

/** Every crop that bed puts in front of the gardener on a day, however it draws it. */
function shownIn(today: string): readonly string[] {
  const shortlist = shortlistFor({
    catalogue: Object.values(CATALOGUE),
    facts: generousBedOn(today),
    // Both, so nothing is left off for being a flower rather than for being
    // unsowable, which is the only distinction these claims are about.
    purpose: 'both',
    timeBudget: 'hour_plus',
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
  return [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles].map(
    (row) => row.crop.slug,
  );
}

/** The shortlist the seeded bed's own answers produce on a day. */
function seededBedOn(today: string) {
  const shortlist = shortlistFrom(
    ANSWERED,
    UNITS,
    Object.values(CATALOGUE),
    new Date(`${today}T00:00:00.000Z`),
  );
  if (shortlist === null) throw new Error('The seeded answers do not make a shortlist.');
  return shortlist;
}

/** Every task family the engine releases for one crop planted alone on a day. */
function familiesReleasedFor(slug: string, at: string): readonly string[] {
  const answers = { ...ANSWERED, picks: [slug] };
  if (!isComplete(answers)) throw new Error('The seeded answers are not complete.');
  const space = spaceFrom({
    id: 'space-silenced',
    answers,
    units: UNITS,
    plannedOn: at,
    catalogue: CATALOGUE,
  });
  const crops = new Map([[slug, CATALOGUE[slug]]]) as ReadonlyMap<string, CropRecord>;
  const released = plannedSeason({
    spaces: [space],
    crops,
    forecast: weekFrom(at),
    climate: MINNEAPOLIS,
    timeBudget: 'thirty_minutes',
  }).season.days.flatMap((entry) => entry.released);
  return released.map((candidate) => candidate.family);
}

describe('a crop the product could never build a sowing for', () => {
  it('is on none of the three lists, on any day of the year', () => {
    // Bush bean and sweetcorn both mark `sow_outdoor_weeks_relative_to_last_frost`
    // low and neither states an indoor sowing, so every day of their year is
    // silent. Nothing is drawn about them at all: they are not offered, not on
    // the list of what fits, and not on the list of what struggles, because
    // every refusal that list can write would be about the place or the year and
    // this is about neither.
    for (const today of [MARCH, '2027-06-20', AUGUST]) {
      expect(shownIn(today)).not.toContain('bush-bean');
      expect(shownIn(today)).not.toContain('sweetcorn');
    }
  });

  it('is one the engine really does release nothing for', () => {
    // The other half of the same claim, made against the engine rather than
    // against the record. Planting a bush bean produces no task of any family at
    // all, in the month it would have been offered in.
    expect(familiesReleasedFor('bush-bean', '2027-03-01')).toStrictEqual([]);
  });
});

describe('a crop silenced only in its late window', () => {
  it('is offered while its curated band is open', () => {
    // Spring onion marks `days_to_maturity` low, and only a sowing counted back
    // from the frost rests on that figure. In March the band its own offset
    // opens is the window a sowing would fall in, so the crop is real.
    expect(shownIn(MARCH)).toContain('spring-onion');
    expect(familiesReleasedFor('spring-onion', MARCH)).toContain('sow.direct');
  });

  it('is gone by the time the late window is the only one left', () => {
    expect(shownIn(AUGUST)).not.toContain('spring-onion');
  });
});

describe('a crop whose record raises it under cover as well', () => {
  it('keeps its place when only its direct sowing is silenced', () => {
    // Sunflower marks the same field low as bush bean does, and unlike bush bean
    // its record also states `sow_indoor_transplant`. The product has a real job
    // to offer for it, so dropping it would take a whole crop off the list for
    // nothing.
    expect(shownIn(MARCH)).toContain('sunflower');
    expect(familiesReleasedFor('sunflower', '2027-03-01')).toContain('sow.indoor');
  });
});

describe('a crop whose sowing figures are all supported', () => {
  it('is untouched, in the band and in the late window alike', () => {
    for (const today of [MARCH, '2027-06-20', AUGUST]) {
      expect(shownIn(today)).toContain('radish');
    }
  });
});

describe('the seeded bed in August', () => {
  it('offers one crop fewer than it did, and it is the spring onion', () => {
    // The cost of the narrowing, stated. Before this the bed's own answers put
    // six crops on the list of what fits and offered four of them, one of which
    // was the spring onion the walkthrough found released no sowing across the
    // whole 57-day season.
    const fits = seededBedOn(AUGUST).fits.map((row) => row.crop.slug);

    expect(fits).toStrictEqual(['calendula', 'kohlrabi', 'mustard', 'radish', 'spinach']);
  });

  it('offers only crops a sowing job really is built for', () => {
    // The claim the whole change exists to make, and the one no unit test of the
    // record can make on its own: every crop still on the list produces a real
    // sowing when it is planted.
    for (const row of seededBedOn(AUGUST).offered) {
      expect(familiesReleasedFor(row.crop.slug, AUGUST)).toContain('sow.direct');
    }
  });

  it('still fills the list its time budget allows', () => {
    // Narrowing is not the same as emptying. The band offers four and there are
    // still four to offer.
    expect(seededBedOn(AUGUST).offered).toHaveLength(4);
  });
});
