import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  containerWriteSchema,
  journalAnswerWriteSchema,
  spaceWriteSchema,
  timeWriteSchema,
} from './writes.js';

await test('an omitted container size stays null', () => {
  const written = containerWriteSchema.parse({
    space_id: '11111111-1111-4111-8111-111111111111',
    shape: 'pot',
    material: 'clay',
  });
  assert.equal(written.name, null);
  assert.equal(written.width, null);
  assert.equal(written.height, null);
  assert.equal(written.size_unit, null);
});

await test('an omitted outdoor kind stays null', () => {
  const written = spaceWriteSchema.parse({ setting: 'indoors' });
  assert.equal(written.outdoor_kind, null);
  assert.equal(written.greenhouse_kind, null);
  assert.equal(written.name, null);
});

await test('an omitted time stays null', () => {
  const written = timeWriteSchema.parse({});
  assert.equal(written.amount, null);
  assert.equal(written.period, null);
});

await test('an omitted journal note stays null', () => {
  const written = journalAnswerWriteSchema.parse({
    task_id: '11111111-1111-4111-8111-111111111111',
    outcome: 'done',
  });
  assert.equal(written.reason, null);
  assert.equal(written.note, null);
});
