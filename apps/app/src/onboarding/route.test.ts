import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { dayAndMonth, windowDateOf } from '../day/calendar';
import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import type { StartingAnswer } from './answers';
import {
  BOTH_START_ON_THE_SAME_DAY,
  iWouldStartIt,
  NO_SOWING_LEFT_AT_ALL,
  noSowingLeftAfter,
  STARTING_ROUTE_LABEL,
  STARTING_ROUTE_REFUSED,
  THE_GROUND_IS_NOT_WARM_ENOUGH_YET,
  THE_ONLY_SOWING_IT_TAKES,
} from './copy';
import {
  beginningFor,
  routeAsk,
  routeChosen,
  routeFor,
  routesAfterPicks,
  routesFor,
  routesToAsk,
  type RouteJudgement,
} from './route';

/**
 * How a crop is started, as the app composes it.
 *
 * The judgement itself is `packages/task-engine/src/starting.test.ts`, which
 * ties every window and every refusal to the curated records. What is under test
 * here is the half that reaches a gardener: that the sentence over the question
 * is built from all three of the crop record, the climate cell and the forecast,
 * that a crop with one route is never asked about, and that the answer written
 * onto the planting is the one they pressed.
 *
 * The acceptance the captain set is the three inputs, so each has a case that
 * moves exactly one of them and holds the other two still. A composition that
 * ignored any one of them would pass the other two and fail its own.
 */

/** Every curated record, which is what a real garden is narrowed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The cell the seeded garden is planned against, after the terrain guard. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/**
 * The same cell with its spring frost pulled a month earlier.
 *
 * The three percentiles moved back by thirty days and nothing else touched, so
 * a difference between the two is the cell and can be nothing else. It is the
 * same fixture the engine's own test uses, for the same reason.
 */
const EARLIER_SPRING: ClimateCell = {
  ...MINNEAPOLIS,
  last_spring_frost: { p10_day_of_year: 69, p50_day_of_year: 81, p90_day_of_year: 93 },
  cell_key: '44.98,-93.26 with an earlier spring',
  source_note: 'The Minneapolis cell with its spring frost moved back thirty days.',
};

/** One curated record, by slug. */
function record(slug: string): CropRecord {
  const found = CROP_CATALOGUE[slug];
  if (found === undefined) throw new Error(`No curated record for ${slug}.`);
  return found;
}

/** A judgement for an open bed on one day, with whatever the ground is doing. */
function outdoorsOn(
  day: string,
  soilTemperatureC: number | null = null,
  climate: ClimateCell = MINNEAPOLIS,
): RouteJudgement {
  return { climate, exposure: 'outdoor', at: new Date(`${day}T00:00:00.000Z`), soilTemperatureC };
}

/** The question one crop is asked, on a day, in a place. */
function askedAbout(slug: string, judgement: RouteJudgement) {
  const routes = routesFor(record(slug), judgement);
  const { recommended } = routes;
  if (recommended === null) throw new Error(`Nothing is recommended for ${slug}.`);
  const answer: StartingAnswer = { slug, route: recommended, asked: true };
  const asked = routeAsk(answer, CATALOGUE, judgement);
  if (asked === null) throw new Error(`No question was drawn for ${slug}.`);
  return asked;
}

describe('the recommendation, said before the question', () => {
  it('names the route it would take and why, in that order', () => {
    // Basil in January: the tray opens on 22 March and the bed not until 3 May.
    const asked = askedAbout('basil', outdoorsOn('2027-01-10'));
    expect(asked.body.startsWith(iWouldStartIt('under_cover'))).toBe(true);
    expect(asked.body).toContain('22 Mar');
    expect(asked.body).toContain('3 May');
    expect(asked.standing).toBe('under_cover');
  });

  it('asks the question about the crop, in the gardener own words', () => {
    expect(askedAbout('cherry-tomato', outdoorsOn('2027-01-10')).title).toContain('cherry tomato');
  });

  it('says the only sowing a crop takes, where there is only the one', () => {
    expect(askedAbout('beetroot', outdoorsOn('2027-04-15')).body).toContain(
      THE_ONLY_SOWING_IT_TAKES,
    );
  });

  it('names the day the last sowing shut, where the plants are all that is left', () => {
    const asked = askedAbout('cabbage', outdoorsOn('2027-06-15'));
    expect(asked.standing).toBe('bought_plants');
    // The day comes off the cell rather than out of a sentence, so it is read
    // back the same way the body writes it rather than typed in twice.
    const shut = routesFor(record('cabbage'), outdoorsOn('2027-06-15')).because;
    if (shut?.kind !== 'no_sowing_left' || shut.on === null) throw new Error('the reason moved');
    expect(asked.body).toContain(noSowingLeftAfter(dayAndMonth(windowDateOf(shut.on))));
    // And that day really is the seeded Minneapolis cell's own, measured
    // 25 August 2026, so a cell that moves fails here rather than passing on
    // both sides of its own arithmetic.
    expect(asked.body).toContain('7 June');
    expect(asked.body).not.toContain(NO_SOWING_LEFT_AT_ALL);
  });

  it('closes with the line that says the gardener may take any of them', () => {
    const asked = askedAbout('basil', outdoorsOn('2027-01-10'));
    expect(asked.note).toContain('Whichever you pick');
  });
});

describe('the three things the recommendation reads', () => {
  it('reads the crop record, so two crops on one day answer differently', () => {
    const day = outdoorsOn('2027-01-10');
    expect(routesFor(record('basil'), day).recommended).toBe('under_cover');
    expect(routesFor(record('radish'), day).recommended).toBe('where_it_grows');
  });

  it('reads the record rather than the crop name, so a curated change moves it', () => {
    const day = outdoorsOn('2027-04-15');
    const basil = record('basil');
    expect(routesFor(basil, day).recommended).toBe('where_it_grows');
    // The same crop with the sowing it publishes for an open bed taken away.
    // Nothing about the place or the day moved, so a composition that ignored
    // the record would answer the same thing twice.
    const trayOnly: CropRecord = {
      ...basil,
      sowing: {
        ...basil.sowing,
        propagation_methods: basil.sowing.propagation_methods.filter(
          (method) => method !== 'direct_sow',
        ),
      },
    };
    expect(routesFor(trayOnly, day).recommended).toBe('bought_plants');
  });

  it('reads the climate cell, so one crop on one day answers by place', () => {
    const here = routesFor(record('basil'), outdoorsOn('2027-03-20'));
    const warmer = routesFor(record('basil'), outdoorsOn('2027-03-20', null, EARLIER_SPRING));
    expect(here.recommended).toBe('under_cover');
    // Thirty days earlier a spring and the tray has already shut behind them.
    expect(warmer.recommended).toBe('where_it_grows');
  });

  it('reads the forecast, so today ground changes what the question says', () => {
    // Cantaloupe publishes 18.3 C, and its outdoor window is three days wide.
    const cold = askedAbout('cantaloupe', outdoorsOn('2027-05-04', 10));
    const warm = askedAbout('cantaloupe', outdoorsOn('2027-05-04', 19));
    expect(cold.body).toContain(THE_GROUND_IS_NOT_WARM_ENOUGH_YET);
    expect(warm.body).not.toContain(THE_GROUND_IS_NOT_WARM_ENOUGH_YET);
  });

  it('says nothing about the ground where nothing has measured it', () => {
    // Which is setting up, where there is no forecast until the garden exists.
    const unread = askedAbout('cantaloupe', outdoorsOn('2027-05-04', null));
    expect(unread.body).not.toContain(THE_GROUND_IS_NOT_WARM_ENOUGH_YET);
  });
});

describe('a route the product could not plan', () => {
  it('is a statement carrying its own reason, and never a control', () => {
    const asked = askedAbout('radish', outdoorsOn('2027-04-15'));
    expect(asked.choices.map((choice) => choice.route)).toEqual(['where_it_grows']);
    const refused = asked.refused.map((one) => one.route);
    expect(refused).toEqual(['under_cover', 'bought_plants']);
    expect(asked.refused[0]?.reason).toBe(STARTING_ROUTE_REFUSED.not_a_way_this_crop_starts);
    expect(asked.refused[1]?.reason).toBe(STARTING_ROUTE_REFUSED.no_plants_to_buy);
  });

  it('names what it is and what it would have meant, because it cannot be read from', () => {
    const asked = askedAbout('radish', outdoorsOn('2027-04-15'));
    expect(asked.refused[0]?.label).toBe(STARTING_ROUTE_LABEL.under_cover);
    expect(asked.refused[0]?.meaning.length).toBeGreaterThan(0);
  });
});

describe('which crops the gardener is asked about', () => {
  const JANUARY = outdoorsOn('2027-01-10');

  it('asks about a crop with more than one route and never about a radish', () => {
    const routes = routesAfterPicks({
      held: [],
      picks: ['basil', 'radish'],
      catalogue: CATALOGUE,
      judgement: JANUARY,
    });
    expect(routes.map((answer) => answer.slug)).toEqual(['basil', 'radish']);
    expect(routesToAsk(routes).map((answer) => answer.slug)).toEqual(['basil']);
  });

  it('gives every pick a settled route, asked about or not', () => {
    const routes = routesAfterPicks({
      held: [],
      picks: ['basil', 'radish'],
      catalogue: CATALOGUE,
      judgement: JANUARY,
    });
    expect(routeFor(routes, 'basil')).toBe('under_cover');
    expect(routeFor(routes, 'radish')).toBe('where_it_grows');
  });

  it('has nothing at all to say about a crop it can plan no route for', () => {
    // A sweet pepper in an open Minneapolis bed: it never reaches the ground
    // from a tray, it is not sown where it grows, and the two figures a bought
    // plant is dated from are not published.
    expect(routesFor(record('sweet-pepper'), JANUARY).recommended).toBeNull();
    expect(
      routesAfterPicks({
        held: [],
        picks: ['sweet-pepper'],
        catalogue: CATALOGUE,
        judgement: JANUARY,
      }),
    ).toEqual([]);
  });

  it('keeps an answer the gardener gave when the ticks move around it', () => {
    const first = routesAfterPicks({
      held: [],
      picks: ['basil'],
      catalogue: CATALOGUE,
      judgement: JANUARY,
    });
    const answered = routeChosen(first, 'basil', 'bought_plants');
    const after = routesAfterPicks({
      held: answered,
      picks: ['basil', 'radish'],
      catalogue: CATALOGUE,
      judgement: JANUARY,
    });
    expect(routeFor(after, 'basil')).toBe('bought_plants');
  });

  it('takes the answer away with the crop, so unticking really unticks', () => {
    const answered = routeChosen(
      routesAfterPicks({ held: [], picks: ['basil'], catalogue: CATALOGUE, judgement: JANUARY }),
      'basil',
      'bought_plants',
    );
    const dropped = routesAfterPicks({
      held: answered,
      picks: [],
      catalogue: CATALOGUE,
      judgement: JANUARY,
    });
    expect(dropped).toEqual([]);
    expect(routeFor(dropped, 'basil')).toBeNull();
  });

  it('says nothing at all before there is a place to judge against', () => {
    expect(
      routesAfterPicks({ held: [], picks: ['basil'], catalogue: CATALOGUE, judgement: null }),
    ).toEqual([]);
  });

  it('draws no question for a crop no curated record answers to', () => {
    const answer: StartingAnswer = { slug: 'dragonfruit', route: 'under_cover', asked: true };
    expect(routeAsk(answer, CATALOGUE, JANUARY)).toBeNull();
  });
});

describe('what a chosen route writes onto the planting', () => {
  it('is the two columns that already exist, and no third thing', () => {
    expect(beginningFor('under_cover')).toEqual({ source: 'seed', raisedUnderCover: true });
    expect(beginningFor('where_it_grows')).toEqual({ source: 'seed', raisedUnderCover: false });
    expect(beginningFor('bought_plants')).toEqual({ source: 'seedling', raisedUnderCover: true });
  });

  it('tells the two seed routes apart, which is the whole of what was missing', () => {
    // Sixteen curated records name both sowing routes. Before this the two were
    // one answer and whichever sowing job was answered first settled it.
    expect(beginningFor('under_cover').raisedUnderCover).not.toBe(
      beginningFor('where_it_grows').raisedUnderCover,
    );
  });
});

describe('the reason a recommendation gives', () => {
  it('is one of the four the engine publishes, on every crop and every season', () => {
    const said = new Set<string>();
    for (const day of ['2027-01-10', '2027-04-15', '2027-06-15', '2027-09-01']) {
      const judgement = outdoorsOn(day);
      for (const crop of CATALOGUE) {
        const routes = routesFor(crop, judgement);
        if (routes.recommended === null) continue;
        const answer: StartingAnswer = { slug: crop.slug, route: routes.recommended, asked: true };
        const asked = routeAsk(answer, CATALOGUE, judgement);
        if (asked === null) throw new Error(`No question for ${crop.slug}.`);
        // The recommendation is stated in every one of them, which is what
        // makes "the product recommends before it asks" a property.
        expect(asked.body.startsWith(iWouldStartIt(routes.recommended))).toBe(true);
        said.add(routes.because?.kind ?? 'none');
      }
    }
    expect(said.has('none')).toBe(false);
  });

  it('says the shorter road where two routes start on the same day', () => {
    // No crop and no day in the Minneapolis year reaches it, which the engine's
    // own sweep proves, so it is held here rather than left unstated.
    expect(BOTH_START_ON_THE_SAME_DAY.length).toBeGreaterThan(0);
  });
});
