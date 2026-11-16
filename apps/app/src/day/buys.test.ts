import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GardenSpace, Task } from '@trellis/domain';

import { withBuysBundled } from './buys';

const METRIC = { length: 'metric', temperature: 'celsius' } as const;

function mixBuy(id: string, plantingId: string, litres: number): Task {
  return {
    id,
    planting_id: plantingId,
    garden_space_id: 'patio',
    template_id: 'acquire.growing_medium',
    headline: id,
    window_start: new Date('2028-04-01T00:00:00.000Z'),
    window_end: new Date('2028-04-21T00:00:00.000Z'),
    weather_dependent: false,
    urgency: 'normal',
    status: 'released',
    slot_values: { medium_name: 'potting mix', medium_volume: litres },
  } as unknown as Task;
}

const patio = {
  id: 'patio',
  containers: [
    { id: 'pots', quantity: 3 },
    { id: 'window-box', quantity: 1 },
  ],
  plantings: [
    { id: 'basil', container_id: 'pots' },
    { id: 'parsley', container_id: 'window-box' },
  ],
} as unknown as GardenSpace;

void test('the mix card counts every planter a record holds, not the records', () => {
  const buys = [mixBuy('basil-mix', 'basil', 30), mixBuy('parsley-mix', 'parsley', 20)];
  const [card] = withBuysBundled(buys, {}, null, { units: METRIC, spaces: [patio] });
  assert.equal(card?.headline, 'Get potting mix for 4 planters');
});
