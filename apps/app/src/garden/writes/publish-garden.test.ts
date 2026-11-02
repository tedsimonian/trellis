import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { NewGarden } from '@trellis/db/garden-write';
import { positiveInt, type TimeInvestment } from '@trellis/domain';

import { SEEDED_SEASON } from '../../generated/seeded-season';
import { writeGarden, type CreateGardenCall } from './publish-garden';

const THREE_HOURS: TimeInvestment = { amount: positiveInt(3), unit: 'hour', period: 'week' };

async function sentWeek(firstGarden: boolean): Promise<NewGarden['time_investment']> {
  let sent: NewGarden | null = null;
  const call: CreateGardenCall = (garden) => {
    sent = garden;
    return Promise.resolve({ data: null, error: null });
  };
  const [space] = SEEDED_SEASON.spaces;
  assert.ok(space);
  await writeGarden(call, {
    space,
    cell: SEEDED_SEASON.climate,
    crops: new Map(Object.entries(SEEDED_SEASON.crops)),
    timeInvestment: THREE_HOURS,
    firstGarden,
  });
  assert.ok(sent);
  return (sent as NewGarden).time_investment;
}

void test('setting up the first garden writes the time the gardener gave', async () => {
  assert.deepEqual(await sentWeek(true), THREE_HOURS);
});

void test('a garden added beside one the account holds leaves the time alone', async () => {
  assert.equal(await sentWeek(false), null);
});
