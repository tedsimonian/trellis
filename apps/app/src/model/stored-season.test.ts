import assert from 'node:assert/strict';
import { test } from 'node:test';

import { storedSeasonFrom } from './stored-season';

const SAID_ON = '2027-05-22';

const savedBeforeTheCount = {
  spaces: [
    {
      id: 's1',
      containers: [],
      plantings: [
        {
          id: 'p1',
          container_id: 'c1',
          crop_slug: 'dill',
          status: 'active',
          current_stage_key: 'sown',
          stage_entered_on: '2027-05-01',
          look_said_not_yet: { stage_key: 'germinated', on: SAID_ON },
        },
      ],
    },
  ],
  crops: {},
  days: [],
  forecast: {},
};

void test('a look saved with no count reads back as no counted Not-yets', () => {
  const [space] = storedSeasonFrom(savedBeforeTheCount).spaces;
  assert.deepEqual(space?.plantings[0]?.look_said_not_yet, {
    stage_key: 'germinated',
    on: SAID_ON,
    past_longest_stay: 0,
  });
});
