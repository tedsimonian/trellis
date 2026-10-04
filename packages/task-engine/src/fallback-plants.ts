import { type HeldReason, lastDayHasPassed, readinessMarkFor } from '@trellis/domain';

import {
  acquisitionDates,
  canBeBoughtAsPlants,
  plantNeedFor,
  type SupplyNeed,
} from './acquire.js';
import { sowingShutNoteFor, sowingShutOn } from './closed-sowing.js';
import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';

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

function plantsStillInTime(context: GenerationContext, item: ResolvedPlanting): boolean {
  const day = passDay(context);
  return fallbackPlantNeeds(context, [item]).some(
    (need) => !lastDayHasPassed(acquisitionDates(need, day).inHandBy, day),
  );
}

export function sowingShutNote(
  context: GenerationContext,
  item: ResolvedPlanting,
): HeldReason | null {
  return plantsStillInTime(context, item) ? null : sowingShutNoteFor(context, item);
}
