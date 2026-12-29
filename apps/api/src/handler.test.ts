import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

import { plantRecordSchema, type PlantRecord } from '@trellis/catalogue/pure';

import { createProductAnalytics } from './analytics.js';
import { CATALOGUE_VERSION } from './catalogue-view.js';
import type { ApiDependencies } from './dependencies.js';
import { handleApi } from './handler.js';

const SOURCE = {
  publisher: 'Example station',
  title: 'A sourced note',
  url: 'https://example.invalid/note',
  locator: 'table 1',
  written_for_region: null,
};

const BASIL: PlantRecord = plantRecordSchema.parse({
  id: 'basil',
  names: { en: 'Basil' },
  identity: { kind: 'generic', species: null, cultivar: null },
  started_as: { methods: ['seed'], sources: [SOURCE] },
  place_needs: {
    sun: 'full sun',
    frost: null,
    heat: null,
    season_length_days: null,
    grows_in_container: true,
    grows_in_ground: true,
    grows_indoors: true,
    sources: [SOURCE],
  },
  spacing: null,
  container: null,
  companions: null,
  jobs: { names: ['sow'], sources: [SOURCE] },
  risks: null,
});

const BANANA: PlantRecord = plantRecordSchema.parse({
  id: 'banana',
  names: { en: 'Banana' },
  identity: { kind: 'generic', species: null, cultivar: null },
  started_as: null,
  place_needs: null,
  spacing: null,
  container: null,
  companions: null,
  jobs: null,
  risks: null,
});

await test('GET /catalogue needs no session and still answers while unpublished', async () => {
  const body = await getJson('/catalogue');
  assert.equal(body.catalogue_version, 'unpublished');
  assert.equal(CATALOGUE_VERSION, 'unpublished');
  assert.deepEqual(
    body.plants.map((plant) => plant.name),
    ['Basil', 'Banana'],
  );
  const basil = body.plants[0];
  assert.ok(basil);
  assert.equal(basil.place_needs?.grows_indoors, true);
  assert.equal(JSON.stringify(body).includes('"sources"'), false);
  assert.equal(body.plants[1]?.place_needs, null);
});

await test('GET /catalogue search matches a listed name', async () => {
  const body = await getJson('/catalogue?q=ban');
  assert.deepEqual(
    body.plants.map((plant) => plant.id),
    ['banana'],
  );
});

await test('GET /catalogue/:id needs no session', async () => {
  const body = await getJson('/catalogue/basil');
  assert.equal(body.id, 'basil');
  assert.equal(body.names.en, 'Basil');
  assert.equal(body.catalogue_version, 'unpublished');
  assert.equal(JSON.stringify(body).includes('"sources"'), false);
});

interface CatalogueListBody {
  readonly catalogue_version: string;
  readonly plants: readonly {
    readonly id: string;
    readonly name: string;
    readonly place_needs: {
      readonly grows_indoors: boolean | null;
    } | null;
  }[];
}

interface CataloguePlantBody {
  readonly id: string;
  readonly names: { readonly en: string };
  readonly catalogue_version: string;
  readonly place_needs: { readonly grows_indoors: boolean | null } | null;
}

async function getJson(path: string): Promise<CatalogueListBody & CataloguePlantBody> {
  const server = http.createServer((request, response) => {
    void handleApi(testDeps(), request, response);
  });
  await listen(server);
  try {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('The test API did not bind a port.');
    }
    const response = await fetch(`http://127.0.0.1:${String(address.port)}${path}`);
    assert.equal(response.status, 200);
    return (await response.json()) as CatalogueListBody & CataloguePlantBody;
  } finally {
    await close(server);
  }
}

function testDeps(): ApiDependencies {
  return {
    env: {
      SUPABASE_URL: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      posthog: null,
    },
    store: unusedStore(),
    photos: unusedPhotos(),
    catalogue: [BASIL, BANANA],
    clock: () => new Date('2026-04-01T00:00:00.000Z'),
    flags: unusedFlags(),
    analytics: createProductAnalytics(null),
  };
}

function unusedPhotos(): ApiDependencies['photos'] {
  return new Proxy({} as ApiDependencies['photos'], {
    get() {
      throw new Error('The public catalogue must not read photos.');
    },
  });
}

function unusedStore(): ApiDependencies['store'] {
  return new Proxy({} as ApiDependencies['store'], {
    get() {
      throw new Error('The public catalogue must not read the garden store.');
    },
  });
}

function unusedFlags(): ApiDependencies['flags'] {
  return new Proxy({} as ApiDependencies['flags'], {
    get() {
      throw new Error('The public catalogue must not read flags.');
    },
  });
}

function listen(server: http.Server): Promise<void> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });
}

function close(server: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}
