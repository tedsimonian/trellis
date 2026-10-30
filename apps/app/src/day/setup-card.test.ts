import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDaySchema } from '@trellis/domain';

import { hiddenSetupCard, openingSetupCard, setupCardIsOnTasks } from './setup-card';

const day = (iso: string) => calendarDaySchema.parse(iso);

void test('the card stays on Tasks for the first week', () => {
  const record = openingSetupCard(null, ['pot'], day('2026-04-17'));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-17')), true);
  assert.equal(setupCardIsOnTasks(record, day('2026-04-23')), true);
});

void test('the card leaves Tasks after the first week', () => {
  const record = openingSetupCard(null, ['pot'], day('2026-04-17'));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-24')), false);
});

void test('hiding the card removes it from Tasks at once', () => {
  const record = hiddenSetupCard(openingSetupCard(null, ['pot'], day('2026-04-17')));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-18')), false);
});

void test('a later day does not move the day the card was first shown', () => {
  const first = openingSetupCard(null, ['pot', 'bed'], day('2026-04-17'));
  const later = openingSetupCard(first, ['pot'], day('2026-04-20'));
  assert.equal(setupCardIsOnTasks(later, day('2026-04-24')), false);
});

void test('a new unanswered item puts a hidden card back on Tasks for a week', () => {
  const april = hiddenSetupCard(openingSetupCard(null, ['pot'], day('2026-04-17')));
  const july = openingSetupCard(april, ['pot', 'new-bed'], day('2026-07-10'));
  assert.equal(setupCardIsOnTasks(july, day('2026-07-16')), true);
  assert.equal(setupCardIsOnTasks(july, day('2026-07-17')), false);
});
