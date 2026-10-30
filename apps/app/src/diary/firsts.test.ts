import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firstKindOf, firstsAmong, type Moment } from './firsts';

function moment(id: string, kind: Moment['kind'], group = '2026:radish'): Moment {
  return { id, kind, group };
}

void test('names the stage checks for shoots and no other stage', () => {
  assert.equal(
    firstKindOf({ family: 'observe.confirm', template_id: 'observe.confirm.germinated' }),
    'shoots',
  );
  assert.equal(
    firstKindOf({ family: 'observe.confirm', template_id: 'observe.confirm.flowering' }),
    null,
  );
});

void test('counts every kind of sowing, plant out, thinning and pick', () => {
  const kind = (family: string) => firstKindOf({ family, template_id: `${family}.x` } as never);
  assert.equal(kind('sow.indoor'), 'sowing');
  assert.equal(kind('sow.direct'), 'sowing');
  assert.equal(kind('sow.succession'), 'sowing');
  assert.equal(kind('transplant'), 'plant-out');
  assert.equal(kind('thin'), 'thinning');
  assert.equal(kind('harvest'), 'pick');
  assert.equal(kind('water.outdoor'), null);
});

void test('marks the first of each kind for a crop', () => {
  const firsts = firstsAmong([moment('a', 'pick'), moment('b', 'pick'), moment('c', 'thinning')]);
  assert.deepEqual(
    [...firsts],
    [
      ['a', 'first'],
      ['c', 'first'],
    ],
  );
});

void test('marks the first and second sowing apart, not the third', () => {
  const firsts = firstsAmong([moment('a', 'sowing'), moment('b', 'sowing'), moment('c', 'sowing')]);
  assert.deepEqual(
    [...firsts],
    [
      ['a', 'first'],
      ['b', 'second-sowing'],
    ],
  );
});

void test('starts again for another crop or another year', () => {
  const firsts = firstsAmong([
    moment('a', 'pick'),
    moment('b', 'pick', '2026:lettuce'),
    moment('c', 'pick', '2027:radish'),
  ]);
  assert.deepEqual([...firsts.keys()], ['a', 'b', 'c']);
});
