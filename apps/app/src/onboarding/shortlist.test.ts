import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  defaultUnitPreferences,
  minutesAWeekOf,
  type ClimateCell,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistFor, struggleFor, type ShortlistInput, type SpaceFacts } from './shortlist';

/**
 * The one rule the whole shortlist rests on: purpose changes what, time changes
 * how many.
 *
 * The design system states it in a line and the plan makes it a requirement, so
 * it is proved here by changing one and holding the other. A test that changed
 * both at once would pass whichever way round the module had them.
 *
 * Every claim below holds the purpose at `trying_it`, because that is what both
 * callers pass. Setting up stopped asking the question on the captain's
 * playtest of 5 September 2026 and the Garden tab's add-a-plant flow stopped
 * reading the bed's stored answer on the playtest of 11 September, so the
 * narrowing is still the design system's published rule and this parameter is
 * the only place anything supplies it. `trying_it` excludes no category and
 * orders the easiest crop first, so what is proved here is the list every
 * surface in the product really draws;
 * `garden/a-stored-answer-no-longer-narrows-the-list.test.ts` is where the
 * caller's half of that is measured.
 */

const METRIC = defaultUnitPreferences('DE');

/** Every curated crop, which is the list the narrowing rule is given. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * A cell with a season of a stated length, and nothing else worth reading.
 *
 * The frost bands are what make the length real: the growing season is counted
 * between the median last spring frost and the median first autumn one, so a
 * cell stating a length its own bands contradict would let a test pass against
 * arithmetic the product never does.
 *
 * @param days - How long the growing season is.
 * @returns The cell.
 */
function seasonOf(days: number): ClimateCell {
  const spring = 60;
  return {
    cell_key: `test,${String(days)}`,
    latitude: 45,
    longitude: -93,
    hardiness_zone: '5a',
    zone_source: 'derived',
    mean_annual_extreme_min_c: -28.8,
    last_spring_frost: {
      p10_day_of_year: spring - 5,
      p50_day_of_year: spring,
      p90_day_of_year: spring + 5,
    },
    first_autumn_frost: {
      p10_day_of_year: spring + days - 5,
      p50_day_of_year: spring + days,
      p90_day_of_year: spring + days + 5,
    },
    growing_season_days: days,
    soil_temp_10c_day_of_year: spring,
    source_note: 'Inline test fixture.',
    computed_at: '2026-08-13T00:00:00.000Z',
  };
}

/**
 * A season long enough that no crop runs past it and none runs out of year.
 *
 * Three hundred days from the first of March, which puts the first autumn frost
 * at the end of December: every curated crop fits inside it and every one of
 * them can still be started on the second of January.
 */
const LONG_SEASON = seasonOf(300);

/**
 * A bed that rules nothing out.
 *
 * Deep, sunny and long-seasoned on purpose: the point of these tests is what
 * purpose and time do, and a fact that struggled a crop out would confound
 * both.
 */
const GENEROUS: SpaceFacts = {
  exposure: 'outdoor',
  containers: [{ kind: 'raised_bed', depthCm: 60 }],
  sunHours: 8,
  climate: LONG_SEASON,
  // Two days into the year, so nothing is ever narrowed out by the date here.
  // What the date narrows out is `out-of-season.test.ts`, which is about that
  // and holds this one still.
  today: new Date('2027-01-02T00:00:00.000Z'),
};

/** Whether this crop is one somebody grows to look at. */
function isOrnamental(crop: CropRecord): boolean {
  return crop.crop_category === 'flowering_annual' || crop.crop_category === 'ornamental';
}

/** Nothing in the catalogue but what a gardener would eat. */
const EDIBLE_ONLY: readonly CropRecord[] = CATALOGUE.filter((crop) => !isOrnamental(crop));

/** Nothing in the catalogue but what a gardener would look at. */
const ORNAMENTAL_ONLY: readonly CropRecord[] = CATALOGUE.filter(isOrnamental);

/**
 * The shortlist for one band, over the real catalogue.
 *
 * A band at the call sites rather than a figure, because every claim in this
 * file names the band it is made at; the crossing to minutes a week is made
 * once here, which is the grain the shortlist itself reads.
 */
function listFor(timeBudget: WeeklyTimeBudget, facts = GENEROUS, catalogue = CATALOGUE) {
  const input: ShortlistInput = {
    catalogue,
    facts,
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND[timeBudget]),
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  };
  return shortlistFor(input);
}

/** The slugs a shortlist offered, in the order it offered them. */
function offeredSlugs(timeBudget: WeeklyTimeBudget): readonly string[] {
  return listFor(timeBudget).offered.map((row) => row.crop.slug);
}

describe('time changes how many, and only how many', () => {
  // Every band the catalogue declares rather than three of them by name, which
  // is the shape `every-pick-sheet-label-fits-one-row.test.ts` already takes
  // over the same vocabulary. It named `ten_minutes`, `thirty_minutes` and
  // `hour_plus` until 5 September 2026, so the two the captain added that day
  // arrived with nothing measuring the figures `SHORTLIST_SIZE_CURVE` gives
  // them, and a sixth would arrive the same way.
  it('offers more crops at a wider band, holding the purpose still', () => {
    const lengths = WEEKLY_TIME_BUDGET_VALUES.map((band) => offeredSlugs(band).length);

    // Never narrower going up the catalogue's own order, and really wider across
    // the run: a table that gave every band one figure would pass the first
    // claim on its own and offer the same list to all five.
    expect(lengths).toStrictEqual([...lengths].sort((left, right) => left - right));
    expect(lengths.at(0)).toBeLessThan(Number(lengths.at(-1)));
  });

  it('offers the same crops in the same order, just fewer of them', () => {
    const widest = offeredSlugs('hour_plus');

    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      const offered = offeredSlugs(band);
      expect(offered).toStrictEqual(widest.slice(0, offered.length));
    }
  });

  it('never lets the band change what a crop is eligible for', () => {
    const ten = listFor('ten_minutes');
    const hour = listFor('hour_plus');
    expect(ten.fits.map((row) => row.crop.slug)).toStrictEqual(
      hour.fits.map((row) => row.crop.slug),
    );
    expect(ten.struggles.map((row) => row.crop.slug)).toStrictEqual(
      hour.struggles.map((row) => row.crop.slug),
    );
  });
});

describe('what setting up passes, which is trying_it', () => {
  /**
   * The offered list, in the order `orderFor('trying_it')` puts it: easiest
   * first, quickest to break the tie, the slug to settle the rest. Written out
   * here rather than imported, because what is being proved is that nothing
   * else is applied between what fits and what is offered.
   */
  function headOfWhatFits(list: ReturnType<typeof listFor>): readonly string[] {
    return list.fits
      .map((row) => row.crop)
      .toSorted((a, b) => {
        const ease = a.difficulty - b.difficulty;
        if (ease !== 0) return ease;
        const speed = a.sowing.days_to_maturity.max - b.sowing.days_to_maturity.max;
        return speed === 0 ? a.slug.localeCompare(b.slug) : speed;
      })
      .slice(0, list.size)
      .map((crop) => crop.slug);
  }

  it('offers the head of everything that fits, with no category taken out first', () => {
    // What `trying_it` means, measured rather than taken on trust: it is a real
    // answer that excludes nothing, so the whole of the narrowing setting up
    // applies is the band's own slice off the head of what fits. A bed answered
    // as being for food is offered nothing ornamental and a bed answered as
    // being for flowers is offered nothing else, and neither answer is asked
    // for while a bed is being set up.
    const list = listFor('hour_plus');
    expect(offeredSlugs('hour_plus')).toStrictEqual(headOfWhatFits(list));
  });

  it('offers something to a bed of flowers and to a bed of food alike', () => {
    // Two catalogues rather than two answers, because setting up asks nobody:
    // the crops are what differ and the answer the list reads is the same.
    expect(listFor('hour_plus', GENEROUS, EDIBLE_ONLY).offered.length).toBeGreaterThan(0);
    expect(listFor('hour_plus', GENEROUS, ORNAMENTAL_ONLY).offered.length).toBeGreaterThan(0);
  });

  it('holds the list length still whichever crops the catalogue holds', () => {
    // Every catalogue with enough in it offers the band's own number, whichever
    // crops those turn out to be.
    const edible = listFor('thirty_minutes', GENEROUS, EDIBLE_ONLY);
    const ornamental = listFor('thirty_minutes', GENEROUS, ORNAMENTAL_ONLY);
    expect(edible.size).toBe(ornamental.size);
    expect(edible.offered.length).toBe(ornamental.offered.length);
  });

  it('draws nothing rather than something wrong when the catalogue has none', () => {
    const nothing = listFor('hour_plus', GENEROUS, []);
    expect(nothing.offered).toStrictEqual([]);
    expect(nothing.offeredNothingBecause).toBe('nothing_curated');
  });

  /**
   * What neither flow can produce any more.
   *
   * An empty shortlist over a list of crops that grow here perfectly well was a
   * real state in setting up while the bed's stored answer was still asked for:
   * a bed answered as being for flowers, and a catalogue holding none. Neither
   * caller reaches it now, because `trying_it` excludes nothing, so a silent
   * shortlist really is a place nothing curated suits.
   *
   * The answer both callers pass is the whole of what holds it shut, and not
   * anything inside the module: a bed answered `flowers` over a catalogue of
   * edibles alone offers nothing while every one of them still sits on `fits`,
   * which `eligibleFor` in `shortlist.ts` records as one of the two wrong
   * answers a narrowing surface would get.
   */
  it('is silent only where nothing fits at all', () => {
    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      const list = listFor(band);
      if (list.offered.length === 0) expect(list.fits).toStrictEqual([]);
    }
    const nothing = listFor('hour_plus', GENEROUS, []);
    expect(nothing.fits).toStrictEqual([]);
  });
});

describe('what the bed itself rules out, which neither answer can change', () => {
  it('keeps a crop that needs more season than the place has off every list', () => {
    // A count of what is left rather than of the catalogue. `speakableIn` drops
    // a crop the product could build no sowing job for before the season is ever
    // read, so a claim pinned to `CATALOGUE.length` would be a claim about how
    // many records are curated. What matters is that nothing survives the season
    // check: every crop still drawn is on the struggles list and none of them is
    // offered. See `silenced-sowing.test.ts` for what is left out and why.
    const short = { ...GENEROUS, climate: seasonOf(30) };
    const list = listFor('hour_plus', short);

    expect(list.offered).toStrictEqual([]);
    expect(list.fits).toStrictEqual([]);
    expect(list.struggles.length).toBeGreaterThan(0);
  });

  it('names the constraint and both numbers', () => {
    const crop = CATALOGUE.find((record) => record.sowing.days_to_maturity.max > 30);
    if (crop === undefined) throw new Error('No curated crop takes longer than 30 days.');
    const struggle = struggleFor(
      crop,
      { ...GENEROUS, climate: seasonOf(30) },
      (centimetres) => `${String(centimetres)} cm`,
      'a raised bed',
    );
    expect(struggle?.reason).toContain(String(crop.sowing.days_to_maturity.max));
    expect(struggle?.reason).toContain('you have 30');
  });

  it('turns a shallow container into a depth struggle, in the gardener own units', () => {
    const list = listFor('hour_plus', {
      ...GENEROUS,
      containers: [{ kind: 'raised_bed', depthCm: 5 }],
    });
    const shallow = list.struggles.filter((row) => row.struggle?.kind === 'not_deep_enough');
    expect(shallow.length).toBeGreaterThan(0);
    expect(shallow[0]?.reason).toContain('5 cm');
  });
});

describe('the reason on a row', () => {
  it('never says the same distinguishing thing twice on one list', () => {
    // The first sentence and not the whole reason. A row whose sowing has not
    // opened carries a second sentence naming the day, and that day differs per
    // crop, so reading the whole caption would make two rows carrying one clause
    // look distinct and this claim would stop biting.
    const clauses = listFor('hour_plus')
      .offered.map((row) => row.reason.split('. ')[0]?.split(', and ')[1])
      .filter((clause) => clause !== undefined);
    expect(clauses.length).toBeGreaterThan(1);
    expect(new Set(clauses).size).toBe(clauses.length);
  });

  it('carries the maturity clause on a crop that was left off', () => {
    const list = listFor('ten_minutes');
    const left = list.fits.find(
      (row) => !list.offered.some((on) => on.crop.slug === row.crop.slug),
    );
    expect(left?.reason).toMatch(/^(Ready in \d|\d+ to \d+ days after|[A-Z][a-z]+ weeks)/u);
  });

  it('writes the depth in the units it was handed', () => {
    const metricList = shortlistFor({
      catalogue: CATALOGUE,
      purpose: 'trying_it',
      facts: { ...GENEROUS, containers: [{ kind: 'raised_bed', depthCm: 5 }] },
      minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
      depthOf: (centimetres) => `${String(centimetres)} cm`,
      containerName: 'a raised bed',
    });
    expect(METRIC.length).toBe('metric');
    expect(metricList.struggles.some((row) => row.reason.includes(' cm'))).toBe(true);
  });
});
