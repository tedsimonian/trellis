import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Container, type GardenSpace } from '@trellis/domain';

import { containerRestingRowValue, containerRestingScreen } from './resting-model';

const SINCE = calendarDay('2027-06-20');

function spaceOf(resting: boolean): GardenSpace {
  return { id: 's1', name: 'Balcony', ...(resting ? { resting_since: SINCE } : {}) } as GardenSpace;
}

const container = { id: 'c1', kind: 'container', label: 'Pot', quantity: 1 } as Container;

void test('a container in a paused space reads paused', () => {
  assert.equal(containerRestingRowValue(spaceOf(true), container), 'Paused');
});

void test('a container in a running space reads coming', () => {
  assert.equal(containerRestingRowValue(spaceOf(false), container), 'Coming');
});

void test('a container in a paused space offers only the way to the space', () => {
  const screen = containerRestingScreen(spaceOf(true), container);
  assert.deepEqual(
    screen.choices.map((choice) => choice.answer),
    ['space'],
  );
  assert.equal(screen.standing, null);
});

void test('a container in a running space offers the keep and pause choices', () => {
  const screen = containerRestingScreen(spaceOf(false), container);
  assert.deepEqual(
    screen.choices.map((choice) => choice.answer),
    ['tend', 'rest'],
  );
  assert.equal(screen.standing, 'tend');
});
