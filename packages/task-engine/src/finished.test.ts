import assert from 'node:assert/strict';
import { test } from 'node:test';

import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import {
  addDays,
  type CalendarDay,
  calendarDay,
  formatIsoDate,
  parseIsoDate,
  plantingSchema,
} from '@trellis/domain';

import { askIfFinished } from './finished.js';

const PEA_SLUG = 'pea';
const HARVEST_WINDOW_MAX_DAYS = 28;
const ENTERED_HARVEST = calendarDay('2027-05-01');
const SAID_NOT_YET = calendarDay('2027-06-14');
const PLANNING_OPENED = calendarDay('2028-01-10');

const crops = indexCropsBySlug((await loadCropRecords()).records);
const pea = crops.get(PEA_SLUG);
assert.ok(pea);

const answeredPea = plantingSchema.parse({
  id: 'planting-pea',
  container_id: 'container-bed',
  crop_slug: PEA_SLUG,
  quantity: 1,
  source: 'seed',
  status: 'active',
  current_stage_key: 'harvest',
  stage_entered_on: ENTERED_HARVEST,
  started_on: ENTERED_HARVEST,
  still_picking_said_on: SAID_NOT_YET,
});

function dayAfter(day: CalendarDay, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

function asked(on: CalendarDay, planningOpenedOn: CalendarDay): boolean {
  return askIfFinished(pea!, answeredPea, { on, planningOpenedOn, heatRunOverOn: null }) !== null;
}

test('a crop answered not yet is not asked again inside one harvest window', () => {
  const insideTheWindow = dayAfter(SAID_NOT_YET, HARVEST_WINDOW_MAX_DAYS - 1);
  assert.equal(asked(insideTheWindow, PLANNING_OPENED), false);
});

test('a crop answered not yet is asked again one harvest window later', () => {
  const oneWindowLater = dayAfter(SAID_NOT_YET, HARVEST_WINDOW_MAX_DAYS);
  assert.equal(asked(oneWindowLater, PLANNING_OPENED), true);
});

test("last year's answered crop is asked when planning opens", () => {
  const sameYearAnswer = plantingSchema.parse({
    ...answeredPea,
    still_picking_said_on: calendarDay('2027-12-30'),
  });
  const triggers = (on: CalendarDay) =>
    askIfFinished(pea!, sameYearAnswer, {
      on,
      planningOpenedOn: PLANNING_OPENED,
      heatRunOverOn: null,
    });
  assert.equal(triggers(calendarDay('2028-01-05')), null);
  assert.notEqual(triggers(PLANNING_OPENED), null);
});
