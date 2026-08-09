import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { CLIMATE_VALIDATION_FIXTURE_DIR } from '@trellis/config';
import {
  addDays,
  dayOfYear,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { deriveClimateCell, type ArchiveDay } from './derive.js';
import { loadClimateCells } from './store.js';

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
 * The full comparison, the sources and the reasoning behind the tolerances are
 * in `docs/climate-validation.md`.
 */

// ---------------------------------------------------------------------------
// Tolerances
// ---------------------------------------------------------------------------

/**
 * A reference year with no leap day, used to place a published month and day
 * on the same day-of-year scale the derivation counts on.
 *
 * NOAA publishes a freeze normal as a month and a day with no year. The
 * derivation's sample mixes leap and non-leap years, so any single convention
 * carries up to one day of slop against roughly a quarter of the sample. A
 * non-leap year is the closest single convention available and the residual is
 * far inside the tolerances below.
 */
const NON_LEAP_REFERENCE_YEAR = 2019;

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

/** Places a published `MM-DD` on the derivation's day-of-year scale. */
function publishedDayOfYear(monthAndDay: string): number {
  return dayOfYear(parseIsoDate(`${NON_LEAP_REFERENCE_YEAR}-${monthAndDay}`));
}

// ---------------------------------------------------------------------------
// The published figures
// ---------------------------------------------------------------------------

/**
 * The NOAA freeze normals for one station, as `MM-DD` and days.
 *
 * All from the 1991-2020 Annual/Seasonal product: `ANN-TMIN-PRBLST-T32FP50`,
 * `ANN-TMIN-PRBFST-T32FP50`, `ANN-TMIN-PRBFST-T36FP50` and
 * `ANN-TMIN-PRBGSL-T32FP50`, each the 50 % probability level.
 */
interface PublishedFreezeNormals {
  /** Last spring occurrence of a daily minimum at or below 32 F. */
  readonly lastSpringFreeze: string;
  /** First autumn occurrence at or below 32 F, the air freeze at two metres. */
  readonly firstAutumnFreeze: string;
  /** First autumn occurrence at or below 36 F, the published ground-frost proxy. */
  readonly firstAutumnGroundFrost: string;
  /** Growing season length in days. */
  readonly growingSeasonDays: number;
}

/**
 * What the authoritative published sources say about one location.
 *
 * Sources, retrieved 2026-08-09:
 *
 * - Frost dates: NOAA NCEI U.S. Climate Normals, 1991-2020, Annual/Seasonal
 *   product, per-station access files at
 *   `https://www.ncei.noaa.gov/data/normals-annualseasonal/1991-2020/access/<station>.csv`.
 * - Hardiness: USDA Plant Hardiness Zone Map 2023, prepared by the PRISM Group
 *   at Oregon State University, CONUS 30 arc-second grid of the 1991-2020 mean
 *   annual extreme minimum temperature in degrees Fahrenheit, from
 *   `https://prism.oregonstate.edu/phzm/data/2023/phzm_us_grid_2023.zip`,
 *   sampled at the station coordinate. Cross-checked against the same release's
 *   ZIP code listing, `phzm_us_zipcode_2023.csv`.
 */
interface PublishedNormals {
  /** The NOAA GHCN-Daily station identifier the figures are published against. */
  readonly stationId: string;
  /** The station name as NOAA spells it, so the row can be found again. */
  readonly stationName: string;
  /** What kind of climate this location is here to represent. */
  readonly climate: string;
  /**
   * The freeze normals, or null where NOAA's own figures are an extrapolation
   * rather than a summary of what happened and cannot be compared with.
   */
  readonly freeze: PublishedFreezeNormals | null;
  /** The PHZM 2023 grid value at the station coordinate, in degrees Fahrenheit. */
  readonly meanAnnualExtremeMinF: number;
  /** The half-zone that figure falls in on the published map. */
  readonly zone: string;
}

/** What the derivation produces from the committed recording, pinned exactly. */
interface DerivedExpectation {
  /** Last spring frost p10, p50, p90 as days of year. */
  readonly lastSpringFrost: readonly [number, number, number];
  /** First autumn frost p10, p50, p90 as days of year, safety margin already applied. */
  readonly firstAutumnFrost: readonly [number, number, number];
  readonly meanAnnualExtremeMinC: number;
  readonly derivedZone: string;
  readonly growingSeasonDays: number;
}

interface ValidationCase {
  readonly published: PublishedNormals;
  readonly derived: DerivedExpectation;
  /** Whether the derivation agrees with the published figures inside tolerance. */
  readonly agrees: boolean;
  /** Why, for the cases that do not, and for the case that cannot be compared. */
  readonly note?: string;
}

/**
 * The comparison set.
 *
 * Seven locations chosen to be unlike each other rather than convenient: from
 * 3 m to 2135 m of elevation, from a 115 day growing season to a year-round
 * one, and across five USDA zones. Minneapolis is here because it is the
 * location the product's own example garden sits in.
 */
const VALIDATION_CASES: readonly ValidationCase[] = [
  {
    published: {
      stationId: 'USW00014922',
      stationName: 'MINNEAPOLIS/ST PAUL AP, MN US',
      climate: 'cold continental interior',
      freeze: {
        lastSpringFreeze: '04-23',
        firstAutumnFreeze: '10-18',
        firstAutumnGroundFrost: '10-06',
        growingSeasonDays: 176,
      },
      meanAnnualExtremeMinF: -17.03,
      zone: '5a',
    },
    derived: {
      lastSpringFrost: [99, 111, 123], // 09 Apr, 21 Apr, 03 May
      firstAutumnFrost: [273, 286, 297], // 30 Sep, 13 Oct, 24 Oct
      meanAnnualExtremeMinC: -28.8,
      derivedZone: '5a',
      growingSeasonDays: 175,
    },
    agrees: true,
  },
  {
    published: {
      stationId: 'USW00003017',
      stationName: 'DENVER INTL AP, CO US',
      climate: 'semi-arid high plains, 1650 m',
      freeze: {
        lastSpringFreeze: '05-05',
        firstAutumnFreeze: '10-09',
        firstAutumnGroundFrost: '10-01',
        growingSeasonDays: 156,
      },
      meanAnnualExtremeMinF: -9.15,
      zone: '6a',
    },
    derived: {
      lastSpringFrost: [109, 121, 134], // 19 Apr, 01 May, 14 May
      firstAutumnFrost: [249, 274, 287], // 06 Sep, 01 Oct, 14 Oct
      meanAnnualExtremeMinC: -23.8,
      derivedZone: '5b',
      growingSeasonDays: 153,
    },
    agrees: true,
    note: 'Half a zone cold, which is the documented behaviour of a grid that cannot see a city.',
  },
  {
    published: {
      stationId: 'USW00013874',
      stationName: 'ATLANTA HARTSFIELD INTL AP, GA US',
      climate: 'humid subtropical',
      freeze: {
        lastSpringFreeze: '03-15',
        firstAutumnFreeze: '11-20',
        firstAutumnGroundFrost: '11-07',
        growingSeasonDays: 252,
      },
      meanAnnualExtremeMinF: 15.55,
      zone: '8b',
    },
    derived: {
      lastSpringFrost: [48, 75, 93], // 17 Feb, 16 Mar, 03 Apr
      firstAutumnFrost: [294, 309, 324], // 21 Oct, 05 Nov, 20 Nov
      meanAnnualExtremeMinC: -8.1,
      derivedZone: '8b',
      growingSeasonDays: 234,
    },
    agrees: true,
  },
  {
    published: {
      stationId: 'USW00014739',
      stationName: 'BOSTON LOGAN INTL AP, MA US',
      climate: 'coastal north-east, sea level',
      freeze: {
        lastSpringFreeze: '04-04',
        firstAutumnFreeze: '11-09',
        firstAutumnGroundFrost: '10-29',
        growingSeasonDays: 218,
      },
      meanAnnualExtremeMinF: 2.07,
      zone: '7a',
    },
    derived: {
      lastSpringFrost: [84, 97, 101], // 25 Mar, 07 Apr, 11 Apr
      firstAutumnFrost: [290, 301, 309], // 17 Oct, 28 Oct, 05 Nov
      meanAnnualExtremeMinC: -17.2,
      derivedZone: '7a',
      growingSeasonDays: 204,
    },
    agrees: true,
  },
  {
    published: {
      stationId: 'USW00024229',
      stationName: 'PORTLAND INTL AP, OR US',
      climate: 'marine west coast',
      freeze: {
        lastSpringFreeze: '03-13',
        firstAutumnFreeze: '11-19',
        firstAutumnGroundFrost: '11-02',
        growingSeasonDays: 247,
      },
      meanAnnualExtremeMinF: 20.77,
      zone: '9a',
    },
    derived: {
      lastSpringFrost: [53, 77, 103], // 22 Feb, 18 Mar, 13 Apr
      firstAutumnFrost: [292, 305, 325], // 19 Oct, 01 Nov, 21 Nov
      meanAnnualExtremeMinC: -6.3,
      derivedZone: '9a',
      growingSeasonDays: 228,
    },
    agrees: true,
  },
  {
    published: {
      stationId: 'USW00003103',
      stationName: 'FLAGSTAFF PULLIAM AP, AZ US',
      climate: 'mountain, 2135 m',
      freeze: {
        lastSpringFreeze: '06-04',
        firstAutumnFreeze: '09-28',
        firstAutumnGroundFrost: '09-19',
        growingSeasonDays: 115,
      },
      meanAnnualExtremeMinF: -7.67,
      zone: '6a',
    },
    derived: {
      lastSpringFrost: [106, 121, 135], // 16 Apr, 01 May, 15 May
      firstAutumnFrost: [273, 288, 309], // 30 Sep, 15 Oct, 05 Nov
      meanAnnualExtremeMinC: -16.1,
      derivedZone: '7a',
      growingSeasonDays: 167,
    },
    agrees: false,
    note:
      'The reanalysis nights are 5.1 C warmer than the station, so the derived season is 52 days ' +
      'too long and the autumn frost 17 days too late, which is the unsafe direction. ERA5-Land ' +
      'cannot resolve nocturnal radiative cooling in high, dry, calm terrain.',
  },
  {
    published: {
      stationId: 'USW00023183',
      stationName: 'PHOENIX SKY HARBOR INTL AP, AZ US',
      climate: 'hot desert, frost in fewer than one year in five',
      // NOAA publishes freeze normals here, but `ANN-TMIN-PRBOCC-LSTH032` says a
      // freeze occurs in only 17.5 % of years and the first-autumn normal falls
      // in January of the following year. Both are an extrapolation from a
      // handful of events, and neither can be placed on a day-of-year scale that
      // a January date and an October date share.
      freeze: null,
      meanAnnualExtremeMinF: 30.97,
      zone: '10a',
    },
    derived: {
      lastSpringFrost: [9, 31, 55], // 09 Jan, 31 Jan, 24 Feb
      firstAutumnFrost: [321, 333, 349], // 17 Nov, 29 Nov, 15 Dec
      meanAnnualExtremeMinC: -1.5,
      derivedZone: '9b',
      growingSeasonDays: 302,
    },
    agrees: true,
    note:
      'Only the hardiness figure is comparable. The grid freezes in 19 of 30 springs where the ' +
      'station freezes in fewer than one year in five, because it cannot see the city.',
  },
];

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

// ---------------------------------------------------------------------------
// The committed recordings
// ---------------------------------------------------------------------------

const recordingSchema = z.strictObject({
  station_id: z.string().min(1),
  station_name: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  elevation_m: z.number(),
  timezone: z.string().min(1),
  grid_latitude: z.number(),
  grid_longitude: z.number(),
  grid_elevation_m: z.number(),
  start_date: z.string().min(1),
  end_date: z.string().min(1),
  provenance: z.string().min(1),
  /** One daily minimum per day, contiguous from `start_date`. */
  temperature_min_c: z.array(z.number()).nonempty(),
});

/** Metadata the derivation records but does not compute, kept out of the pins. */
const DERIVATION_METADATA = {
  sourceNote: 'Committed ERA5-Land recording at a NOAA station coordinate.',
  computedAt: '2026-08-09T00:00:00.000Z',
};

/**
 * Derives one cell from a committed recording.
 *
 * The dates are not stored. The recording is a contiguous daily series, which
 * the loader proves rather than assumes by checking the day count against the
 * window the recording names: a truncated file fails here instead of quietly
 * deriving a frost band from a shorter series.
 *
 * Soil temperature is absent by design. This recording exists to check frost
 * and hardiness against published figures, and no published source states a
 * soil-temperature normal at the reference depth to check the gate against.
 */
async function deriveFromRecording(stationId: string): Promise<ClimateCell> {
  const file = path.join(CLIMATE_VALIDATION_FIXTURE_DIR, `${stationId}.json`);
  const recording = recordingSchema.parse(JSON.parse(await readFile(file, 'utf8')));

  const start = parseIsoDate(recording.start_date);
  const inclusiveDayCount = differenceInDays(start, parseIsoDate(recording.end_date)) + 1;
  expect(recording.temperature_min_c).toHaveLength(inclusiveDayCount);

  const days: readonly ArchiveDay[] = recording.temperature_min_c.map(
    (temperatureMinC, offset) => ({
      date: formatIsoDate(addDays(start, offset)),
      temperatureMinC,
      soilTemperatureC: null,
    }),
  );
  return deriveClimateCell({
    latitude: recording.latitude,
    longitude: recording.longitude,
    days,
    ...DERIVATION_METADATA,
  });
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
      const cell = await deriveFromRecording(published.stationId);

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
      const cell = await deriveFromRecording(published.stationId);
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
