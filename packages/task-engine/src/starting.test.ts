import { formatIsoDate, type ClimateCell, type Exposure } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';
import {
  insistedRouteFor,
  offerFor,
  plannableRouteCount,
  startingRoutesFor,
  STARTING_ROUTES,
  type RouteBlocked,
  type StartingRoute,
  type StartingRoutes,
} from './starting.js';

/**
 * How a crop is started, which the gardener settles and the product recommends.
 *
 * The claims that matter are the three sources: the recommendation has to read
 * the crop's own record, the climate cell of the place, and the forecast, and it
 * has to be provably wrong if any one of them is ignored. Each of the three has
 * a describe block below that changes exactly that one input and holds the other
 * two still.
 *
 * Every claim is made against the real curated records rather than invented
 * ones, for the reason `sowing-outlook.test.ts` gives: the whole point of the
 * judgement is that it agrees with what the catalogue actually says.
 */

/** The real curated catalogue, which is what the app carries too. */
let crops: ReadonlyMap<string, CropRecord>;

beforeAll(async () => {
  crops = await realCrops();
});

/** One curated record, by slug. */
function record(slug: string): CropRecord {
  const crop = crops.get(slug);
  if (crop === undefined) throw new Error(`The catalogue has no ${slug}.`);
  return crop;
}

/** What the product could do about starting this crop in an open bed on this day. */
function routesOn(
  slug: string,
  day: string,
  soilTemperatureC: number | null = null,
): StartingRoutes {
  return startingRoutesFor({
    crop: record(slug),
    climate: MINNEAPOLIS,
    at: new Date(`${day}T00:00:00.000Z`),
    exposure: 'outdoor',
    soilTemperatureC,
  });
}

/** Why one route could not be planned, or null where it could. */
function blockOn(routes: StartingRoutes, route: StartingRoute): RouteBlocked | null {
  return offerFor(routes, route).blocked;
}

/** The same judgement, in a space that is not an open bed. */
function routesIn(exposure: Exposure, slug: string, day: string): StartingRoutes {
  return startingRoutesFor({
    crop: record(slug),
    climate: MINNEAPOLIS,
    at: new Date(`${day}T00:00:00.000Z`),
    exposure,
    soilTemperatureC: null,
  });
}

describe('all three routes are always named', () => {
  it('names every route on every curated record, whether or not it can be planned', () => {
    for (const [slug, crop] of crops) {
      const routes = startingRoutesFor({
        crop,
        climate: MINNEAPOLIS,
        at: new Date('2027-04-15T00:00:00.000Z'),
        exposure: 'outdoor',
        soilTemperatureC: null,
      });
      expect(
        routes.offers.map((offer) => offer.route),
        slug,
      ).toEqual(STARTING_ROUTES);
    }
  });

  it('tells a route the record never states apart from one whose figures are missing', () => {
    // Beetroot is `direct_sow` alone: its root does not survive being moved and
    // the record says so, which is a curated claim rather than a gap.
    expect(blockOn(routesOn('beetroot', '2027-04-15'), 'under_cover')).toBe(
      'not_a_way_this_crop_starts',
    );
    // Sunflower names both, and marks the figure behind its outdoor sowing low.
    expect(blockOn(routesOn('sunflower', '2027-04-15'), 'where_it_grows')).toBe(
      'figures_are_missing',
    );
  });

  it('refuses a route in words rather than in silence where nothing can be planned', () => {
    // Cantaloupe cannot be raised under cover here and cannot be bought as
    // plants, and its three day outdoor window has gone by June.
    const routes = routesOn('cantaloupe', '2027-06-01');
    expect(routes.recommended).toBeNull();
    expect(plannableRouteCount(routes)).toBe(0);
    expect(routes.offers.map((offer) => offer.blocked)).toEqual([
      'never_reaches_the_ground',
      'window_has_shut',
      'no_plants_to_buy',
    ]);
  });

  it('always explains a recommendation it makes', () => {
    for (const [slug, crop] of crops) {
      for (const day of ['2027-01-10', '2027-03-20', '2027-04-15', '2027-06-01', '2027-08-20']) {
        const routes = startingRoutesFor({
          crop,
          climate: MINNEAPOLIS,
          at: new Date(`${day}T00:00:00.000Z`),
          exposure: 'outdoor',
          soilTemperatureC: null,
        });
        expect(routes.because === null, `${slug} on ${day}`).toBe(routes.recommended === null);
      }
    }
  });
});

describe('the crop record moves the answer', () => {
  it('recommends the one sowing a record states, and says that is why', () => {
    // Aubergine is `sow_indoor_transplant` alone.
    const aubergine = routesOn('aubergine', '2027-03-20');
    expect(aubergine.recommended).toBe('under_cover');
    expect(aubergine.because).toEqual({ kind: 'it_is_how_this_crop_is_sown' });

    // Radish is `direct_sow` alone, on the same day and the same cell.
    const radish = routesOn('radish', '2027-03-20');
    expect(radish.recommended).toBe('where_it_grows');
    expect(radish.because).toEqual({ kind: 'it_is_how_this_crop_is_sown' });
  });

  it('changes the answer when the record loses a propagation method', () => {
    // Broccoli names both, and on 10 January the tray is reached first.
    const both = routesOn('broccoli', '2027-01-10');
    expect(both.recommended).toBe('under_cover');
    expect(both.because?.kind).toBe('it_starts_sooner');

    // The same crop, the same cell and the same day, with the record's own
    // `direct_sow` taken away: the tray is now the only sowing there is.
    const broccoli = record('broccoli');
    const trayOnly: CropRecord = {
      ...broccoli,
      sowing: {
        ...broccoli.sowing,
        propagation_methods: broccoli.sowing.propagation_methods.filter(
          (method) => method !== 'direct_sow',
        ),
      },
    };
    const narrowed = startingRoutesFor({
      crop: trayOnly,
      climate: MINNEAPOLIS,
      at: new Date('2027-01-10T00:00:00.000Z'),
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    expect(narrowed.because).toEqual({ kind: 'it_is_how_this_crop_is_sown' });
    expect(blockOn(narrowed, 'where_it_grows')).toBe('not_a_way_this_crop_starts');
  });

  it('reads whether the record can be bought as plants, rather than assuming', () => {
    // Both are out of every sowing on 20 August. Basil publishes the two figures
    // the acquisition job is dated from and bush bean publishes neither.
    expect(routesOn('basil', '2027-08-20').recommended).toBe('bought_plants');
    expect(blockOn(routesOn('bush-bean', '2027-08-20'), 'bought_plants')).toBe('no_plants_to_buy');
  });
});

describe('the climate cell moves the answer', () => {
  /** The Minneapolis cell with its spring frost pulled a month earlier. */
  const EARLIER_SPRING: ClimateCell = {
    ...MINNEAPOLIS,
    // 10 March, 22 March and 3 April, which is the real cell's own three
    // percentiles moved back by thirty days and nothing else touched.
    last_spring_frost: { p10_day_of_year: 69, p50_day_of_year: 81, p90_day_of_year: 93 },
    cell_key: '44.98,-93.26 with an earlier spring',
    source_note: 'The Minneapolis cell with its spring frost moved back thirty days.',
  };

  it('dates each route off the cell, so a warmer place is reached sooner', () => {
    const at = new Date('2027-01-10T00:00:00.000Z');
    const crop = record('basil');
    const here = startingRoutesFor({
      crop,
      climate: MINNEAPOLIS,
      at,
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    const warmer = startingRoutesFor({
      crop,
      climate: EARLIER_SPRING,
      at,
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    expect(offerFor(here, 'under_cover').opens).not.toBeNull();
    expect(offerFor(warmer, 'under_cover').opens).not.toBeNull();
    expect(offerFor(warmer, 'under_cover').opens!.getTime()).toBeLessThan(
      offerFor(here, 'under_cover').opens!.getTime(),
    );
  });

  it('recommends a different route on the same day in a different place', () => {
    const at = new Date('2027-03-20T00:00:00.000Z');
    const crop = record('basil');
    const here = startingRoutesFor({
      crop,
      climate: MINNEAPOLIS,
      at,
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    const warmer = startingRoutesFor({
      crop,
      climate: EARLIER_SPRING,
      at,
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    // Here the tray opens in two days and the bed not until May.
    expect(here.recommended).toBe('under_cover');
    expect(here.because?.kind).toBe('it_starts_sooner');
    // Thirty days earlier a spring, the tray has already closed behind the
    // gardener and the bed is the only sowing left. Same crop, same day, same
    // forecast: the cell is the whole of what moved.
    expect(warmer.recommended).toBe('where_it_grows');
    expect(blockOn(warmer, 'under_cover')).toBe('window_has_shut');
  });

  it('names the day the last sowing shut, off the cell rather than off a constant', () => {
    const shutHere = routesOn('broccoli', '2027-06-01').because;
    expect(shutHere?.kind).toBe('no_sowing_left');
    const on = shutHere?.kind === 'no_sowing_left' ? shutHere.on : null;
    expect(on).not.toBeNull();
    expect(formatIsoDate(on!)).toBe(
      formatIsoDate(offerFor(routesOn('broccoli', '2027-06-01'), 'where_it_grows').closes!),
    );
  });

  it('reads the space as well as the cell', () => {
    // A windowsill holds no final position, so no seed goes straight into it.
    const indoors = startingRoutesFor({
      crop: record('basil'),
      climate: MINNEAPOLIS,
      at: new Date('2027-06-01T00:00:00.000Z'),
      exposure: 'indoor',
      soilTemperatureC: null,
    });
    expect(blockOn(indoors, 'where_it_grows')).toBe('no_final_position_here');
    expect(blockOn(routesOn('basil', '2027-06-01'), 'where_it_grows')).toBeNull();
  });
});

describe('the forecast moves the answer', () => {
  /**
   * Cantaloupe's outdoor window is three days wide, and AGENTS.md already
   * carries what the archive says about them: the soil sits near 10 C against
   * the 18.3 C the record publishes, so the route is open and the seed is held
   * on every one of those days. That is the same reading `sowDirectHold` makes.
   */
  const IN_THE_MELON_WINDOW = '2027-05-04';

  it('says the bed is too cold on a day the route is open', () => {
    const held = routesOn('cantaloupe', IN_THE_MELON_WINDOW, 10);
    expect(blockOn(held, 'where_it_grows')).toBeNull();
    expect(offerFor(held, 'where_it_grows').warmEnoughToday).toBe(false);
  });

  it('says the bed is warm enough once the reading rises past the record figure', () => {
    const warm = routesOn('cantaloupe', IN_THE_MELON_WINDOW, 19);
    expect(offerFor(warm, 'where_it_grows').warmEnoughToday).toBe(true);
    // The record's own figure is the boundary, and it is met rather than beaten.
    const exactly = routesOn('cantaloupe', IN_THE_MELON_WINDOW, 18.3);
    expect(offerFor(exactly, 'where_it_grows').warmEnoughToday).toBe(true);
  });

  it('stands aside on a day the forecast does not cover', () => {
    expect(
      offerFor(routesOn('cantaloupe', IN_THE_MELON_WINDOW, null), 'where_it_grows').warmEnoughToday,
    ).toBeNull();
  });

  it('stands aside where the record publishes no germination minimum', () => {
    // Kohlrabi states none, so a soil reading has nothing to be under.
    expect(record('kohlrabi').sowing.soil_temp_germination_min_c).toBeUndefined();
    expect(
      offerFor(routesOn('kohlrabi', '2027-04-15', 2), 'where_it_grows').warmEnoughToday,
    ).toBeNull();
  });

  it('reads the ground for the bed alone', () => {
    const routes = routesOn('cosmos', '2027-03-20', 2);
    expect(offerFor(routes, 'under_cover').warmEnoughToday).toBeNull();
    expect(offerFor(routes, 'bought_plants').warmEnoughToday).toBeNull();
    expect(offerFor(routes, 'where_it_grows').warmEnoughToday).toBe(false);
  });
});

describe('which of two sowings the calendar picks', () => {
  it('takes whichever is reached first, and names both days', () => {
    const routes = routesOn('basil', '2027-01-10');
    expect(routes.recommended).toBe('under_cover');
    expect(routes.because?.kind).toBe('it_starts_sooner');
    if (routes.because?.kind !== 'it_starts_sooner') throw new Error('the reason moved');
    expect(formatIsoDate(routes.because.on)).toBe('2027-03-22');
    expect(formatIsoDate(routes.because.instead)).toBe('2027-05-03');
  });

  it('takes the bed once the tray has closed behind the gardener', () => {
    const routes = routesOn('basil', '2027-04-15');
    expect(blockOn(routes, 'under_cover')).toBe('window_has_shut');
    expect(routes.recommended).toBe('where_it_grows');
  });

  it('is the whole of the choice, because the two are never open at once here', () => {
    // Swept over the catalogue and the Minneapolis year, because the tie-break
    // below is for a cell where the two sowings meet rather than for this one.
    // A record curated so they overlap should fail here and be read about.
    for (const [slug, crop] of crops) {
      for (let step = 0; step < 365; step += 1) {
        const routes = startingRoutesFor({
          crop,
          climate: MINNEAPOLIS,
          at: new Date(Date.UTC(2027, 0, 1 + step)),
          exposure: 'outdoor',
          soilTemperatureC: null,
        });
        const cover = offerFor(routes, 'under_cover');
        const bed = offerFor(routes, 'where_it_grows');
        const bothOpenToday =
          cover.blocked === null &&
          cover.opens === null &&
          bed.blocked === null &&
          bed.opens === null;
        expect(bothOpenToday, `${slug} on day ${String(step + 1)} of 2027`).toBe(false);
      }
    }
  });

  it('takes the shorter road where two sowings do start on one day', () => {
    // Held here rather than left uncovered, because the sweep above proves the
    // catalogue never reaches it and a total function still has to answer.
    const broccoli = record('broccoli');
    const oneDay: CropRecord = {
      ...broccoli,
      sowing: {
        ...broccoli.sowing,
        // The outdoor band pulled back onto 10 February, which is the day this
        // record's own tray already opens. Ten weeks before the median last
        // spring frost of 21 April, and the one thing being changed.
        sow_outdoor_weeks_relative_to_last_frost: { min: -10, max: -2 },
      },
    };
    const routes = startingRoutesFor({
      crop: oneDay,
      climate: MINNEAPOLIS,
      at: new Date('2027-01-10T00:00:00.000Z'),
      exposure: 'outdoor',
      soilTemperatureC: null,
    });
    const cover = offerFor(routes, 'under_cover');
    const bed = offerFor(routes, 'where_it_grows');
    expect(cover.opens?.getTime()).toBe(bed.opens?.getTime());
    expect(routes.recommended).toBe('where_it_grows');
    expect(routes.because).toEqual({ kind: 'fewer_steps' });
  });
});

describe('the route a crop chosen after every sowing shut is started on', () => {
  it('is the shorter road where the place can take both', () => {
    // Cantaloupe under glass is the case this exists for. Its record states both
    // ways of starting, its hardening-off figure is marked low so an open bed can
    // never carry the tray into the ground, and a bed under glass can: both
    // routes stand, both windows are behind 20 June, and the product recommends
    // nothing at all. Before 13 September 2026 the pick recorded no route, so
    // `plantings.raised_under_cover` was absent and neither sowing rule spoke.
    const routes = routesIn('greenhouse', 'cantaloupe', '2027-06-20');

    expect(routes.recommended).toBeNull();
    expect(blockOn(routes, 'under_cover')).toBe('window_has_shut');
    expect(blockOn(routes, 'where_it_grows')).toBe('window_has_shut');
    expect(insistedRouteFor(routes)).toBe('where_it_grows');
  });

  it('is the tray where the place is the one thing shutting the bed', () => {
    // A dwelling holds no final position, so the seed can only go into a tray.
    // The calendar shut the tray and the place shut the bed, and only the first
    // of those is an insistence the product can honour.
    const routes = routesIn('indoor', 'basil', '2027-06-20');

    expect(blockOn(routes, 'where_it_grows')).toBe('no_final_position_here');
    expect(insistedRouteFor(routes)).toBe('under_cover');
  });

  it('is nothing where the record rather than the calendar shut the route', () => {
    // Sweet pepper in an open bed, which is the refusal `grow-anyway.ts` makes
    // out loud: the record states no direct sowing and marks the figure the move
    // out of the tray rests on low, so there is no sowing to stand behind on any
    // day of any year. Naming a route here would be the product promising a plan
    // it has already said it cannot build.
    const routes = routesIn('outdoor', 'sweet-pepper', '2027-06-20');

    expect(blockOn(routes, 'under_cover')).toBe('never_reaches_the_ground');
    expect(blockOn(routes, 'where_it_grows')).toBe('not_a_way_this_crop_starts');
    expect(insistedRouteFor(routes)).toBeNull();
  });

  it('is nothing while the product can still plan a route of its own', () => {
    // There is nothing to insist on: the recommendation is what the pick records
    // and this answer is never reached.
    expect(insistedRouteFor(routesOn('radish', '2027-04-15'))).toBeNull();
  });

  it('is a route the record states and this place takes, on every crop and every day', () => {
    // The whole safety claim, swept rather than sampled: an answer here becomes
    // `plantings.raised_under_cover`, and a planting written onto a route the
    // record does not state or this place cannot take is one no sowing rule
    // would ever speak for.
    for (const exposure of ['outdoor', 'greenhouse', 'indoor'] as const) {
      for (const [slug, crop] of crops) {
        for (const day of ['2027-02-10', '2027-04-15', '2027-06-20', '2027-09-01']) {
          const routes = routesIn(exposure, slug, day);
          const insisted = insistedRouteFor(routes);
          if (insisted === null) continue;
          expect(offerFor(routes, insisted).blocked, `${slug} in a ${exposure} on ${day}`).toBe(
            'window_has_shut',
          );
          expect(crop.sowing.propagation_methods.length, slug).toBeGreaterThan(0);
        }
      }
    }
  });
});
