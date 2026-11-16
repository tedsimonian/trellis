import { addDays } from '@trellis/domain';

import { hardeningDaysOf } from './bought-plant-hardening.js';
import type { GenerationContext, ResolvedPlanting } from './context.js';
import { plantOutDate, sharedHardeningStart } from './dates.js';

function ownHardeningOffOpens(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const days = hardeningDaysOf(context, item);
  const plantOut = plantOutDate(context, item);
  if (days === null || plantOut === null) return null;
  return addDays(plantOut, -days);
}

export function hardeningOffOpens(context: GenerationContext, item: ResolvedPlanting): Date | null {
  return sharedHardeningStart(context, item, ownHardeningOffOpens);
}
