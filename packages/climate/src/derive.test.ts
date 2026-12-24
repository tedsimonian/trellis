import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SOIL_TEMPERATURE_GATE_C, WARM_SOIL_TEMPERATURE_C } from '@trellis/domain';

import {
  AUTUMN_FROST_DERIVATION_THRESHOLD_C,
  AUTUMN_FROST_SAFETY_MARGIN_DAYS,
  deriveClimateCell,
  percentile,
  type ArchiveDay,
  type DeriveInput,
} from './derive.js';

const FIRST_YEAR = 2001;
const YEARS = 10;
const FIRST_SPRING_FROST_DAY = 101;
const FIRST_AUTUMN_FROST_DAY = 271;
const FIRST_SOIL_GATE_DAY = 131;
const FIRST_WARM_SOIL_DAY = 151;
const MOSTLY_WARM_YEARS = 7;
const FEW_WARM_YEARS = 3;
const SPRING_FROST_MINIMUM_C = -10;
const WARM_MINIMUM_C = 12;
const MIDSUMMER_PROBE_DAY = 200;
const LAST_DAY_BEFORE_MIDSUMMER = 181;
const COLD_SOIL_C = 4;

function dateOf(year: number, dayOfYear: number): string {
  return new Date(Date.UTC(year, 0, dayOfYear)).toISOString().slice(0, 10);
}

interface YearShape {
  readonly springFrostDay: number | null;
  readonly autumnFrostDay: number | null;
  readonly autumnMinimumC: number;
  readonly soilGateDay: number | null;
}

interface Reading {
  readonly dayOfYear: number;
  readonly temperatureMinC: number;
  readonly soilTemperatureC: number | null;
}

function readingOn(
  dayOfYear: number | null,
  temperatureMinC: number,
  soilTemperatureC: number | null,
): Reading[] {
  return dayOfYear === null ? [] : [{ dayOfYear, temperatureMinC, soilTemperatureC }];
}

function yearOf(year: number, shape: YearShape): ArchiveDay[] {
  const readings = [
    ...readingOn(shape.springFrostDay, SPRING_FROST_MINIMUM_C, COLD_SOIL_C),
    ...readingOn(shape.soilGateDay, WARM_MINIMUM_C, SOIL_TEMPERATURE_GATE_C),
    ...readingOn(MIDSUMMER_PROBE_DAY, WARM_MINIMUM_C, null),
    ...readingOn(shape.autumnFrostDay, shape.autumnMinimumC, null),
  ];
  return readings.map(({ dayOfYear, ...rest }) => ({ date: dateOf(year, dayOfYear), ...rest }));
}

function stepwiseArchive(): ArchiveDay[] {
  return Array.from({ length: YEARS }, (_, offset) =>
    yearOf(FIRST_YEAR + offset, {
      springFrostDay: FIRST_SPRING_FROST_DAY + offset,
      autumnFrostDay: FIRST_AUTUMN_FROST_DAY + offset,
      autumnMinimumC: AUTUMN_FROST_DERIVATION_THRESHOLD_C,
      soilGateDay: FIRST_SOIL_GATE_DAY + offset,
    }),
  ).flat();
}

function inputOver(days: readonly ArchiveDay[], latitude = 45): DeriveInput {
  return {
    latitude,
    longitude: -100,
    days,
    sourceNote: 'synthetic',
    computedAt: '2026-01-01T00:00:00Z',
  };
}

void test('the frost bands are the 10th, 50th and 90th percentile of the yearly frost days', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.deepEqual(cell.last_spring_frost, {
    p10_day_of_year: FIRST_SPRING_FROST_DAY,
    p50_day_of_year: FIRST_SPRING_FROST_DAY + 4,
    p90_day_of_year: FIRST_SPRING_FROST_DAY + 8,
  });
});

void test('each first autumn frost is pulled earlier by the safety margin', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  const first = FIRST_AUTUMN_FROST_DAY - AUTUMN_FROST_SAFETY_MARGIN_DAYS;
  assert.deepEqual(cell.first_autumn_frost, {
    p10_day_of_year: first,
    p50_day_of_year: first + 4,
    p90_day_of_year: first + 8,
  });
});

void test('the growing season runs from the median last frost to the median first frost', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.equal(
    cell.growing_season_days,
    cell.first_autumn_frost.p50_day_of_year - cell.last_spring_frost.p50_day_of_year,
  );
});

void test('the soil day is the median day the soil reaches the gate', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.equal(cell.soil_temp_10c_day_of_year, FIRST_SOIL_GATE_DAY + 4);
});

void test('an archive with no soil readings leaves the soil day absent, not zero', () => {
  const days = stepwiseArchive().map((day) => ({ ...day, soilTemperatureC: null }));
  assert.equal(deriveClimateCell(inputOver(days)).soil_temp_10c_day_of_year, null);
});

function withWarmSoil(days: readonly ArchiveDay[], warmYears = YEARS): ArchiveDay[] {
  const warmDays = Array.from({ length: warmYears }, (_, offset) => ({
    date: dateOf(FIRST_YEAR + offset, FIRST_WARM_SOIL_DAY + offset),
    temperatureMinC: WARM_MINIMUM_C,
    soilTemperatureC: WARM_SOIL_TEMPERATURE_C,
  }));
  return [...days, ...warmDays].sort((left, right) => left.date.localeCompare(right.date));
}

void test('the warm soil day is the median day the soil reaches the warm line, later than the gate day', () => {
  const cell = deriveClimateCell(inputOver(withWarmSoil(stepwiseArchive())));
  assert.equal(cell.warm_soil_day_of_year, FIRST_WARM_SOIL_DAY + 4);
  assert.equal(cell.warm_soil_never, false);
  assert.equal(cell.soil_temp_10c_day_of_year, FIRST_SOIL_GATE_DAY + 4);
});

void test('soil that reaches the warm line in most years takes the median of those years', () => {
  const cell = deriveClimateCell(inputOver(withWarmSoil(stepwiseArchive(), MOSTLY_WARM_YEARS)));
  assert.equal(cell.warm_soil_day_of_year, FIRST_WARM_SOIL_DAY + 3);
  assert.equal(cell.warm_soil_never, false);
});

void test('soil that reaches the warm line in only a few years never warms enough', () => {
  const cell = deriveClimateCell(inputOver(withWarmSoil(stepwiseArchive(), FEW_WARM_YEARS)));
  assert.equal(cell.warm_soil_day_of_year, null);
  assert.equal(cell.warm_soil_never, true);
});

void test('soil that never reaches the warm line is marked never, not given the gate day', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.equal(cell.warm_soil_day_of_year, null);
  assert.equal(cell.warm_soil_never, true);
});

void test('an archive with no soil readings leaves the warm soil unknown, not never', () => {
  const days = stepwiseArchive().map((day) => ({ ...day, soilTemperatureC: null }));
  assert.equal(deriveClimateCell(inputOver(days)).warm_soil_never, null);
});

void test('the warm nights day is the median day after the last night under the tender line', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.equal(cell.warm_nights_day_of_year, FIRST_SPRING_FROST_DAY + 4 + 1);
});

void test('a year still cold the night before midsummer has no warm nights day', () => {
  const coldYear = (year: number): ArchiveDay[] => [
    ...yearOf(year, {
      springFrostDay: FIRST_SPRING_FROST_DAY,
      autumnFrostDay: FIRST_AUTUMN_FROST_DAY,
      autumnMinimumC: AUTUMN_FROST_DERIVATION_THRESHOLD_C,
      soilGateDay: null,
    }),
    { date: dateOf(year, LAST_DAY_BEFORE_MIDSUMMER), temperatureMinC: 4, soilTemperatureC: null },
  ];
  const days = Array.from({ length: YEARS }, (_, offset) => coldYear(FIRST_YEAR + offset)).flat();
  assert.equal(deriveClimateCell(inputOver(days)).warm_nights_day_of_year, null);
});

void test('a year still cold at midsummer counts in the median, so a mostly cold cell has none', () => {
  const coldYears = YEARS / 2 + 1;
  const days = Array.from({ length: YEARS }, (_, offset) => {
    const year = FIRST_YEAR + offset;
    const shape = yearOf(year, {
      springFrostDay: FIRST_SPRING_FROST_DAY + offset,
      autumnFrostDay: FIRST_AUTUMN_FROST_DAY,
      autumnMinimumC: AUTUMN_FROST_DERIVATION_THRESHOLD_C,
      soilGateDay: null,
    });
    const coldNight = {
      date: dateOf(year, LAST_DAY_BEFORE_MIDSUMMER),
      temperatureMinC: 4,
      soilTemperatureC: null,
    };
    return offset < coldYears ? [...shape, coldNight] : shape;
  }).flat();
  assert.equal(deriveClimateCell(inputOver(days)).warm_nights_day_of_year, null);
});

void test('an autumn night just above the autumn threshold is not a frost', () => {
  const warmer = AUTUMN_FROST_DERIVATION_THRESHOLD_C + 0.1;
  const days = Array.from({ length: YEARS }, (_, offset) =>
    yearOf(FIRST_YEAR + offset, {
      springFrostDay: FIRST_SPRING_FROST_DAY,
      autumnFrostDay: FIRST_AUTUMN_FROST_DAY,
      autumnMinimumC: warmer,
      soilGateDay: null,
    }),
  ).flat();
  const cell = deriveClimateCell(inputOver(days));
  assert.equal(cell.last_spring_frost.p50_day_of_year, FIRST_SPRING_FROST_DAY);
  assert.equal(cell.first_autumn_frost.p50_day_of_year, LAST_DAY_OF_A_COMMON_YEAR);
});

void test('an archive with no spring frost still yields a season that starts at the new year', () => {
  const days = Array.from({ length: YEARS }, (_, offset) =>
    yearOf(FIRST_YEAR + offset, {
      springFrostDay: null,
      autumnFrostDay: FIRST_AUTUMN_FROST_DAY,
      autumnMinimumC: AUTUMN_FROST_DERIVATION_THRESHOLD_C,
      soilGateDay: null,
    }),
  ).flat();
  const cell = deriveClimateCell(inputOver(days));
  assert.equal(cell.last_spring_frost.p50_day_of_year, FIRST_DAY_OF_THE_YEAR);
  assert.equal(
    cell.first_autumn_frost.p50_day_of_year,
    FIRST_AUTUMN_FROST_DAY - AUTUMN_FROST_SAFETY_MARGIN_DAYS,
  );
});

const SOUTHERN_LATITUDE = -33.9;
const SOUTHERN_SPRING_FROST_DAY = 290;
const SOUTHERN_AUTUMN_FROST_DAY = 110;
const SOUTHERN_SOIL_GATE_DAY = 250;
const SOUTHERN_WARM_SOIL_DAY = 270;
const JANUARY_SOIL_DAY = 15;
const LAST_DAY_OF_A_COMMON_YEAR = 365;
const FIRST_DAY_OF_THE_YEAR = 1;
const FROST_FREE_MINIMUM_C = 12;

function southernYear(year: number, offset: number): ArchiveDay[] {
  return [
    {
      date: dateOf(year, JANUARY_SOIL_DAY),
      temperatureMinC: FROST_FREE_MINIMUM_C,
      soilTemperatureC: SOIL_TEMPERATURE_GATE_C,
    },
    {
      date: dateOf(year, SOUTHERN_AUTUMN_FROST_DAY + offset),
      temperatureMinC: AUTUMN_FROST_DERIVATION_THRESHOLD_C,
      soilTemperatureC: COLD_SOIL_C,
    },
    {
      date: dateOf(year, SOUTHERN_SOIL_GATE_DAY + offset),
      temperatureMinC: FROST_FREE_MINIMUM_C,
      soilTemperatureC: SOIL_TEMPERATURE_GATE_C,
    },
    {
      date: dateOf(year, SOUTHERN_WARM_SOIL_DAY + offset),
      temperatureMinC: FROST_FREE_MINIMUM_C,
      soilTemperatureC: WARM_SOIL_TEMPERATURE_C,
    },
    {
      date: dateOf(year, SOUTHERN_SPRING_FROST_DAY + offset),
      temperatureMinC: SPRING_FROST_MINIMUM_C,
      soilTemperatureC: COLD_SOIL_C,
    },
  ];
}

function southernArchive(): ArchiveDay[] {
  return Array.from({ length: YEARS }, (_, offset) =>
    southernYear(FIRST_YEAR + offset, offset),
  ).flat();
}

void test('a southern place takes its last frost from spring and its first frost from autumn', () => {
  const cell = deriveClimateCell(inputOver(southernArchive(), SOUTHERN_LATITUDE));
  assert.deepEqual(cell.last_spring_frost, {
    p10_day_of_year: SOUTHERN_SPRING_FROST_DAY,
    p50_day_of_year: SOUTHERN_SPRING_FROST_DAY + 4,
    p90_day_of_year: SOUTHERN_SPRING_FROST_DAY + 8,
  });
  const firstAutumn = SOUTHERN_AUTUMN_FROST_DAY - AUTUMN_FROST_SAFETY_MARGIN_DAYS;
  assert.deepEqual(cell.first_autumn_frost, {
    p10_day_of_year: firstAutumn,
    p50_day_of_year: firstAutumn + 4,
    p90_day_of_year: firstAutumn + 8,
  });
});

void test('a southern growing season wraps the year rather than running backwards', () => {
  const cell = deriveClimateCell(inputOver(southernArchive(), SOUTHERN_LATITUDE));
  assert.equal(
    cell.growing_season_days,
    LAST_DAY_OF_A_COMMON_YEAR -
      cell.last_spring_frost.p50_day_of_year +
      cell.first_autumn_frost.p50_day_of_year,
  );
  assert.ok(cell.growing_season_days > 0);
});

void test('southern soil warming is counted after midwinter, not from a warm January', () => {
  const cell = deriveClimateCell(inputOver(southernArchive(), SOUTHERN_LATITUDE));
  assert.equal(cell.soil_temp_10c_day_of_year, SOUTHERN_SOIL_GATE_DAY + 4);
  assert.equal(cell.warm_soil_day_of_year, SOUTHERN_WARM_SOIL_DAY + 4);
});

void test('the equator itself still derives a northern-shaped archive', () => {
  assert.doesNotThrow(() => deriveClimateCell(inputOver(stepwiseArchive(), 0)));
});

function frostFreeArchive(): ArchiveDay[] {
  return Array.from({ length: YEARS }, (_, offset) => {
    const year = FIRST_YEAR + offset;
    return [
      {
        date: dateOf(year, FIRST_DAY_OF_THE_YEAR),
        temperatureMinC: FROST_FREE_MINIMUM_C,
        soilTemperatureC: WARM_SOIL_TEMPERATURE_C,
      },
      {
        date: dateOf(year, MIDSUMMER_PROBE_DAY),
        temperatureMinC: FROST_FREE_MINIMUM_C,
        soilTemperatureC: WARM_SOIL_TEMPERATURE_C,
      },
    ];
  }).flat();
}

void test('a frost-free archive still yields a year-round growing season', () => {
  const cell = deriveClimateCell(inputOver(frostFreeArchive(), SOUTHERN_LATITUDE));
  assert.equal(cell.last_spring_frost.p50_day_of_year, FIRST_DAY_OF_THE_YEAR);
  assert.equal(cell.first_autumn_frost.p50_day_of_year, LAST_DAY_OF_A_COMMON_YEAR);
  assert.equal(cell.growing_season_days, LAST_DAY_OF_A_COMMON_YEAR - FIRST_DAY_OF_THE_YEAR);
  assert.equal(cell.soil_temp_10c_day_of_year, FIRST_DAY_OF_THE_YEAR);
});

void test('the derived zone follows the mean of the yearly coldest nights', () => {
  const cell = deriveClimateCell(inputOver(stepwiseArchive()));
  assert.equal(cell.mean_annual_extreme_min_c, SPRING_FROST_MINIMUM_C);
  assert.equal(cell.derived_hardiness_zone, '8a');
  assert.equal(cell.hardiness_zone, '8a');
  assert.equal(cell.zone_source, 'derived');
});

void test('an official zone wins the stored zone but the derived zone is kept beside it', () => {
  const cell = deriveClimateCell({
    ...inputOver(stepwiseArchive()),
    officialZone: { zone: '9b', source: 'usda_phzm' },
  });
  assert.equal(cell.hardiness_zone, '9b');
  assert.equal(cell.zone_source, 'usda_phzm');
  assert.equal(cell.derived_hardiness_zone, '8a');
});

void test('a percentile takes the value at the rank rounded up', () => {
  const sample = [10, 20, 30, 40, 50];
  assert.equal(percentile(sample, 0.1), 10);
  assert.equal(percentile(sample, 0.5), 30);
  assert.equal(percentile(sample, 0.9), 50);
});

void test('a percentile of nothing is an error, not a zero', () => {
  assert.throws(() => percentile([], 0.5));
});
