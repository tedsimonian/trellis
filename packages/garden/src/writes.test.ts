import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  containerWriteSchema,
  gardenWriteSchema,
  journalAnswerWriteSchema,
  plantingWriteSchema,
  spaceWriteSchema,
  timeWriteSchema,
} from './writes.js';

const ID = '11111111-1111-4111-8111-111111111111';

await test('an omitted container size and place stay null', () => {
  const written = containerWriteSchema.parse({
    id: ID,
    space_id: ID,
    shape: 'round',
    material: 'clay',
  });
  assert.equal(written.name, null);
  assert.equal(written.place, null);
  assert.equal(written.width, null);
  assert.equal(written.height, null);
  assert.equal(written.size_unit, null);
});

await test('an omitted outdoor kind stays null', () => {
  const written = spaceWriteSchema.parse({ id: ID, setting: 'indoors' });
  assert.equal(written.outdoor_kind, null);
  assert.equal(written.greenhouse_kind, null);
  assert.equal(written.name, null);
});

await test('a garden object without the id its phone gave it is refused', () => {
  assert.equal(spaceWriteSchema.safeParse({ setting: 'indoors' }).success, false);
});

await test('a note on how a plant started is kept only with other', () => {
  const plant = { id: ID, container_id: ID, plant_id: 'basil' };
  const accepts = (startedAs: string | null, note: string | null) =>
    plantingWriteSchema.safeParse({ ...plant, started_as: startedAs, started_as_note: note })
      .success;
  assert.equal(accepts('other', 'x'.repeat(200)), true);
  assert.equal(accepts('other', null), true);
  assert.equal(accepts('other', 'x'.repeat(201)), false);
  assert.equal(accepts('seed', 'From a friend'), false);
  assert.equal(accepts(null, 'From a friend'), false);
  assert.equal(plantingWriteSchema.parse(plant).started_as_note, null);
});

await test('an omitted time stays null', () => {
  const written = timeWriteSchema.parse({});
  assert.equal(written.amount, null);
  assert.equal(written.unit, null);
  assert.equal(written.period, null);
});

await test('two hours a day is not read as two minutes', () => {
  const written = timeWriteSchema.parse({ amount: 2, unit: 'hour', period: 'day' });
  assert.deepEqual(written, { amount: 2, unit: 'hour', period: 'day' });
});

await test('a time once a week is not spread over the week', () => {
  const written = timeWriteSchema.parse({ amount: 45, unit: 'minute', period: 'once_a_week' });
  assert.equal(written.period, 'once_a_week');
});

await test('setup answers nobody gave stay null in a whole garden', () => {
  const written = gardenWriteSchema.parse({
    place: {
      lookup_name: 'Nairobi, Nairobi County',
      latitude: -1.28,
      longitude: 36.81,
      timezone: 'Africa/Nairobi',
      country_code: 'KE',
    },
    time: {},
    spaces: [{ id: ID, setting: 'indoors', containers: [] }],
  });
  assert.equal(written.already_growing, null);
  assert.equal(written.garden_description, null);
  assert.equal(written.place.location_source, null);
});

await test('an omitted journal note stays null', () => {
  const written = journalAnswerWriteSchema.parse({
    task_id: ID,
    outcome: 'done',
  });
  assert.equal(written.reason, null);
  assert.equal(written.note, null);
});
