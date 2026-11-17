import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, defaultUnitPreferences, type ClimateCell } from '@trellis/domain';

import { containerRowDetail, gardenSoFar, verdictLine } from './setup/onboarding-copy';
import { climateRecordLines } from './climate-record-lines';
import { plantAmountsIn } from './shortlist/recommend';
import type { ContainerPlan } from '../model/onboarding-answers';
import { monthMarks } from './timeline/season-span';

const MINNEAPOLIS: ClimateCell = {
  cell_key: '44.98,-93.26',
  latitude: 44.98,
  longitude: -93.26,
  hardiness_zone: '5a',
  zone_source: 'usda_phzm',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 99, p50_day_of_year: 127, p90_day_of_year: 123 },
  first_autumn_frost: { p10_day_of_year: 268, p50_day_of_year: 274, p90_day_of_year: 299 },
  growing_season_days: 147,
  soil_temp_10c_day_of_year: 101,
  warm_nights_day_of_year: null,
  warm_soil_day_of_year: null,
  warm_soil_never: null,
  source_note: 'Minneapolis, 1995 to 2024.',
  computed_at: '2026-08-07T00:00:00.000Z',
};

void test('a plant that fits says nothing, and one that will struggle says so', () => {
  assert.equal(verdictLine('fits_here', null), '');
  assert.equal(verdictLine('will_struggle', 'Sun'), 'May struggle · Sun');
  assert.equal(verdictLine('cannot_grow_here', null), "Won't grow here");
});

void test('the season bar names the months it spans, from the last frost on', () => {
  const lastFrost = new Date('2027-05-07T00:00:00Z');
  const names = monthMarks(lastFrost, 147).map((mark) => mark.name);
  assert.deepEqual(names, ['May', 'Jun', 'Jul', 'Aug', 'Sep']);
});

void test('a month that starts just after the last frost is not named twice', () => {
  const lastFrost = new Date('2027-04-28T00:00:00Z');
  const names = monthMarks(lastFrost, 160).map((mark) => mark.name);
  assert.equal(names[0], 'May');
});

void test('the setup card gives the frost dates in place of the zone', () => {
  const lines = climateRecordLines(MINNEAPOLIS, calendarDay('2027-04-17'));
  assert.equal(
    lines.heading,
    'Last spring frost: about May\u00A07. First fall frost: about October\u00A01.',
  );
  assert.equal(lines.body, 'That gives you 147 growing days.');
});

void test('the garden so far reads as one line without a comma clash', () => {
  assert.equal(gardenSoFar([]), 'Nothing yet');
  assert.equal(
    gardenSoFar(['Minneapolis, Minnesota', 'Outdoors', '1 planter']),
    'Minneapolis, Minnesota\u00A0· Outdoors\u00A0· 1 planter',
  );
});

const units = defaultUnitPreferences('US');

function bedPlan(sides: string | null): ContainerPlan {
  return {
    key: 'bed',
    slugs: ['radish', 'basil'],
    kind: 'plot',
    type: 'raised_bed',
    planterSize: null,
    depthBandId: null,
    lengthBandId: sides,
    widthBandId: sides,
    alreadyFilled: null,
    count: 1,
    name: null,
  };
}

void test('a bed with no size gives no plant count and asks for its size', () => {
  assert.equal(
    containerRowDetail(null, plantAmountsIn(bedPlan(null), units)),
    'Radish, Basil\u00A0· Add its size so I can count plants',
  );
});

void test('a bed with a size counts its plants', () => {
  const amounts = plantAmountsIn(bedPlan('3ft-6ft'), units);
  assert.ok(amounts.every((plant) => typeof plant.count === 'number' && plant.count > 0));
  assert.match(containerRowDetail(null, amounts), /^Room for \d+ radish and \d+ basil plants$/);
});
