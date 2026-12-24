import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  dateOfClimateDayInSeason,
  daysLeftInGrowingSeason,
  growingSeasonLength,
  hardinessZoneNumber,
  seasonYearOfDay,
  type ClimateCell,
} from './climate.js';

await test('hardinessZoneNumber reads the leading zone number of a loosely written label', () => {
  assert.equal(hardinessZoneNumber('7'), 7);
  assert.equal(hardinessZoneNumber('7A'), 7);
  assert.equal(hardinessZoneNumber('7a '), 7);
  assert.equal(hardinessZoneNumber('7b'), 7);
  assert.equal(hardinessZoneNumber('10a'), 10);
});

const NORTHERN: ClimateCell = {
  cell_key: '45,-100',
  latitude: 45,
  longitude: -100,
  hardiness_zone: '5a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: -20,
  last_spring_frost: { p10_day_of_year: 110, p50_day_of_year: 120, p90_day_of_year: 130 },
  first_autumn_frost: { p10_day_of_year: 270, p50_day_of_year: 280, p90_day_of_year: 290 },
  growing_season_days: 160,
  soil_temp_10c_day_of_year: 140,
  warm_nights_day_of_year: 150,
  warm_soil_day_of_year: 160,
  warm_soil_never: false,
  source_note: 'synthetic',
  computed_at: '2026-01-01T00:00:00Z',
};

const SOUTHERN: ClimateCell = {
  ...NORTHERN,
  cell_key: '-34,151',
  latitude: -34,
  longitude: 151,
  last_spring_frost: { p10_day_of_year: 280, p50_day_of_year: 290, p90_day_of_year: 300 },
  first_autumn_frost: { p10_day_of_year: 100, p50_day_of_year: 110, p90_day_of_year: 120 },
  growing_season_days: 185,
  soil_temp_10c_day_of_year: 250,
};

await test('a wrapping season counts the days across New Year', () => {
  assert.equal(growingSeasonLength(120, 280), 160);
  assert.equal(growingSeasonLength(290, 110), 185);
});

await test('an April frost in a wrapping season falls in the year after the October last frost', () => {
  const lastFrost = dateOfClimateDayInSeason(SOUTHERN, 2026, 290);
  const firstFrost = dateOfClimateDayInSeason(SOUTHERN, 2026, 110);
  assert.equal(lastFrost.toISOString().slice(0, 10), '2026-10-17');
  assert.equal(firstFrost.toISOString().slice(0, 10), '2027-04-20');
});

await test('a northern climate day stays in the season year', () => {
  assert.equal(
    dateOfClimateDayInSeason(NORTHERN, 2026, 120).toISOString().slice(0, 10),
    '2026-04-30',
  );
});

await test('February still belongs to the southern season that began the previous spring', () => {
  assert.equal(seasonYearOfDay(SOUTHERN, new Date('2027-02-01T00:00:00Z')), 2026);
  assert.equal(seasonYearOfDay(SOUTHERN, new Date('2026-11-01T00:00:00Z')), 2026);
  assert.equal(seasonYearOfDay(NORTHERN, new Date('2027-02-01T00:00:00Z')), 2027);
});

await test('days left in a wrapping season stay positive through January', () => {
  assert.ok(daysLeftInGrowingSeason(SOUTHERN, new Date('2027-01-15T00:00:00Z')) > 0);
  assert.equal(daysLeftInGrowingSeason(SOUTHERN, new Date('2027-05-01T00:00:00Z')), 0);
});

await test('hardinessZoneNumber gives null for a label with no leading number', () => {
  assert.equal(hardinessZoneNumber(''), null);
  assert.equal(hardinessZoneNumber('a7'), null);
  assert.equal(hardinessZoneNumber('zone 7'), null);
});
