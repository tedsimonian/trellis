import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadClimateCells } from '@trellis/climate';
import { addDays, calendarOf, type GrowingPlace } from '@trellis/domain';
import { averageLastFrost, seasonYearFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { startPlanFor } from '../setup/starting-route';
import { rowStartOf, seasonSpanFor, shortlistOpensOn } from './season-span';

const SEOUL = '37.57,126.98';
const OUTDOOR: GrowingPlace = { exposure: 'outdoor' };
const FORTNIGHT = 14;
const CATALOGUE = Object.values(CROP_CATALOGUE);

async function seoul() {
  const climate = (await loadClimateCells()).get(SEOUL);
  assert.ok(climate !== undefined);
  return climate;
}

void test('the spring month is the earliest start among the crops, indoor starts included', async () => {
  const climate = await seoul();
  const at = new Date(Date.UTC(2027, 10, 10));
  const opens = shortlistOpensOn(CATALOGUE, climate, at, OUTDOOR);
  assert.ok(opens instanceof Date);
  const starts = CATALOGUE.flatMap((crop) => {
    const plan = startPlanFor(crop, { climate, place: OUTDOOR, at, soilTemperatureC: null });
    return plan === null ? [] : [{ route: plan.route, on: plan.opens ?? at }];
  });
  assert.ok(starts.some((start) => start.route === 'under_cover'));
  assert.equal(opens.getTime(), Math.min(...starts.map((start) => start.on.getTime())));
});

void test('a crop that goes in before the last frost is not clamped to it', async () => {
  const climate = await seoul();
  const at = new Date(Date.UTC(2027, 0, 10));
  const lastFrost = averageLastFrost(climate, calendarOf(OUTDOOR), 2027);
  const early = CATALOGUE.find((crop) => {
    const goesIn = rowStartOf(crop, climate, at, OUTDOOR);
    return (
      goesIn !== null &&
      goesIn.getTime() < lastFrost.getTime() &&
      seasonYearFor({ crop, climate, place: OUTDOOR }, at) === 2027
    );
  });
  assert.ok(early !== undefined);
  const goesIn = rowStartOf(early, climate, at, OUTDOOR);
  assert.ok(goesIn !== null);
  const span = seasonSpanFor(early, climate, at, OUTDOOR, goesIn);
  assert.ok(span !== null);
  assert.equal(span.start, 0);
  assert.ok(span.length > 0);
  const later = seasonSpanFor(early, climate, at, OUTDOOR, addDays(goesIn, -FORTNIGHT));
  assert.ok(later !== null && later.start > 0);
});
