import { addDays } from '@trellis/domain';

import { hardeningDaysOf } from './bought-plant-hardening.js';
import type { GenerationContext, ResolvedPlanting } from '../context.js';
import { plantOutDate, sharedHardeningStart } from '../dates.js';

function ownHardeningOffOpens(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const days = hardeningDaysOf(context, resolved);
  const plantOut = plantOutDate(context, resolved);
  if (days === null || plantOut === null) return null;
  return addDays(plantOut, -days);
}

export function hardeningOffOpens(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  return sharedHardeningStart(context, resolved, ownHardeningOffOpens);
}
