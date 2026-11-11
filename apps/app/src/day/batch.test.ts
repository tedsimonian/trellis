import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@trellis/domain';

import { batchLine } from './batch';
import type { Season } from '../model/season';

function plantingOf(id: string, containerId: string, startedOn: string | undefined) {
  return { id, container_id: containerId, crop_slug: 'radish', started_on: startedOn };
}

const radish = { common_name: 'Radish' };

function seasonOf(plantings: readonly ReturnType<typeof plantingOf>[]): Season {
  return {
    spaces: [{ plantings }],
    crops: new Map([['radish', radish]]),
  } as unknown as Season;
}

function taskFor(plantingId: string | null, templateId: string): Task {
  return { planting_id: plantingId, template_id: templateId } as unknown as Task;
}

const TWO_SOWINGS = seasonOf([
  plantingOf('a', 'bed', '2027-04-17'),
  plantingOf('b', 'bed', '2027-04-27'),
]);

void test('each sowing of a crop in one bed says which sowing it is', () => {
  assert.equal(
    batchLine(taskFor('a', 'thin.seedlings_planter'), TWO_SOWINGS),
    'Radish, sown Apr\u00A017',
  );
  assert.equal(
    batchLine(taskFor('b', 'thin.seedlings_planter'), TWO_SOWINGS),
    'Radish, sown Apr\u00A027',
  );
});

void test('a crop with one sowing in its bed says nothing extra', () => {
  const season = seasonOf([plantingOf('a', 'bed', '2027-04-17')]);
  assert.equal(batchLine(taskFor('a', 'thin.seedlings_planter'), season), null);
});

void test('a sowing that has not happened yet is named by its number', () => {
  const season = seasonOf([
    plantingOf('a', 'bed', '2027-04-17'),
    plantingOf('b', 'bed', undefined),
  ]);
  assert.equal(batchLine(taskFor('b', 'sow.direct.open_window'), season), 'Radish, batch 2');
});

void test('a shopping card does not name a sowing', () => {
  assert.equal(batchLine(taskFor('b', 'acquire.seed'), TWO_SOWINGS), null);
});

void test('a card for the whole garden names no sowing', () => {
  assert.equal(batchLine(taskFor(null, 'water.outdoor'), TWO_SOWINGS), null);
});

void test('a watering card covers every sowing in the bed and names none', () => {
  assert.equal(batchLine(taskFor('b', 'water.outdoor.dry_spell'), TWO_SOWINGS), null);
});

void test('a frost card covers the whole bed and names no sowing', () => {
  assert.equal(batchLine(taskFor('a', 'frost.protect.cover'), TWO_SOWINGS), null);
});

void test('a vent card covers the whole greenhouse and names no sowing', () => {
  assert.equal(batchLine(taskFor('a', 'greenhouse.vent.hot_day'), TWO_SOWINGS), null);
});

void test('a card to sow the next batch names no earlier sowing', () => {
  assert.equal(batchLine(taskFor('b', 'sow.succession.next_batch'), TWO_SOWINGS), null);
});

void test('a harvest round across the bed names no sowing', () => {
  assert.equal(batchLine(taskFor('a', 'harvest.round'), TWO_SOWINGS), null);
});

void test('a hardening-off card moves every batch of the crop and names none', () => {
  assert.equal(batchLine(taskFor('b', 'harden_off.first_day'), TWO_SOWINGS), null);
});

void test('a question about a missed job names no sowing', () => {
  assert.equal(batchLine(taskFor('a', 'observe.confirm.missed_job'), TWO_SOWINGS), null);
});

void test('a stage check asks about one sowing and names it', () => {
  assert.equal(
    batchLine(taskFor('b', 'observe.confirm.germinated'), TWO_SOWINGS),
    'Radish, sown Apr\u00A027',
  );
});
