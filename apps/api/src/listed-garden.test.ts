import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadCatalogue } from '@trellis/catalogue';
import { gardenWriteSchema, type GardenWrite } from '@trellis/garden';

import { splitByCatalogue } from './listed-garden.js';

const { records } = await loadCatalogue();

function gardenGrowing(plantIds: readonly string[]): GardenWrite {
  return gardenWriteSchema.parse({
    place: {
      lookup_name: 'Flagstaff, Arizona',
      latitude: 35.19807,
      longitude: -111.65127,
      timezone: 'America/Phoenix',
      country_code: 'US',
    },
    time: { amount: null, unit: null, period: null },
    already_growing: null,
    garden_description: null,
    spaces: [
      {
        id: crypto.randomUUID(),
        setting: 'outdoors',
        outdoor_kind: 'backyard',
        containers: [
          {
            id: crypto.randomUUID(),
            shape: 'round',
            material: 'clay',
            plantings: plantIds.map((plantId) => ({
              id: crypto.randomUUID(),
              plant_id: plantId,
            })),
          },
        ],
      },
    ],
  });
}

function plantIdsIn(garden: GardenWrite): readonly string[] {
  return garden.spaces.flatMap((space) =>
    space.containers.flatMap((container) => container.plantings.map(({ plant_id }) => plant_id)),
  );
}

await test('a plant the catalogue does not list is named and the rest is kept', () => {
  const split = splitByCatalogue(records, gardenGrowing(['basil', 'beans', 'bean', 'beans']));
  assert.deepEqual(plantIdsIn(split.listed), ['basil', 'bean']);
  assert.deepEqual(split.unknownPlantIds, ['beans']);
});

await test('a garden of listed plants is saved as it was sent', () => {
  const garden = gardenGrowing(['basil']);
  assert.deepEqual(splitByCatalogue(records, garden), { listed: garden, unknownPlantIds: [] });
});
