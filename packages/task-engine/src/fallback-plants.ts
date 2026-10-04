import { readinessMarkFor } from '@trellis/domain';

import { canBeBoughtAsPlants, plantNeedFor, type SupplyNeed } from './acquire.js';
import { sowingShutOn } from './closed-sowing.js';
import type { GenerationContext, ResolvedPlanting } from './context.js';

function fallsBackToPlants(context: GenerationContext, item: ResolvedPlanting): boolean {
  return (
    canBeBoughtAsPlants(item.crop) &&
    readinessMarkFor(item.planting, 'plant') !== 'have_it' &&
    sowingShutOn(context, item) !== null
  );
}

function plantInsteadOfSeed(context: GenerationContext, item: ResolvedPlanting): SupplyNeed[] {
  const need = plantNeedFor(context, [item]);
  return need?.supply === 'plant' ? [{ ...need, afterTheSowingClosed: true }] : [];
}

export function fallbackPlantNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return items
    .filter((item) => fallsBackToPlants(context, item))
    .flatMap((item) => plantInsteadOfSeed(context, item));
}
