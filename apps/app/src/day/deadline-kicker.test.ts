import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deadlineKicker } from './copy';

const deadline = (days: number) => ({ days, weekday: 'Fri', date: 'Fri, April 30' });

void test('routine care says Today on its last two days', () => {
  assert.equal(deadlineKicker(deadline(0), null, 'water.outdoor'), 'Today');
  assert.equal(deadlineKicker(deadline(1), null, 'water.indoor'), 'Today');
  assert.equal(deadlineKicker(deadline(1), null, 'harden_off'), 'Today');
});

void test('one-off jobs keep the last-day wording', () => {
  assert.equal(deadlineKicker(deadline(0), null, 'sow.direct'), 'Today is the last day');
  assert.equal(deadlineKicker(deadline(1), null, 'harvest'), 'Tomorrow is the last day');
});

void test('weather keeps its own wording, even for watering', () => {
  assert.equal(
    deadlineKicker(deadline(0), 'Heat coming', 'water.outdoor'),
    'Heat coming. Last day to do this',
  );
});

void test('routine care with a long window keeps the open-window wording', () => {
  assert.equal(deadlineKicker(deadline(4), null, 'water.outdoor'), 'Any day until Fri');
});

void test('heat names the day it starts, not the day to act by', () => {
  assert.equal(
    deadlineKicker(deadline(3), 'Heat coming', 'heat.protect', {
      today: false,
      weekday: 'Tuesday',
    }),
    'Heat from Tuesday',
  );
  assert.equal(
    deadlineKicker(deadline(3), 'Heat coming', 'heat.protect', { today: true, weekday: 'Monday' }),
    'Heat from today',
  );
});
