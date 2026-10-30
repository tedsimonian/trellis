import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDaySchema } from '@trellis/domain';

import { hiddenSetupCard, openingSetupCard, setupCardIsOnTasks } from './setup-card';

const day = (iso: string) => calendarDaySchema.parse(iso);

void test('the card stays on Tasks for the first week', () => {
  const record = openingSetupCard(null, day('2026-04-17'));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-17')), true);
  assert.equal(setupCardIsOnTasks(record, day('2026-04-23')), true);
});

void test('the card leaves Tasks after the first week', () => {
  const record = openingSetupCard(null, day('2026-04-17'));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-24')), false);
});

void test('hiding the card removes it from Tasks at once', () => {
  const record = hiddenSetupCard(openingSetupCard(null, day('2026-04-17')));
  assert.equal(setupCardIsOnTasks(record, day('2026-04-18')), false);
});

void test('a later day does not move the day the card was first shown', () => {
  const first = openingSetupCard(null, day('2026-04-17'));
  assert.equal(openingSetupCard(first, day('2026-04-20')), first);
});
