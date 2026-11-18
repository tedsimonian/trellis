import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadClimateCells } from '@trellis/climate';
import { addDays, DAYS_PER_WEEK, differenceInDays, type GrowingPlace } from '@trellis/domain';
import { averageLastFrost, frostCalendarAt } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { type SeasonAxis, seasonAxisOf, seasonSpanFor, shortlistOpensOn } from './season-span';

const SEOUL = '37.57,126.98';
const OUTDOOR: GrowingPlace = { exposure: 'outdoor' };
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
  const lastFrost = averageLastFrost(frostCalendarAt(climate, OUTDOOR), 2028);
  const latestIndoorSowing = addDays(lastFrost, (plantOut.max - indoorLead.min) * DAYS_PER_WEEK);
  const opens = shortlistOpensOn(CATALOGUE, { climate, at, place: OUTDOOR });
  assert.ok(opens instanceof Date);
  assert.ok(opens.getTime() > at.getTime());
  assert.ok(opens.getTime() <= latestIndoorSowing.getTime());
});

function cropNamed(slug: string) {
  const crop = CROP_CATALOGUE[slug];
  assert.ok(crop !== undefined);
  return crop;
}

function dayOnAxis(axis: SeasonAxis, fraction: number): number {
  return fraction * differenceInDays(axis.start, axis.end);
}

void test('a crop that goes in before the last frost is not clamped to it', async () => {
  const climate = await seoul();
  const at = new Date(Date.UTC(2027, 0, 10));
  const pea = cropNamed('pea');
  const sowOutdoors = pea.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(sowOutdoors !== undefined && sowOutdoors.min < 0);
  const lastFrost = averageLastFrost(frostCalendarAt(climate, OUTDOOR), 2027);
  const firstSowing = addDays(lastFrost, sowOutdoors.min * DAYS_PER_WEEK);
  const axis = seasonAxisOf([pea, cropNamed('kale')], { climate, at, place: OUTDOOR });
  assert.ok(axis !== null && axis.start.getTime() < firstSowing.getTime());
  const span = seasonSpanFor(pea, { climate, at, place: OUTDOOR }, axis);
  assert.ok(span !== null);
  const expected = differenceInDays(axis.start, firstSowing);
  assert.ok(Math.abs(dayOnAxis(axis, span.start) - expected) <= 1);
});

void test('a crop raised indoors is picked until its harvest window closes after planting out', async () => {
  const climate = await seoul();
  const at = new Date(Date.UTC(2027, 10, 10));
  const pepper = cropNamed('sweet-pepper');
  const plantOut = pepper.sowing.transplant_weeks_relative_to_last_frost;
  assert.ok(plantOut !== undefined && pepper.sowing.days_to_maturity_basis === 'transplant');
  const lastFrost = averageLastFrost(frostCalendarAt(climate, OUTDOOR), 2028);
  const earliestLastPick = addDays(
    lastFrost,
    plantOut.min * DAYS_PER_WEEK +
      pepper.sowing.days_to_maturity.max +
      pepper.harvest.harvest_window_days.max,
  );
  const axis = seasonAxisOf([pepper], { climate, at, place: OUTDOOR });
  assert.ok(axis !== null);
  const span = seasonSpanFor(pepper, { climate, at, place: OUTDOOR }, axis);
  assert.ok(span !== null);
  const reaches = addDays(axis.start, dayOnAxis(axis, span.start + span.length));
  assert.ok(reaches.getTime() >= addDays(earliestLastPick, -1).getTime());
});
