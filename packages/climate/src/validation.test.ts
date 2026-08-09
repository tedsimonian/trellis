import { type ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadClimateCells } from './store.js';
import {
  deriveFromRecording,
  publishedDayOfYear,
  VALIDATION_CASES,
  type PublishedFreezeNormals,
  type PublishedNormals,
} from './validation-cases.test-helper.js';

/**
 * Checks the frost derivation against the published NOAA and USDA figures.
 *
 * The rest of the climate suite checks that the derivation counts what it is
 * given. This one checks that what it counts is true, which is a different
 * question and the only one that catches a derivation skewed the same way
 * everywhere. Every frost-anchored date the task engine produces is an offset
 * from these two numbers, so a systematic error here moves every date in the
 * product and no self-referential test can see it.
 *
 * The seven locations, the published figures and the citations behind them are
 * in `validation-cases.test-helper.ts`, shared with the terrain guard's own
 * suite. The full comparison and the reasoning behind the tolerances are in
 * `docs/climate-validation.md`.
 */

// ---------------------------------------------------------------------------
// Tolerances
// ---------------------------------------------------------------------------

/**
 * How far the derived last spring frost may sit from the published normal
 * before the difference counts as a defect rather than as method, in days.
 *
 * Seven days. The two numbers are not the same measurement: a station
 * thermometer at one point against a roughly 9 km reanalysis grid cell, and a
 * distribution NOAA fits over 25 to 29 usable years against a nearest-rank
 * median over 30 counted ones. The natural yardstick is how much the thing
 * being estimated moves on its own. At Minneapolis the last frost falls
 * anywhere in a 29 day band between its 10th and 90th percentile, so one
 * standard deviation of the annual date is around eleven days. A grid-versus-
 * station gap well inside that cannot be called an error, because the
 * gardener's own last frost varies by more. Seven days is also the granularity
 * every extension service states sowing guidance at, and the same size as the
 * safety margin the derivation already applies deliberately in autumn.
 */
const SPRING_FROST_AGREEMENT_TOLERANCE_DAYS = 7;

/**
 * How far before the published ground-frost normal the derived first autumn
 * frost may sit, in days.
 *
 * Autumn is not checked against a single number, because "the first frost" has
 * two published definitions and the derivation deliberately sits between them.
 * NOAA states both: `ANN-TMIN-PRBFST-T32FP50` is the first air freeze at two
 * metres, and `ANN-TMIN-PRBFST-T36FP50` is the first occurrence at 2.2 C, which
 * is the published proxy for a frost on the ground under a clear still sky. The
 * derivation crosses at 1.5 C, between the two, and then subtracts a safety
 * margin.
 *
 * So the derived date has to land inside the window the published figures
 * themselves span. The late end is hard: never later than the air freeze,
 * because that would promise a gardener growing days the station never saw. The
 * early end carries this tolerance, the same seven days and for the same reason
 * as the spring one, and it is what stops the margin quietly growing until the
 * product throws away a month of season for safety.
 */
const AUTUMN_FROST_AGREEMENT_TOLERANCE_DAYS = 7;

/**
 * How far the derived mean annual extreme minimum may sit from the official
 * USDA figure, in degrees Fahrenheit.
 *
 * Five, which is one USDA half-zone and therefore the finest distinction the
 * published map itself makes. A reanalysis grid cannot see an urban heat island
 * or a cold hollow, so agreement to better than the map's own quantum is not
 * available and is not needed: `hardiness_zone` takes the official value
 * wherever one exists and the derived value is the fallback for the rest of the
 * world.
 */
const HARDINESS_AGREEMENT_TOLERANCE_F = 5;

/** Converts Celsius to Fahrenheit, which is the unit the USDA map is published in. */
function toFahrenheit(celsius: number): number {
  return celsius * (9 / 5) + 32;
}

// ---------------------------------------------------------------------------
// The judgement
// ---------------------------------------------------------------------------

/** Whether the derived frost dates sit where the published normals say they should. */
function frostDatesAgree(cell: ClimateCell, freeze: PublishedFreezeNormals): boolean {
  const lastSpring = cell.last_spring_frost.p50_day_of_year;
  const firstAutumn = cell.first_autumn_frost.p50_day_of_year;
  const springAgrees =
    Math.abs(lastSpring - publishedDayOfYear(freeze.lastSpringFreeze)) <=
    SPRING_FROST_AGREEMENT_TOLERANCE_DAYS;
  const insidePublishedWindow =
    firstAutumn >=
      publishedDayOfYear(freeze.firstAutumnGroundFrost) - AUTUMN_FROST_AGREEMENT_TOLERANCE_DAYS &&
    firstAutumn <= publishedDayOfYear(freeze.firstAutumnFreeze);
  const seasonIsConservative = cell.growing_season_days <= freeze.growingSeasonDays;
  return springAgrees && insidePublishedWindow && seasonIsConservative;
}

/** Whether the derived hardiness figure sits inside one half-zone of the official map. */
function hardinessAgrees(cell: ClimateCell, published: PublishedNormals): boolean {
  return (
    Math.abs(toFahrenheit(cell.mean_annual_extreme_min_c) - published.meanAnnualExtremeMinF) <=
    HARDINESS_AGREEMENT_TOLERANCE_F
  );
}

/** The whole verdict for one location, over whichever figures are comparable. */
function agreesWithPublished(cell: ClimateCell, published: PublishedNormals): boolean {
  const frostAgrees = published.freeze === null || frostDatesAgree(cell, published.freeze);
  return frostAgrees && hardinessAgrees(cell, published);
}

/** The three percentiles of a band as a tuple, so a whole band compares in one assertion. */
function bandOf(band: ClimateCell['last_spring_frost']): readonly [number, number, number] {
  return [band.p10_day_of_year, band.p50_day_of_year, band.p90_day_of_year];
}

// ---------------------------------------------------------------------------
// The tests
// ---------------------------------------------------------------------------

for (const { published, derived, agrees, note } of VALIDATION_CASES) {
  describe(`${published.stationName} (${published.climate})`, () => {
    it('derives the pinned frost bands, hardiness and season length', async () => {
      const cell = await deriveFromRecording(published);

      expect(bandOf(cell.last_spring_frost)).toEqual(derived.lastSpringFrost);
      expect(bandOf(cell.first_autumn_frost)).toEqual(derived.firstAutumnFrost);
      expect(cell.mean_annual_extreme_min_c).toBe(derived.meanAnnualExtremeMinC);
      expect(cell.derived_hardiness_zone).toBe(derived.derivedZone);
      expect(cell.growing_season_days).toBe(derived.growingSeasonDays);
    });

    const verdict = agrees ? 'agrees with' : 'is recorded as disagreeing with';
    it(`${verdict} the published normals${note === undefined ? '' : `: ${note}`}`, async () => {
      // A recorded disagreement without a stated cause is how a known defect
      // turns into an accepted one, so the note is required rather than
      // decorative.
      if (!agrees) expect(note).toBeDefined();

      // Judged on the derived cell rather than on the pinned table above, so a
      // change to the derivation is re-adjudicated here and not only caught as
      // a moved number.
      const cell = await deriveFromRecording(published);
      expect(agreesWithPublished(cell, published)).toBe(agrees);
    });
  });
}

/**
 * The cell key of the one climate cell the product ships, which is the garden
 * in `data/fixtures/minneapolis-raised-bed.yaml`.
 */
const SHIPPED_CELL_KEY = '44.98,-93.26';

describe('the committed Minneapolis climate cell', () => {
  it('holds the pinned values and agrees with the NOAA and USDA figures', async () => {
    // The shipped cell is derived at the city coordinate rather than at the
    // airport 11 km away, and over 1995-2024 rather than NOAA's 1991-2020.
    // Agreeing here as well is what shows the agreement above is a property of
    // the derivation and not an artefact of either choice.
    const cell = (await loadClimateCells()).get(SHIPPED_CELL_KEY);
    if (cell === undefined) throw new Error(`No climate cell for ${SHIPPED_CELL_KEY}.`);
    const minneapolis = VALIDATION_CASES[0]?.published;
    if (minneapolis?.stationId !== 'USW00014922') {
      throw new Error('The Minneapolis validation case must come first.');
    }

    expect(cell.last_spring_frost.p50_day_of_year).toBe(111); // 21 Apr
    // 14 October falls between the station's published ground-frost date of 6
    // October and its air-freeze date of 18 October, which is where a 1.5 C
    // crossing minus a safety margin belongs.
    expect(cell.first_autumn_frost.p50_day_of_year).toBe(287); // 14 Oct
    expect(cell.growing_season_days).toBe(176);
    expect(cell.hardiness_zone).toBe(minneapolis.zone);
    expect(cell.derived_hardiness_zone).toBe(minneapolis.zone);

    expect(agreesWithPublished(cell, minneapolis)).toBe(true);
  });
});
