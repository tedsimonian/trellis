import type { CropRecord } from '@trellis/crop-schema/pure';

import type { Struggle } from './conditions';

export { refusesGrowAnyway } from './conditions';

export interface GrowRequest {
  readonly crop: CropRecord;
  readonly struggle: Struggle | null;
}

export type GrowOutcome = 'picked' | 'no_route' | 'no_room';
