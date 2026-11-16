import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Task } from '@trellis/domain';

import { withBuysBundled } from './buys';
import { listDay } from './listing';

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

function seedBuy(name: string): Task {
  return {
    ...mixBuy(name, name, 0),
    template_id: 'acquire.seed.sowing_open',
    headline: `Get ${name} seeds`,
    slot_values: { plant_name: name },
  };
}

void test('a seed bought apart and then the rest of its card each show once as bought', () => {
  const buys = ['carrot', 'lettuce', 'pea', 'radish'].map(seedBuy);
  const listed = {
    date: calendarDay('2028-04-20'),
    tasks: [
      { id: 'carrot', headline: 'Get seeds: carrot, lettuce, pea, radish', work: null },
      { id: 'lettuce', headline: 'Get seeds: lettuce, pea, radish', work: null },
    ],
  };
  const answers = { carrot: 'done', lettuce: 'done', pea: 'done', radish: 'done' } as const;
  const day = withBuysBundled(buys, answers, listed, { units: METRIC, spaces: [] });
  const { rows } = listDay(day, listed, answers);
  const headlines = rows.map((row) => (row.answer === null ? row.task.headline : row.headline));
  for (const name of ['carrot', 'lettuce', 'pea', 'radish']) {
    assert.equal(headlines.filter((headline) => headline.includes(name)).length, 1, name);
  }
});
