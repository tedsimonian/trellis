import { addDays, type HeldReason, lastDayHasPassed, readinessMarkFor } from '@trellis/domain';

import {
  acquisitionDates,
  canBeBoughtAsPlants,
  plantNeedFor,
  seedNeeds,
  type SupplyNeed,
} from './acquire.js';
import { sowingShutNoteFor, sowingShutOn } from './closed-sowing.js';
import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { wantsSupply } from './supply.js';

function fallsBackToPlants(context: GenerationContext, item: ResolvedPlanting): boolean {
  return (
    canBeBoughtAsPlants(item.crop, context.space.exposure) &&
    readinessMarkFor(item.planting, 'plant') !== 'have_it' &&
    sowingShutOn(context, item) !== null
  );
}

function lastDayToCrop(context: GenerationContext, need: SupplyNeed & { supply: 'plant' }): Date {
  const { crop } = need.item;
  const lastOut = lastPlantingOutThatCrops(context, crop, passDay(context).getUTCFullYear());
  if (lastOut === null || need.hardeningDays === null) return need.usableUntil;
  const lastInHand = addDays(lastOut, -need.hardeningDays);
  return lastInHand.getTime() < need.usableUntil.getTime() ? lastInHand : need.usableUntil;
}

function neededThisYear(context: GenerationContext, neededOn: Date): Date {
  const today = passDay(context);
  return neededOn.getUTCFullYear() > today.getUTCFullYear() ? today : neededOn;
}

function plantInsteadOfSeed(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): (SupplyNeed & { supply: 'plant' })[] {
  const need = plantNeedFor(context, group);
  if (need?.supply !== 'plant') return [];
  const usableUntil = lastDayToCrop(context, need);
  if (lastDayHasPassed(usableUntil, passDay(context))) return [];
  const neededOn = neededThisYear(context, need.neededOn);
  return [{ ...need, neededOn, usableUntil, standsInFor: group.map((item) => item.planting.id) }];
}

function fallbackGroups(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly (readonly ResolvedPlanting[])[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const item of items.filter((one) => fallsBackToPlants(context, one))) {
    const group = byCrop.get(item.planting.crop_slug) ?? [];
    group.push(item);
    byCrop.set(item.planting.crop_slug, group);
  }
  for (const item of items.filter((one) => wantsSupply(one.planting, 'plant'))) {
    byCrop.get(item.planting.crop_slug)?.push(item);
  }
  return [...byCrop.values()];
}

function fallbackPlantNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly (SupplyNeed & { supply: 'plant' })[] {
  return fallbackGroups(context, items).flatMap((group) => plantInsteadOfSeed(context, group));
}

export function withFallbackPlants(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  needs: readonly SupplyNeed[],
): readonly SupplyNeed[] {
  const fallbacks = fallbackPlantNeeds(context, items);
  const replaced = new Set(fallbacks.map((need) => need.item.planting.crop_slug));
  const boughtFor = new Set(fallbacks.flatMap((need) => need.standsInFor ?? []));
  const kept = needs.filter(
    (need) =>
      need.supply !== 'seed' &&
      (need.supply !== 'plant' || !replaced.has(need.item.planting.crop_slug)),
  );
  const stillSown = items.filter((item) => !boughtFor.has(item.planting.id));
  return [...seedNeeds(context, stillSown), ...kept, ...fallbacks];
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
