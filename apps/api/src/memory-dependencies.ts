import type { ApiDependencies } from './dependencies.js';
import type { GardenStore } from './store.js';

/**
 * Wires the API to nothing outside the process, so a test replaces only the part it checks.
 */
export function createMemoryDependencies(store: GardenStore): ApiDependencies {
  return {
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      posthog: null,
      sentryDsn: 'https://public@example.com/1',
      environment: 'test',
    },
    store,
    photos: unusedPhotos(),
    catalogue: [],
    clock: () => new Date('2026-12-25T00:00:00Z'),
    flags: {
      readingFor: () => Promise.resolve({}),
      readFlag: () => Promise.resolve({ on: false, variant: null }),
    },
    analytics: { capture: () => Promise.resolve() },
    crashes: { report: () => Promise.resolve() },
  };
}

function unusedPhotos(): ApiDependencies['photos'] {
  return new Proxy({} as ApiDependencies['photos'], {
    get() {
      throw new Error('This test must not read photos.');
    },
  });
}
