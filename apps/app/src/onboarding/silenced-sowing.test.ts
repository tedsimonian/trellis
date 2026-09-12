import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  formatIsoDate,
  minutesAWeekOf,
  type ClimateCell,
  type Exposure,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { isSeedRoute } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers, type StartingAnswer } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { routesAfterPicks } from './route';
import { plannedSeason } from './season-for';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * The crops the shortlist stops offering, because no sowing job can be built
 * for them.
 *
 * Two faults with one symptom, one week apart. Both times the gardener picked a
 * crop, was never offered a sowing job for it, and had no Done to press: the
 * fourth MVP walkthrough measured three crops chosen and one plant growing on
 * each of three live gardens.
 *
 * The first was confidence. `validateCandidates` refuses a candidate citing a
 * crop field the record marks `field_confidence: low`, and `AGENTS.md` states
 * that as an invariant: a field marked low blocks every task built from it.
 * Seven of thirty-five curated records ask for that silence. Three mark
 * `sow_outdoor_weeks_relative_to_last_frost` low, which every direct sowing
 * rests on; four mark `days_to_maturity` low, which only a sowing counted back
 * from the frost rests on, so those four are real in spring and silent in
 * August. For a gardener setting a garden up in August the late window is the
 * only window there is.
 *
 * The second was the calendar. This list modelled the outdoor sowing window and
 * no indoor one at all, so five crops that are only ever started under cover
 * were offered on days their one window had shut. Kale was offered on every day
 * of the Minneapolis year and can never be sown there after 17 February.
 *
 * Every claim below is tied to what the engine really releases and not to what
 * this list believes, because a test that only reads the list is precisely the
 * test that let both of these through.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, keyed by slug, which is what the app carries. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/** The day a gardener setting up in August is asking on. */
const AUGUST = '2026-08-13';

/**
 * Inside spring onion's own late window, which is 15 July to 5 August here.
 *
 * The window that figure dates, rather than the walkthrough's own day: spring
 * onion's days to maturity is 60 to 70 rather than 50 since 20 August 2026, so
 * the last sowing that still matures moved twenty days earlier and 13 August is
 * past it. The gardener is told that in the calendar's words now, which is the
 * true answer; before the curation they were told nothing at all.
 */
const EARLY_AUGUST = '2026-08-01';

/** Inside the curated band bush bean and sweetcorn both open on 3 May. */
const MAY = '2027-05-10';

/** Inside the band spring onion's and sweet pea's own offsets open. */
const MARCH = '2027-03-25';

/** Inside kale's own window under cover, which is 3 to 17 February here. */
const INDOOR_WINDOW_OPEN = '2027-02-10';

/** Past the window under cover of every crop that has one, and long before the frost. */
const INDOOR_WINDOW_SHUT = '2027-04-15';

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `use-onboarding.harness.ts` seeds the visual harness with and
 * `out-of-season.test.ts` measures against, so a claim about how many crops are
 * offered is a claim about the garden the pictures are taken of.
 */
/**
 * What the bed is exposed to, named once rather than read back off the answers.
 *
 * `OnboardingAnswers` carries it as an answer that may not have been given yet,
 * and the route question takes one that has been, so one constant serves both
 * and the two cannot be asked about different places.
 */
const EXPOSURE: Exposure = 'outdoor';

const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
  exposure: EXPOSURE,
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

/** What that bed's plant list holds on a day, in the three groups it draws. */
function generousListOn(today: string): Shortlist {
  return shortlistFor({
    catalogue: Object.values(CATALOGUE),
    facts: generousBedOn(today),
    // What setting up passes, so nothing is left off for being a flower rather
    // than for being unsowable, which is the only distinction these claims are
    // about.
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
}

/** Every crop that bed puts in front of the gardener on a day, however it draws it. */
function shownIn(today: string): readonly string[] {
  const shortlist = generousListOn(today);
  return [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles].map(
    (row) => row.crop.slug,
  );
}

/**
 * Every crop that bed says it could grow on a day, which is the claim that has
 * to hold.
 *
 * The two lists the design system draws above the escape route. A row among the
 * struggles is a refusal with a reason on it, and a gardener cannot pick one; a
 * row on either of these is an offer.
 */
function couldGrowIn(today: string): readonly string[] {
  const shortlist = generousListOn(today);
  return [...shortlist.offered, ...shortlist.fits].map((row) => row.crop.slug);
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

/** Every sowing job the engine really releases for one crop planted alone on a day. */
function sowingsReleasedFor(slug: string, at: string): readonly string[] {
  return familiesReleasedFor(slug, at).filter((family) => family.startsWith('sow.'));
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
 * on its own which picks stop being seeds. Carrying it would make this gate ask
 * a second question, about which picks become bought plants, and it would ask it
 * of the crops the plant list has already refused.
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

/** Every task family the engine releases for one crop planted alone on a day. */
function familiesReleasedFor(slug: string, at: string): readonly string[] {
  const answers = {
    ...ANSWERED,
    picks: [slug],
    routes: sowingRouteFor(slug, EXPOSURE, at),
  };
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
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    today: at,
  }).season.days.flatMap((entry) => entry.released);
  return released.map((candidate) => candidate.family);
}

describe('a crop the product could never build a sowing for', () => {
  it('is on none of the three lists while it is silent', () => {
    // Nasturtium. Its band shut on 3 May and the only window left this year is
    // the derived one, which is dated by a days-to-maturity figure the record
    // marks low, so the validator would refuse every job built from it. Nothing
    // is drawn about the crop at all: not offered, not on the list of what
    // fits, and not on the list of what struggles, because every refusal that
    // list can write would be about the place or the year and this is about
    // neither.
    //
    // Sweet pea stood here until 22 August 2026, when the catalogue gained a
    // value for the autumn sowing it really has. Its days-to-bloom figure is
    // still marked low and still dates nothing; what changed is that the crop's
    // late window is no longer dated from it.
    expect(shownIn(MAY)).not.toContain('nasturtium');
  });

  it('is one the engine really does release nothing for', () => {
    // The other half of the same claim, made against the engine rather than
    // against the record. Planting a nasturtium in May produces no sowing job.
    expect(sowingsReleasedFor('nasturtium', MAY)).toStrictEqual([]);
  });
});

describe('a crop whose silencing figure has since been curated', () => {
  it('is offered on every day of the year its own windows are open', () => {
    // Bush bean and sweetcorn. Both marked `sow_outdoor_weeks_relative_to_last_frost`
    // low, every direct sowing cites that field, and neither record states an
    // indoor sowing to fall back on, so until 20 August 2026 each was silent on
    // every day of every year: two crops the product carried a full record for
    // and could not grow. The far end of that field is now a published interval
    // to a second planting rather than a calendar date read off another state.
    for (const slug of ['bush-bean', 'sweetcorn']) {
      expect(shownIn(MARCH)).toContain(slug);
      expect(shownIn(MAY)).toContain(slug);
    }
  });

  it('is one the engine really does build a sowing for', () => {
    // The claim that matters, made against the engine. Inside the band each
    // record opens on the ninetieth-percentile last frost, the gardener gets a
    // real sowing job with a real Done to press.
    expect(sowingsReleasedFor('bush-bean', MAY)).toContain('sow.direct');
    expect(sowingsReleasedFor('sweetcorn', MAY)).toContain('sow.direct');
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

  it('is sown in that late window too, now the figure behind it is published', () => {
    // The half that was silent. Only a sowing counted back from the frost cites
    // days to maturity, so spring onion was real in March and gone from every
    // list from the day its curated band shut. For a gardener setting a garden
    // up in August the late window is the only window there is.
    expect(shownIn(EARLY_AUGUST)).toContain('spring-onion');
    expect(sowingsReleasedFor('spring-onion', EARLY_AUGUST)).toContain('sow.direct');
  });

  it('is out of year rather than silent once that window has passed', () => {
    // 13 August is past the last sowing that still matures, so the crop keeps
    // its row among the struggles and the sentence names the date. A shut window
    // is the calendar rather than the confidence gate, and the two are drawn
    // differently on purpose.
    expect(shownIn(AUGUST)).toContain('spring-onion');
    expect(couldGrowIn(AUGUST)).not.toContain('spring-onion');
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

describe('a crop that is only ever raised under cover', () => {
  it('is offered while its one window is open, and a sowing really is built', () => {
    // Kale states `sow_indoor_transplant` and nothing else, so its only window
    // is counted back from the day the plants go out: 3 to 17 February in this
    // climate. On 10 February the product has a real job for it.
    expect(couldGrowIn(INDOOR_WINDOW_OPEN)).toContain('kale');
    expect(sowingsReleasedFor('kale', INDOOR_WINDOW_OPEN)).toContain('sow.indoor');
  });

  it('is off the list of what could grow once that window has shut', () => {
    // The fault. This list read the outdoor sowing window alone, so kale, which
    // has none, fell through to the countback and stayed on the list until the
    // middle of July. A gardener setting up on 15 April picked it and got a
    // season with no sowing in it.
    expect(couldGrowIn(INDOOR_WINDOW_SHUT)).not.toContain('kale');
    expect(sowingsReleasedFor('kale', INDOOR_WINDOW_SHUT)).toStrictEqual([]);
  });

  it('is a bed of work all the same, for the gardener who takes it anyway', () => {
    // Off the list is advice and never permission, and no sowing is not no
    // plan. Kale's record states both figures a bought-plant job is dated from,
    // so the pick becomes a tray somebody else raised and the season that
    // follows is the acquisition, the hardening off and the planting out.
    expect(familiesReleasedFor('kale', INDOOR_WINDOW_SHUT)).toContain('acquire');
  });

  it('is still drawn, with the reason the calendar gives', () => {
    // Off the list of what could grow is not off the screen. The crop keeps its
    // row among the struggles, and the sentence names the window that shut
    // rather than the season running down, because kale's own record says it has
    // no second sowing.
    const row = generousListOn(INDOOR_WINDOW_SHUT).struggles.find(
      (candidate) => candidate.crop.slug === 'kale',
    );

    expect(row?.struggle?.kind).toBe('no_sowing_left');
    expect(row?.reason).toContain('Past its sowing window');
  });

  it('says the same of the other three the bed can hold', () => {
    // Aubergine, cherry tomato and sweet pepper are the rest of what the brief
    // measured. Celosia is the fifth and is refused by this bed for its
    // container before the calendar is ever read, so it is covered against the
    // engine in `packages/task-engine/src/sowing-outlook.test.ts` instead.
    for (const slug of ['aubergine', 'cherry-tomato', 'sweet-pepper']) {
      expect(couldGrowIn(INDOOR_WINDOW_SHUT)).not.toContain(slug);
    }
  });

  it('offers the aubergine and the cherry tomato a sowing to the gardener who insists', () => {
    // Both are shut on this day and both keep a real plan, which is the whole
    // of what `Grow it anyway` has to mean. Sweet pepper is the one that does
    // not, and it is not the calendar refusing it: its record marks
    // `sowing.hardening_off_days` low, so the product has no way to move it out
    // of the tray and into this bed at all. `grow-anyway.ts` refuses that press
    // out loud rather than writing a planting nothing can speak for, which is
    // the only refusal in this flow and is the captain's own decision.
    for (const slug of ['aubergine', 'cherry-tomato']) {
      expect(sowingsReleasedFor(slug, INDOOR_WINDOW_SHUT)).toContain('sow.indoor');
    }
    expect(sowingsReleasedFor('sweet-pepper', INDOOR_WINDOW_SHUT)).toStrictEqual([]);
  });
});

describe('a crop the product raises under cover and can never move into the ground', () => {
  it('is refused an open bed on the day its own window is widest open', () => {
    // Finding 3 of MVP walkthrough 7. Sweet pepper's record marks
    // `sowing.hardening_off_days` low, the outdoor planting-out job cites that
    // field, and the validator silences it: the plants can be raised in an open
    // garden and can never be moved into it. The crop was offered anyway, sown
    // on 1 March, and produced nothing at all after 30 March.
    //
    // On 10 February, which is inside its own sowing window, so the refusal is
    // about the record rather than about the calendar.
    expect(couldGrowIn(INDOOR_WINDOW_OPEN)).not.toContain('sweet-pepper');
    expect(sowingsReleasedFor('sweet-pepper', INDOOR_WINDOW_OPEN)).toStrictEqual([]);
  });

  it('is still drawn, with the reason the record gives', () => {
    // The bar kale set, and the whole of what the finding asked for. Off the
    // list of what could grow is not off the screen: the crop keeps its row
    // among the struggles and the sentence says plainly why.
    const row = generousListOn(INDOOR_WINDOW_OPEN).struggles.find(
      (candidate) => candidate.crop.slug === 'sweet-pepper',
    );

    expect(row?.struggle?.kind).toBe('never_reaches_the_ground');
    expect(row?.reason).toBe(
      'No way to plant it out. It has to be started under cover and moved outside, and I have nothing I would stand behind on how to make that move.',
    );
  });

  it('opens on words no other refusal on the same list opens on', () => {
    // The plant-list card's own rule: a gardener reads two refusals a row apart,
    // so no two may open the same way.
    const openings = generousListOn(INDOOR_WINDOW_OPEN).struggles.map(
      (row) => row.reason.split('.')[0] ?? '',
    );
    const mine = openings.filter((opening) => opening === 'No way to plant it out');

    expect(mine).toHaveLength(1);
  });

  it('keeps the sowing it can still finish, where the record states one', () => {
    // Cantaloupe and watermelon mark the same field low and publish a direct
    // sowing beside the tray, so only the tray is refused: a seed sown where it
    // will grow is already in the ground. Both stay on the list of what could
    // grow, dated on the window they can actually complete.
    for (const slug of ['cantaloupe', 'watermelon']) {
      expect(couldGrowIn(INDOOR_WINDOW_OPEN)).toContain(slug);
    }
  });
});

describe('a crop whose only real window is the one under cover', () => {
  it('keeps its place while that window is open', () => {
    // Sunflower marks its outdoor offset low, so the confidence gate takes its
    // direct sowing away and the window under cover is the whole of what the
    // product can offer for it. It closes on 19 April.
    expect(couldGrowIn('2027-04-19')).toContain('sunflower');
    expect(sowingsReleasedFor('sunflower', '2027-04-19')).toContain('sow.indoor');
  });

  it('goes the day after it closes, and the engine agrees', () => {
    expect(shownIn('2027-04-20')).not.toContain('sunflower');
    expect(sowingsReleasedFor('sunflower', '2027-04-20')).toStrictEqual([]);
  });
});

describe('every crop the plant list says could grow', () => {
  it('is one the engine really builds a sowing for, on any day of the year', () => {
    // The claim the whole change exists to make, over the whole catalogue rather
    // than over the crops somebody thought to name. Four days a season apart,
    // and on each one every crop on either of the two lists above the escape
    // route is planted on its own and the engine is asked what it released.
    //
    // Before this, 15 April failed on four crops and 1 June on one.
    for (const today of [INDOOR_WINDOW_OPEN, INDOOR_WINDOW_SHUT, '2027-06-01', AUGUST]) {
      for (const slug of couldGrowIn(today)) {
        expect(sowingsReleasedFor(slug, today), `${slug} on ${today}`).not.toStrictEqual([]);
      }
    }
  });
});

describe('the seeded bed in August', () => {
  it('lists exactly the crops a sowing job is really built for', () => {
    // The cost of the narrowing, stated, and what came back afterwards. Before
    // 20 August 2026 the bed's own answers put six crops on the list of what
    // fits and offered four of them, one of which was the spring onion the
    // walkthrough found released no sowing across the whole 57-day season; the
    // narrowing took it off and left five.
    //
    // Sweet pea is the sixth as of 22 August 2026, and it is on the list on its
    // own account rather than as a widening: its autumn sowing opens on
    // 2 September in this cell, and the claim above proves the engine really
    // does build a job for every crop this list names.
    const fits = seededBedOn(AUGUST).fits.map((row) => row.crop.slug);

    expect(fits).toStrictEqual([
      'calendula',
      'kohlrabi',
      'mustard',
      'radish',
      'spinach',
      'sweet-pea',
    ]);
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
