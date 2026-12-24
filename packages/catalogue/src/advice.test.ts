import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adviceFor } from './advice.js';
import { plantRecordSchema, type PlantRecord } from './schema.js';

const LISTED_ONLY: PlantRecord = plantRecordSchema.parse({
  id: 'listed-plant',
  names: { en: 'Listed plant' },
  identity: { kind: 'generic', species: null, cultivar: null },
  started_as: null,
  place_needs: null,
  spacing: null,
  container: null,
  companions: null,
  jobs: null,
  risks: null,
});

const SOURCE = {
  publisher: 'Example station',
  title: 'A sourced note',
  url: 'https://example.invalid/note',
  locator: 'table 1',
  written_for_region: null,
};

await test('a listed plant with no sourced groups is not advised', () => {
  assert.equal(adviceFor(LISTED_ONLY).advice_withheld, true);
});

await test('advice stays withheld when a required group is still missing', () => {
  const record = plantRecordSchema.parse({
    ...LISTED_ONLY,
    started_as: { methods: ['seed'], sources: [SOURCE] },
    place_needs: {
      sun: null,
      frost: null,
      heat: null,
      season_length_days: null,
      grows_in_container: null,
      grows_in_ground: null,
      grows_indoors: null,
      sources: [SOURCE],
    },
  });
  assert.equal(adviceFor(record).advice_withheld, true);
});

await test('advice is allowed only when start, place, and jobs are sourced', () => {
  const record = plantRecordSchema.parse({
    ...LISTED_ONLY,
    started_as: { methods: ['seed'], sources: [SOURCE] },
    place_needs: {
      sun: null,
      frost: null,
      heat: null,
      season_length_days: null,
      grows_in_container: null,
      grows_in_ground: null,
      grows_indoors: null,
      sources: [SOURCE],
    },
    jobs: { names: ['sow'], sources: [SOURCE] },
  });
  assert.equal(adviceFor(record).advice_withheld, false);
  assert.equal(record.place_needs?.sun, null);
});
