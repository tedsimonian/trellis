import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { REPO_ROOT } from '@trellis/config';

import { storedSeasonFrom } from './stored-season';

const SAID_ON = '2027-05-22';

const STORED_SEASONS_DIR = path.join(REPO_ROOT, 'data/fixtures/stored-season');

interface StoredSeasonFixture {
  readonly stored: unknown;
  readonly loads: unknown;
}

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

function storedSeasonFixtures(): readonly (readonly [string, StoredSeasonFixture])[] {
  return readdirSync(STORED_SEASONS_DIR).map((name) => [
    name,
    JSON.parse(readFileSync(path.join(STORED_SEASONS_DIR, name), 'utf8')) as StoredSeasonFixture,
  ]);
}

function lostSeasonMessage(name: string): string {
  return (
    `The season stored in data/fixtures/stored-season/${name} no longer loads as the season it was. ` +
    'A phone reads a stored season that fails to load as no garden, so a returning gardener would ' +
    'be offered setup again. Lift the old shape in storedSeasonFrom and add a fixture of the new ' +
    'shape under data/fixtures/stored-season. Never bump SEASON_KEY: that drops every stored season.'
  );
}

for (const [name, fixture] of storedSeasonFixtures()) {
  void test(`the season stored in ${name} still loads as the season it was`, () => {
    const message = lostSeasonMessage(name);
    let loaded: unknown;
    assert.doesNotThrow(() => {
      loaded = storedSeasonFrom(fixture.stored);
    }, message);
    assert.deepEqual(loaded, fixture.loads, message);
  });
}
