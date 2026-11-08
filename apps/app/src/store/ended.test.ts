import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Planting } from '@trellis/domain';

import type { WireSeededSeason } from '../model/wire-season';
import { reversalsBetween, reversalStands } from '../model/reversals';
import { withPlantingBroughtBack, withPlantingEnded } from './ended';

const TODAY = calendarDay('2027-06-20');
const YESTERDAY = calendarDay('2027-06-19');

const growing = {
  id: 'p1',
  container_id: 'c1',
  crop_slug: 'tomato',
  quantity: 1,
  status: 'active',
  current_stage_key: 'vegetative',
  stage_entered_on: '2027-06-01',
  started_on: '2027-05-01',
  jobs_done: [],
  supply_marks: [],
} as unknown as Planting;

const wireOf = (planting: Planting): WireSeededSeason =>
  ({ spaces: [{ id: 's1', plantings: [planting] }], days: [] }) as unknown as WireSeededSeason;

const endedOn = (day: typeof TODAY): WireSeededSeason =>
  withPlantingEnded(
    wireOf(growing),
    { spaceId: 's1', plantingId: 'p1', ending: 'died', on: day },
    new Set(),
  );

const BACK = { spaceId: 's1', plantingId: 'p1' };

const plantOf = (wire: WireSeededSeason): Planting | undefined => wire.spaces[0]?.plantings[0];

void test('a plant ended today comes back as it was', () => {
  const back = withPlantingBroughtBack(endedOn(TODAY), BACK, TODAY);
  assert.deepEqual(plantOf(back), growing);
});

void test('a plant ended on an earlier day stays ended', () => {
  const ended = endedOn(YESTERDAY);
  assert.equal(withPlantingBroughtBack(ended, BACK, TODAY), ended);
});

void test('bringing a plant back owes the account a step back even if it ends again', () => {
  const ended = endedOn(TODAY);
  const back = withPlantingBroughtBack(ended, BACK, TODAY);
  const owed = reversalsBetween(ended.spaces, back.spaces);
  assert.deepEqual(owed, [{ kind: 'unended', spaceId: 's1', plantingId: 'p1', on: TODAY }]);
  const [reversal] = owed;
  assert.ok(reversal !== undefined);
  assert.equal(reversalStands(back.spaces, reversal), true);
  const endedAgain = withPlantingEnded(
    back,
    { spaceId: 's1', plantingId: 'p1', ending: 'finished', on: TODAY },
    new Set(),
  );
  assert.equal(plantOf(endedAgain)?.status, 'harvested');
  assert.equal(reversalStands(endedAgain.spaces, reversal), true);
});
