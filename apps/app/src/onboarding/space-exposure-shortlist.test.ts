import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  formatIsoDate,
  minutesAWeekOf,
  type ClimateCell,
  type ContainerKind,
  type Exposure,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { isSeedRoute } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { sourceForPick } from './space';
import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers, type StartingAnswer } from './answers';
import { depthBands, lengthBands } from './bands';
import { routesAfterPicks } from './route';
import { plannedSeason } from './season-for';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * The crops the shortlist stops offering to a space that holds no final position.
 *
 * The third fault of one family, one day after the second. `ruleSowDirect`
 * refuses a direct sowing where the seed would not be going into its final
 * position, and the shortlist modelled no exposure at all, so a windowsill was
 * counted every direct sowing in the catalogue. Fourteen of the thirty-five
 * curated records state no other way of starting.
 *
 * The gardener picked the crop, was never offered a sowing job for it, and had
 * no Done to press.
 *
 * **A greenhouse was on the wrong side of that line until 20 August 2026.** The
 * gate was `exposure === 'outdoor'`, which was the enumeration's own wording
 * repeated back, and it left a greenhouse offered nothing at all from June:
 * every window under cover in this climate has shut by 19 April. The
 * enumeration now says a bed under glass is a final position, so a greenhouse
 * reads the same catalogue an open bed does and a windowsill is the one space
 * these claims are still about.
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
    sunHours: '6h_to_8h',
    greenhouseStructure: exposure === 'greenhouse' ? 'freestanding_glass' : null,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus,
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
    // What setting up passes, so nothing is left off for being a flower rather
    // than for being unsowable, which is the only distinction these claims are
    // about.
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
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

/**
 * The sowing route setting up would settle for one pick, or nothing at all where
 * it would settle on buying the plants.
 *
 * **A planting carries the gardener's own answer about where the seed is
 * started**, put there by the route question setting up asks, and from
 * 12 September 2026 the two sowing rules read it: a crop whose record states
 * both ways of starting raises neither sowing without it. So a pick walked
 * through this gate is given the route `routesAfterPicks` would give it, which
 * is the same call the flow itself makes.
 *
 * **A recommendation to buy the plants is dropped rather than carried**, because
 * every claim in this file is about a sowing and `sourceForPick` already decides
 * on its own which picks stop being seeds.
 *
 * @param slug - The crop being planted alone.
 * @param exposure - What the space is exposed to.
 * @param at - The day the garden is being set up on.
 * @returns The answer, or none.
 */
function sowingRouteFor(slug: string, exposure: Exposure, at: string): readonly StartingAnswer[] {
  return routesAfterPicks({
    held: [],
    picks: [slug],
    catalogue: Object.values(CATALOGUE),
    judgement: {
      climate: MINNEAPOLIS,
      exposure,
      at: new Date(`${at}T00:00:00.000Z`),
      // What setting up has, which is no forecast until the garden is planted.
      soilTemperatureC: null,
    },
  }).filter((answer) => isSeedRoute(answer.route));
}

/** Every task family the engine releases for one crop planted alone in one space. */
function familiesReleasedFor(exposure: Exposure, slug: string, at: string): readonly string[] {
  const answers = {
    ...answersFor(exposure),
    picks: [slug],
    routes: sowingRouteFor(slug, exposure, at),
  };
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
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    today: at,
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
  it('is off the list of what could grow on a windowsill', () => {
    // Radish is the case a gardener would notice first: the quickest crop in the
    // catalogue, and a dwelling holds no final position to sow it into. A
    // greenhouse used to be here too, and 20 August 2026 is when it stopped
    // being: see the block below.
    for (const today of DAYS) {
      expect(couldGrowIn('indoor', today)).not.toContain('radish');
      expect(sowingsReleasedFor('indoor', 'radish', today)).toStrictEqual([]);
    }
  });

  it('keeps its row, with the reason the space gives rather than the year', () => {
    // Off the list of what could grow is not off the screen. The row says what is
    // true on every day of every year, which is that the seed goes into the
    // ground where it grows and this space is not the ground.
    //
    // A windowsill reaches it through the crop rather than through the outlook
    // today: radish answers `indoor_viable: 'no'`, which `struggleFor` refuses
    // one row earlier. `sownOutdoorsOnlyLine` waits on the microgreen the
    // enumeration reserves `indoor_viable: 'yes'` for, and its own doc says so.
    const row = struggleIn('indoor', '2027-06-01', 'radish');

    expect(row?.struggle?.kind).toBe('needs_to_be_outside');
    expect(row?.reason).toContain('It needs to be outside');
  });

  it('is a seed again in a greenhouse, which is the escape route it no longer needs', () => {
    // The escape route's own control, from the other side. `SOWING_ROUTE_SHUT`
    // turns a pick into a bought plant where there is no way to have the crop
    // from seed, and until 20 August 2026 a greenhouse was in that state for
    // every one of the fourteen direct-sowing-only records. It now sows them.
    //
    // The mapping from `sown_outdoors_only` to a bought plant is unchanged and
    // is claimed directly in `garden/add-planting.test.ts`, which is where it
    // belongs now that no curated crop reaches that row.
    const struggle = struggleIn('greenhouse', '2027-06-01', 'radish')?.struggle ?? null;

    expect(struggle).toBeNull();
    expect(sourceForPick(CATALOGUE['radish'], struggle)).toBe('seed');
  });
});

describe('a greenhouse bed', () => {
  it('is offered every crop an open bed is, and the engine builds each one a sowing', () => {
    // The change of 20 August 2026, through the gardener's own flow. A bed under
    // glass is a final position, so the two spaces read the same catalogue on the
    // same day; before it, a greenhouse offered 20, 4, 0 and 0 crops against the
    // open bed's 33, 28, 22 and 5.
    for (const today of DAYS) {
      const glass = couldGrowIn('greenhouse', today);

      expect(couldGrowIn('outdoor', today).filter((slug) => !glass.includes(slug))).toStrictEqual(
        [],
      );
    }
  });

  it('is offered the one crop only a roof can finish', () => {
    // Finding 3 of MVP walkthrough 7, from the other side. Sweet pepper marks
    // `sowing.hardening_off_days` low, so an open bed can raise it and can never
    // move it into the ground and refuses it outright. Under glass no day of the
    // run is asked for at all, so the crop is whole, and the two lists part by
    // exactly this one row.
    const glass = couldGrowIn('greenhouse', '2027-02-10');
    const open = couldGrowIn('outdoor', '2027-02-10');

    expect(glass).toContain('sweet-pepper');
    expect(open).not.toContain('sweet-pepper');
    expect(glass.filter((slug) => !open.includes(slug))).toStrictEqual(['sweet-pepper']);
  });

  it('really is sown radish in June, which is the work it had none of', () => {
    // The whole point, named. A greenhouse set up on 1 June was offered nothing
    // at all and now gets the quickest crop in the catalogue, sown straight into
    // the bed.
    expect(couldGrowIn('greenhouse', '2027-06-01')).toContain('radish');
    expect(sowingsReleasedFor('greenhouse', 'radish', '2027-06-01')).toContain('sow.direct');
  });
});

describe('a crop a windowsill can start one of the two ways', () => {
  it('is offered while its window under cover is open, and a sowing really is built', () => {
    // Basil sows both ways and the tray is the only one of them a windowsill can
    // be offered. That window is open on 10 February.
    expect(couldGrowIn('indoor', '2027-02-10')).toContain('basil');
    expect(sowingsReleasedFor('indoor', 'basil', '2027-02-10')).toContain('sow.indoor');
  });

  it('is off that list once the tray window has shut, though the bed outside is open', () => {
    // The fault in one line. On 15 April basil's curated outdoor band is wide
    // open, which is what the shortlist read, and its window under cover shut on
    // 5 April, which is the only one a windowsill could ever use.
    expect(couldGrowIn('outdoor', '2027-04-15')).toContain('basil');
    expect(couldGrowIn('indoor', '2027-04-15')).not.toContain('basil');
    expect(sowingsReleasedFor('indoor', 'basil', '2027-04-15')).toStrictEqual([]);
  });

  it('is refused in the words the space makes true, and not in the calendar’s', () => {
    // Neither sentence an outdoor bed uses is true here. Basil's record does
    // claim a later sowing, so "no second sowing" would contradict it, and the
    // season it counts down was never the constraint.
    const row = struggleIn('indoor', '2027-04-15', 'basil');

    expect(row?.struggle?.kind).toBe('no_sowing_left');
    expect(row?.reason).toContain('Its window under cover has shut');
    expect(row?.reason).toContain('10 days ago');
  });

  it('keeps the bed under glass on the list, on the same day', () => {
    // The half that changed. A greenhouse has both ways now, so the sentence
    // above may not be said of one: its bed is open on 15 April and it is
    // offered basil exactly as the open bed is.
    expect(couldGrowIn('greenhouse', '2027-04-15')).toContain('basil');
    expect(struggleIn('greenhouse', '2027-04-15', 'basil')).toBeUndefined();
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

  it('says the year ran out rather than that nothing is curated', () => {
    // The cost, and the captain accepted its shape on 13 August 2026: a
    // shortlist that only offers what can still be sown will sometimes offer
    // nothing. A greenhouse said this on 1 June until 20 August 2026, and a
    // dwelling is the space it is still true of.
    const shortlist = listIn('indoor', '2027-06-01');

    expect(shortlist.offered).toStrictEqual([]);
    expect(shortlist.offeredNothingBecause).toBe('nothing_left_to_sow');
  });
});

describe('a greenhouse in June', () => {
  it('has a full week of work rather than nothing at all', () => {
    // What the change is for, stated as the gardener meets it. On 1 June a
    // greenhouse offered nothing and said the year had run out; it now offers
    // the same eight crops an open bed does.
    const shortlist = listIn('greenhouse', '2027-06-01');

    expect(shortlist.offeredNothingBecause).toBeNull();
    expect(shortlist.offered.length).toBe(listIn('outdoor', '2027-06-01').offered.length);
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
    //
    // Thirty-two on 10 February since 21 August 2026, because sweet pepper is
    // refused an open bed outright: the product can raise it and can never move
    // it into the ground there, so it goes to the struggles with a reason on it
    // rather than onto a list of what this bed can grow. That is finding 3 of
    // MVP walkthrough 7 and the block above measures the row it moved to.
    //
    // One more on each of the last three days since 22 August 2026, and it is
    // sweet pea on every one of them. The catalogue now carries the autumn
    // sowing that crop really has, so it is no longer silent from the day its
    // spring band shuts; the counts were 32, 28, 22 and 5 before it, and the
    // case below is what proves the crop that joined is real rather than
    // merely listed.
    const counts = DAYS.map((today) => couldGrowIn('outdoor', today).length);

    expect(counts).toStrictEqual([32, 29, 23, 6]);
    for (const today of ['2027-04-15', '2027-06-01', '2026-08-13']) {
      expect(couldGrowIn('outdoor', today), today).toContain('sweet-pea');
    }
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

describe('a crop chosen after every sowing of it had shut', () => {
  it('is sown one way in a space that could have taken either', () => {
    // The third door onto the sweet pepper failure, closed. Cantaloupe states
    // both ways of starting; under glass the bed is a final position and the
    // tray really does reach it, so both routes stand and both windows are
    // behind 20 June. The product recommends nothing on that day, so until
    // 13 September 2026 the pick carried no route at all, the planting was
    // written with `raised_under_cover` absent, and neither sowing rule would
    // choose between two standing routes: the press was honoured with a plan
    // holding a packet of seed and no sowing to use it on.
    //
    // One family and not two is the whole claim. Before 12 September 2026 both
    // rules fired here and the gardener was handed two cards about one plant
    // saying different things about where it was going.
    const sowings = new Set(sowingsReleasedFor('greenhouse', 'cantaloupe', '2027-06-20'));

    expect([...sowings]).toStrictEqual(['sow.direct']);
  });

  it('says the same of the other two crops under glass this can happen to', () => {
    // Cauliflower and watermelon are the rest of it. Sixteen curated records
    // publish both ways of starting, and swept over every day of 2027 against
    // this cell these three are the only ones of them the product can recommend
    // no route for at all under glass: the other thirteen either keep a window
    // or can be bought as a plant, and buying is a recommendation, so the pick
    // records that instead.
    for (const slug of ['cauliflower', 'watermelon']) {
      const sowings = new Set(sowingsReleasedFor('greenhouse', slug, '2027-06-20'));

      expect([...sowings], slug).toStrictEqual(['sow.direct']);
    }
  });

  it('is sown the same way in the open bed it was already sown in', () => {
    // The half that was never broken, held so it stays that way. Outdoors the
    // tray can never reach the ground for these three, so one route stands and
    // the engine has always planned it without an answer. The route the pick now
    // records is the same one.
    for (const slug of ['cantaloupe', 'cauliflower', 'watermelon']) {
      const sowings = new Set(sowingsReleasedFor('outdoor', slug, '2027-06-20'));

      expect([...sowings], slug).toStrictEqual(['sow.direct']);
    }
  });

  it('still gets the seed that sowing needs', () => {
    // `orderForRelease` states it: a job that pays for another is released ahead
    // of it. A plan carrying the acquisition and no sowing is exactly the shape
    // the sweet pepper failure took, and it is the shape this branch briefly
    // gave a greenhouse.
    expect(familiesReleasedFor('greenhouse', 'cantaloupe', '2027-06-20')).toContain('acquire');
  });
});
