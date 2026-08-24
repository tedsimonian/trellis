import { SOIL_TEMPERATURE_GATE_C, formatMeasurement, type ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { IMPERIAL, METRIC } from '../day/season.test-helper';
import { measured, type TableFigure } from '../figures';
import {
  COLDEST_NIGHT,
  EARLIER_THAN_THAT,
  FIRST_FROST,
  GROWING_SEASON,
  LAST_FROST,
  LATER_THAN_THAT,
  ZONE_FROM,
  seasonDaysFigure,
  soilWarmEnoughLine,
  zoneLine,
} from './copy';
import { cityOf, type AccountCity } from './city';
import { placeDetail } from './place';

/**
 * What the city screen states, held to the climate cell behind it.
 *
 * The screen exists to answer "says who?" about two figures the You tab already
 * shows, so the thing worth proving is that every line of it is a field of the
 * cell. Nothing here checks a colour or a step; `place-screen.test.tsx` does
 * that.
 */

/** A day in a common year, so a day number and a calendar date line up plainly. */
const TODAY = '2027-06-15';

/** How many beds the foot sentence counts, which no figure on the screen reads. */
const ONE_BED = 1;

/**
 * The city a new bed is planned against, with a cell of this shape.
 *
 * The seeded season's own place, because nothing here reads the label.
 *
 * @param cell - Whatever the cell should say.
 * @param warning - What the terrain guard said, or null.
 * @returns The city.
 */
function cityWith(cell: Partial<ClimateCell>, warning: string | null = null): AccountCity {
  const seeded = cityOf(loadSeason(), null);
  return { ...seeded, climate: { ...seeded.climate, ...cell }, climateWarning: warning };
}

describe('the place a garden is in', () => {
  it('names the city off the account rather than off the climate cell', () => {
    const season = loadSeason();

    expect(placeDetail(cityOf(season, null), TODAY, METRIC, ONE_BED).where).toBe(
      season.spaces[0].location.label,
    );
  });

  it('states the zone in the words the You tab already states it in', () => {
    const detail = placeDetail(cityWith({ hardiness_zone: '8b' }), TODAY, METRIC, ONE_BED);

    expect(detail.zone).toBe(zoneLine('8b'));
  });

  it.each(['usda_phzm', 'nrcan', 'derived'] as const)(
    'says which map named the zone, for a cell whose source is %s',
    (source) => {
      const detail = placeDetail(cityWith({ zone_source: source }), TODAY, METRIC, ONE_BED);

      expect(detail.zoneFrom).toBe(ZONE_FROM[source]);
    },
  );
});

/**
 * What one row answers, which on this screen is one measured run and no words.
 *
 * @param row - The row, or nothing where the screen drew none.
 * @returns The answer, or the empty string where the row states none.
 */
function answerOf(row: TableFigure | undefined): string {
  return row?.answer.map((run) => run.text).join('') ?? '';
}

describe('the figures', () => {
  it('opens on the temperature the zone is read off, in the gardener’s own scale', () => {
    const cell = { mean_annual_extreme_min_c: -28.8 };

    expect(placeDetail(cityWith(cell), TODAY, METRIC, ONE_BED).figures[0]).toEqual({
      name: COLDEST_NIGHT,
      answer: [measured(formatMeasurement({ value: -28.8, unit: 'C' }, METRIC))],
    });
    expect(placeDetail(cityWith(cell), TODAY, IMPERIAL, ONE_BED).figures[0]).toEqual({
      name: COLDEST_NIGHT,
      answer: [measured(formatMeasurement({ value: -28.8, unit: 'C' }, IMPERIAL))],
    });
  });

  it('states each band’s median and the end that costs a plant, and not the other end', () => {
    // Spring runs early to late, so its ninetieth percentile is the frost a
    // gardener plants against and its tenth is of no use to anybody. Autumn is
    // the other way round.
    const detail = placeDetail(
      cityWith({
        last_spring_frost: { p10_day_of_year: 90, p50_day_of_year: 100, p90_day_of_year: 110 },
        first_autumn_frost: { p10_day_of_year: 280, p50_day_of_year: 290, p90_day_of_year: 300 },
      }),
      TODAY,
      METRIC,
      ONE_BED,
    );
    const questions = detail.figures.map((row) => row.name);

    expect(questions).toContain(LAST_FROST);
    expect(questions).toContain(LATER_THAN_THAT);
    expect(questions).toContain(FIRST_FROST);
    expect(questions).toContain(EARLIER_THAN_THAT);
    expect(detail.figures.filter((row) => answerOf(row) === '31 March')).toHaveLength(0);
  });

  it('places a percentile into the year being lived through, so a leap year moves it', () => {
    const cell = {
      last_spring_frost: { p10_day_of_year: 60, p50_day_of_year: 60, p90_day_of_year: 60 },
    };
    const figureOn = (today: string): string =>
      answerOf(
        placeDetail(cityWith(cell), today, METRIC, ONE_BED).figures.find(
          (row) => row.name === LAST_FROST,
        ),
      );

    expect(figureOn('2027-06-15')).toBe('1 March');
    expect(figureOn('2028-06-15')).toBe('29 February');
  });

  it('states the season as the number of days the cell carries', () => {
    const detail = placeDetail(cityWith({ growing_season_days: 176 }), TODAY, METRIC, ONE_BED);

    expect(detail.figures).toContainEqual({
      name: GROWING_SEASON,
      answer: [measured(seasonDaysFigure(176))],
    });
  });

  it('names the soil gate in the gardener’s own scale', () => {
    const detail = placeDetail(
      cityWith({ soil_temp_10c_day_of_year: 100 }),
      TODAY,
      IMPERIAL,
      ONE_BED,
    );
    const gate = formatMeasurement({ value: SOIL_TEMPERATURE_GATE_C, unit: 'C' }, IMPERIAL);

    expect(detail.figures).toContainEqual({
      name: soilWarmEnoughLine(gate),
      answer: [measured('10 April')],
    });
  });

  it('leaves the soil out rather than guessing at it, where the cell has no gate', () => {
    const detail = placeDetail(
      cityWith({ soil_temp_10c_day_of_year: null }),
      TODAY,
      METRIC,
      ONE_BED,
    );
    const gate = formatMeasurement({ value: SOIL_TEMPERATURE_GATE_C, unit: 'C' }, METRIC);

    expect(detail.figures.map((row) => row.name)).not.toContain(soilWarmEnoughLine(gate));
  });
});

describe('where the numbers came from', () => {
  it('carries the derivation’s own note, so the figures can be checked against it', () => {
    const detail = placeDetail(
      cityWith({ source_note: 'Counted at 44.98,-93.26.' }),
      TODAY,
      METRIC,
      ONE_BED,
    );

    expect(detail.sourceNote).toContain('Counted at 44.98,-93.26.');
  });

  it('says how many years were counted, from the constant the archive window uses', () => {
    const detail = placeDetail(cityOf(loadSeason(), null), TODAY, METRIC, ONE_BED);

    expect(detail.sourceNote).toContain('30 years');
  });

  it('carries the terrain guard’s warning where there is one, and nothing where there is not', () => {
    const guarded = 'Frost dates here are less certain than usual.';

    expect(placeDetail(cityWith({}, guarded), TODAY, METRIC, ONE_BED).warning).toBe(guarded);
    expect(placeDetail(cityWith({}), TODAY, METRIC, ONE_BED).warning).toBeNull();
  });
});
