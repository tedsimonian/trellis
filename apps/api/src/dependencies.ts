import type { PlantRecord } from '@trellis/catalogue/pure';

import type { ProductAnalytics } from './analytics.js';
import type { ClimateLookup } from './climate.js';
import type { Clock } from './clock.js';
import type { ApiEnv } from './env.js';
import type { FlagService } from './flags.js';
import type { GardenStore } from './store.js';

export interface ApiDependencies {
  readonly env: ApiEnv;
  readonly store: GardenStore;
  readonly catalogue: readonly PlantRecord[];
  readonly clock: Clock;
  readonly flags: FlagService;
  readonly climateFor: ClimateLookup;
  readonly analytics: ProductAnalytics;
}
