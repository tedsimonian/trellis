import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadClimateCells } from '@trellis/climate';
import { addDays, calendarOf, DAYS_PER_WEEK, type GrowingPlace } from '@trellis/domain';
import { averageLastFrost, seasonYearFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { rowStartOf, seasonAxisOf, seasonSpanFor, shortlistOpensOn } from './season-span';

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
  const pepper = CROP_CATALOGUE['sweet-pepper'];
  assert.ok(pepper !== undefined);
  const indoorLead = pepper.sowing.sow_indoor_weeks_before_transplant;
  const plantOut = pepper.sowing.transplant_weeks_relative_to_last_frost;
  assert.ok(indoorLead !== undefined && plantOut !== undefined);
  const lastFrost = averageLastFrost(climate, calendarOf(OUTDOOR), 2028);
  const latestIndoorSowing = addDays(lastFrost, (plantOut.max - indoorLead.min) * DAYS_PER_WEEK);
  const opens = shortlistOpensOn(CATALOGUE, climate, at, OUTDOOR);
  assert.ok(opens instanceof Date);
  assert.ok(opens.getTime() > at.getTime());
  assert.ok(opens.getTime() <= latestIndoorSowing.getTime());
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
  const axis = seasonAxisOf([early], climate, at, OUTDOOR);
  assert.ok(axis !== null && axis.start.getTime() < lastFrost.getTime());
  const span = seasonSpanFor(early, climate, at, OUTDOOR, axis);
  assert.ok(span !== null);
  assert.equal(span.start, 0);
  assert.ok(span.length > 0);
  const wider = { ...axis, start: addDays(axis.start, -FORTNIGHT) };
  const later = seasonSpanFor(early, climate, at, OUTDOOR, wider);
  assert.ok(later !== null && later.start > 0);
});
