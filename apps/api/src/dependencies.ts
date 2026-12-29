import type { PlantRecord } from '@trellis/catalogue/pure';

import type { ProductAnalytics } from './analytics.js';
import type { Clock } from './clock.js';
import type { CrashReports } from './crash-reports.js';
import type { ApiEnv } from './env.js';
import type { FlagService } from './flags.js';
import type { PhotoStore } from './photo-store.js';
import type { GardenStore } from './store.js';

export interface ApiDependencies {
  readonly env: ApiEnv;
  readonly store: GardenStore;
  readonly photos: PhotoStore;
  readonly catalogue: readonly PlantRecord[];
  readonly clock: Clock;
  readonly flags: FlagService;
  readonly analytics: ProductAnalytics;
  readonly crashes: CrashReports;
}
