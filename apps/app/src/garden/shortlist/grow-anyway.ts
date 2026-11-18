import type { CropRecord } from '@trellis/crop-schema/pure';

import { refusesPick } from '../../entitlement/caps';
import { refusesGrowAnyway, type Struggle } from './conditions';

export interface GrowRequest {
  readonly crop: CropRecord;
  readonly struggle: Struggle | null;
}

export type GrowOutcome = 'picked' | 'no_route' | 'no_room';

/**
 * Judges a "grow it anyway" tap before the crop joins the picks.
 *
 * @param plantingsLeft - null when the gardener's plan sets no cap
 */
export function pickOutcome(
  asked: GrowRequest,
  picks: readonly string[],
  plantingsLeft: number | null,
): GrowOutcome {
  if (refusesGrowAnyway(asked.struggle)) return 'no_route';
  if (refusesPick(picks, asked.crop.slug, plantingsLeft)) return 'no_room';
  return 'picked';
}
