import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  defaultUnitPreferences,
  formatIsoDate,
  type ClimateCell,
  type ContainerKind,
  type Exposure,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { sourceForPick } from '../garden/add-planting';
import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { plannedSeason } from './season-for';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * The crops the shortlist stops offering to a space that is not outdoors.
 *
 * The third fault of one family, one day after the second. `ruleSowDirect`
 * refuses a direct sowing in any space whose exposure is not `outdoor`, which is
 * `data/enums/propagation_method.yaml`'s own definition of the method repeated
 * back: `direct_sow` is "seed goes straight into its final position outdoors".
 * The shortlist modelled no exposure at all, so a greenhouse and a windowsill
 * were counted every direct sowing in the catalogue. Fourteen of the
 * thirty-five curated records state no other way of starting.
 *
 * The gardener picked the crop, was never offered a sowing job for it, and had
 * no Done to press. A greenhouse on 15 April offered eight crops and the engine
 * built a sowing for none of them.
 *
 * **No crop in the seeded garden hits any of it, because that bed is outdoors**,
 * so the visual harness cannot see this and neither can any test that was
 * already here. Every claim below is tied to what the engine really releases
 * rather than to what the list believes, because a test that only reads the list
 * is precisely the test that let the first two of these through.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, keyed by slug, which is what the app carries. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/**
 * Four days a season apart, which is the spread the claim has to hold over.
 *
 * The two in the middle are the days the fault was measured on: by 15 April
 * every window under cover in this climate except four has shut, and by 1 June
 * all of them have, so a greenhouse reading the outdoor band was reading the
 * only band still open and the only one it could never be offered.
 */
const DAYS = ['2027-02-10', '2027-04-15', '2027-06-01', '2026-08-13'];

/** What each kind of space grows in, out of the kinds onboarding offers it. */
const CONTAINER_BY_EXPOSURE: Readonly<Record<Exposure, ContainerKind>> = {
  outdoor: 'raised_bed',
  greenhouse: 'raised_bed',
  indoor: 'pot',
};

/**
 * Everything a gardener says before the crops, for a space of one exposure.
 *
 * The seeded garden's own place and the same answers `silenced-sowing.test.ts`
 * measures against, with the exposure and the two answers that follow from it
 * swapped: a greenhouse is asked what kind of structure it is and is never asked
 * what is overhead, because a greenhouse is by definition covered.
 */
function answersFor(exposure: Exposure): OnboardingAnswers {
  return {
    ...NO_ANSWERS,
    place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
    exposure,
    containerKind: CONTAINER_BY_EXPOSURE[exposure],
    count: 1,
    lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
    widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
    depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
    beside: 'one_side',
    above: exposure === 'outdoor' ? 'open_sky' : null,
    greenhouseStructure: exposure === 'greenhouse' ? 'freestanding_glass' : null,
    aspect: 'south',
    purpose: 'both',
    timeBudget: 'hour_plus',
  };
}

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
 * A space that rules nothing out except its exposure and the date.
 *
 * Deep and sunny on purpose, so that a crop missing from a list below is missing
 * for what its record says and what the space is exposed to, rather than because
 * the bed is too shallow for it.
 */
function generousSpaceIn(exposure: Exposure, today: string): SpaceFacts {
  return {
    exposure,
    containers: [{ kind: CONTAINER_BY_EXPOSURE[exposure], depthCm: 90 }],
    sunHours: 10,
    climate: MINNEAPOLIS,
    today: new Date(`${today}T00:00:00.000Z`),
  };
}

/** What that space's plant list holds on a day, in the three groups it draws. */
function listIn(exposure: Exposure, today: string): Shortlist {
  return shortlistFor({
    catalogue: Object.values(CATALOGUE),
    facts: generousSpaceIn(exposure, today),
    // Both, so nothing is left off for being a flower rather than for being
    // unsowable, which is the only distinction these claims are about.
    purpose: 'both',
    timeBudget: 'hour_plus',
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
}

/**
 * Every crop that space says it could grow on a day, which is the claim that has
 * to hold.
 *
 * The two lists the design system draws above the escape route. A row among the
 * struggles is a refusal with a reason on it, and a gardener cannot pick one
 * without being told; a row on either of these is an offer.
 */
function couldGrowIn(exposure: Exposure, today: string): readonly string[] {
  const shortlist = listIn(exposure, today);
  return [...new Set([...shortlist.offered, ...shortlist.fits].map((row) => row.crop.slug))];
}

/** How that space refuses one crop on a day, or undefined where it does not. */
function struggleIn(exposure: Exposure, today: string, slug: string) {
  return listIn(exposure, today).struggles.find((row) => row.crop.slug === slug);
}

/** Every task family the engine releases for one crop planted alone in one space. */
function familiesReleasedFor(exposure: Exposure, slug: string, at: string): readonly string[] {
  const answers = { ...answersFor(exposure), picks: [slug] };
  if (!isComplete(answers)) throw new Error('These answers do not make a space.');
  const space = spaceFrom({
    id: 'space-exposure',
    answers,
    units: UNITS,
    plannedOn: at,
    catalogue: CATALOGUE,
  });
  const crops = new Map([[slug, CATALOGUE[slug]]]) as ReadonlyMap<string, CropRecord>;
  return plannedSeason({
    spaces: [space],
    crops,
    forecast: weekFrom(at),
    climate: MINNEAPOLIS,
    timeBudget: 'thirty_minutes',
  })
    .season.days.flatMap((entry) => entry.released)
    .map((candidate) => candidate.family);
}

/** Every sowing job the engine really releases for one crop in one space on a day. */
function sowingsReleasedFor(exposure: Exposure, slug: string, at: string): readonly string[] {
  return familiesReleasedFor(exposure, slug, at).filter((family) => family.startsWith('sow.'));
}

describe('every crop a space that is not outdoors says it could grow', () => {
  it('is one the engine really builds a sowing for, on any day of the year', () => {
    // The claim the whole change exists to make, over the whole catalogue rather
    // than over the crops somebody thought to name. Before this, a greenhouse
    // failed it on eleven crops in February, twenty-one on 15 April, nineteen on
    // 1 June and all five it still offered in August; a windowsill failed it on
    // basil from April onward.
    for (const exposure of ['greenhouse', 'indoor'] as const) {
      for (const today of DAYS) {
        for (const slug of couldGrowIn(exposure, today)) {
          expect(
            sowingsReleasedFor(exposure, slug, today),
            `${slug} in a ${exposure} on ${today}`,
          ).not.toStrictEqual([]);
        }
      }
    }
  });
});

describe('a crop whose record states nothing but a direct sowing', () => {
  it('is off the list of what could grow, in a greenhouse and indoors alike', () => {
    // Radish is the case a gardener would notice first: the quickest crop in the
    // catalogue, offered by a greenhouse on every day of the year, and the
    // engine refuses a direct sowing anywhere but outdoors.
    for (const today of DAYS) {
      expect(couldGrowIn('greenhouse', today)).not.toContain('radish');
      expect(sowingsReleasedFor('greenhouse', 'radish', today)).toStrictEqual([]);
    }
  });

  it('keeps its row, with the reason the space gives rather than the year', () => {
    // Off the list of what could grow is not off the screen. The row says what is
    // true on every day of every year, which is that the seed goes into the
    // ground where it grows and this space is not the ground.
    const row = struggleIn('greenhouse', '2027-06-01', 'radish');

    expect(row?.struggle?.kind).toBe('sown_outdoors_only');
    expect(row?.reason).toContain('Sown outdoors only');
  });

  it('is a plant somebody else raised when the gardener grows it anyway', () => {
    // The escape route's own control. There is no way to have this crop from
    // seed in this space, so a gardener who takes it anyway is holding a tray,
    // which is the same answer the two calendar refusals already give.
    const struggle = struggleIn('greenhouse', '2027-06-01', 'radish')?.struggle ?? null;

    expect(sourceForPick(CATALOGUE['radish']!, struggle)).toBe('seedling');
  });
});

describe('a crop a greenhouse can start one of the two ways', () => {
  it('is offered while its window under cover is open, and a sowing really is built', () => {
    // Basil sows both ways and the tray is the only one of them a greenhouse can
    // be offered. That window is open on 10 February.
    expect(couldGrowIn('greenhouse', '2027-02-10')).toContain('basil');
    expect(sowingsReleasedFor('greenhouse', 'basil', '2027-02-10')).toContain('sow.indoor');
  });

  it('is off that list once the tray window has shut, though the bed outside is open', () => {
    // The fault in one line. On 15 April basil's curated outdoor band is wide
    // open, which is what the shortlist read, and its window under cover shut on
    // 5 April, which is the only one a greenhouse could ever have used.
    expect(couldGrowIn('outdoor', '2027-04-15')).toContain('basil');
    expect(couldGrowIn('greenhouse', '2027-04-15')).not.toContain('basil');
    expect(sowingsReleasedFor('greenhouse', 'basil', '2027-04-15')).toStrictEqual([]);
  });

  it('is refused in the words the space makes true, and not in the calendar’s', () => {
    // Neither sentence an outdoor bed uses is true here. Basil's record does
    // claim a later sowing, so "no second sowing" would contradict it, and the
    // season it counts down was never the constraint.
    const row = struggleIn('greenhouse', '2027-04-15', 'basil');

    expect(row?.struggle?.kind).toBe('no_sowing_left');
    expect(row?.reason).toContain('Its window under cover has shut');
    expect(row?.reason).toContain('10 days ago');
  });
});

describe('a windowsill', () => {
  it('offers the one crop it can start, and only while it can start it', () => {
    // Basil is the only record in the catalogue that states any indoor
    // viability, so it is the whole of what a windowsill has ever offered. Its
    // window under cover shut on 5 April.
    expect(couldGrowIn('indoor', '2027-02-10')).toStrictEqual(['basil']);
    expect(sowingsReleasedFor('indoor', 'basil', '2027-02-10')).toContain('sow.indoor');

    expect(couldGrowIn('indoor', '2027-04-15')).toStrictEqual([]);
    expect(sowingsReleasedFor('indoor', 'basil', '2027-04-15')).toStrictEqual([]);
  });
});

describe('a greenhouse with nothing left to start', () => {
  it('says the year ran out rather than that nothing is curated', () => {
    // The cost, and the captain accepted its shape on 13 August 2026: a
    // shortlist that only offers what can still be sown will sometimes offer
    // nothing. From 1 June every window under cover in this climate has shut and
    // a direct sowing is not a thing this space can be offered, so the honest
    // answer is that there is nothing left to sow.
    const shortlist = listIn('greenhouse', '2027-06-01');

    expect(shortlist.offered).toStrictEqual([]);
    expect(shortlist.offeredNothingBecause).toBe('nothing_left_to_sow');
  });
});

describe('an outdoor bed', () => {
  it('draws exactly the list it drew before, on every one of the four days', () => {
    // The other half of the change. Nothing about an outdoor space passes
    // through the new judgement, so the only thing that has moved these counts
    // since #194 published them is the curation they were measured across.
    // #196 gave bush bean, sweetcorn and spring onion a sowing figure with a
    // citation behind it, and all three are on this bed now; the counts were
    // 31, 25, 19 and 5 before it, and the case below is what proves the three
    // that joined are real rather than merely listed.
    const counts = DAYS.map((today) => couldGrowIn('outdoor', today).length);

    expect(counts).toStrictEqual([33, 28, 22, 5]);
  });

  it('still builds a sowing for every crop on it', () => {
    for (const today of DAYS) {
      for (const slug of couldGrowIn('outdoor', today)) {
        expect(sowingsReleasedFor('outdoor', slug, today), `${slug} on ${today}`).not.toStrictEqual(
          [],
        );
      }
    }
  });

  it('still refuses a shut window in the calendar’s own words', () => {
    // Kale outdoors on 15 April, which is #194's own claim. The sentence a
    // greenhouse now gets is a third one beside this, not a replacement for it.
    const row = struggleIn('outdoor', '2027-04-15', 'kale');

    expect(row?.struggle?.kind).toBe('no_sowing_left');
    expect(row?.reason).toContain('Past its sowing window');
  });
});
