import { addDays, type HeldReason, lastDayHasPassed, readinessMarkFor } from '@trellis/domain';

import { acquisitionDates, plantNeedFor, seedNeeds, type SupplyNeed } from './supply-needs.js';
import { canBeBoughtAsPlants } from './bought-plants.js';
import { sowingShutNoteFor, sowingShutOn } from './sowing/closed-sowing.js';
import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import { seasonQueryIn } from './dates.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { wantsSupply } from './supply.js';

type CropsThisYear = (resolved: ResolvedPlanting) => boolean;

function fallsBackToPlants(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): boolean {
  return (
    cropsThisYear(resolved) &&
    canBeBoughtAsPlants(resolved.crop, context.space.exposure) &&
    readinessMarkFor(resolved.planting, 'plant') !== 'have_it' &&
    sowingShutOn(context, resolved) !== null
  );
}

function lastDayToCrop(context: GenerationContext, need: SupplyNeed & { supply: 'plant' }): Date {
  const { crop } = need.resolved;
  const lastOut = lastPlantingOutThatCrops(
    seasonQueryIn(context, crop),
    passDay(context).getUTCFullYear(),
  );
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
  return [
    { ...need, neededOn, usableUntil, standsInFor: group.map((resolved) => resolved.planting.id) },
  ];
}

function fallbackGroups(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  cropsThisYear: CropsThisYear,
): readonly (readonly ResolvedPlanting[])[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  const fallingBack = resolvedPlantings.filter((resolved) =>
    fallsBackToPlants(context, resolved, cropsThisYear),
  );
  for (const resolved of fallingBack) {
    const group = byCrop.get(resolved.planting.crop_slug) ?? [];
    group.push(resolved);
    byCrop.set(resolved.planting.crop_slug, group);
  }
  const wantingPlants = resolvedPlantings.filter((resolved) => wantsSupply(resolved, 'plant'));
  for (const resolved of wantingPlants) {
    byCrop.get(resolved.planting.crop_slug)?.push(resolved);
  }
  return [...byCrop.values()];
}

function fallbackPlantNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  cropsThisYear: CropsThisYear,
): readonly (SupplyNeed & { supply: 'plant' })[] {
  return fallbackGroups(context, resolvedPlantings, cropsThisYear).flatMap((group) =>
    plantInsteadOfSeed(context, group),
  );
}

export function withFallbackPlants(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  needs: readonly SupplyNeed[],
  cropsThisYear: CropsThisYear,
): readonly SupplyNeed[] {
  const fallbacks = fallbackPlantNeeds(context, resolvedPlantings, cropsThisYear);
  const replaced = new Set(fallbacks.map((need) => need.resolved.planting.crop_slug));
  const boughtFor = new Set(fallbacks.flatMap((need) => need.standsInFor ?? []));
  const kept = needs.filter(
    (need) =>
      need.supply !== 'seed' &&
      (need.supply !== 'plant' || !replaced.has(need.resolved.planting.crop_slug)),
  );
  const stillSown = resolvedPlantings.filter(
    (resolved) =>
      !boughtFor.has(resolved.planting.id) &&
      sowingShutNote(context, resolved, cropsThisYear) === null,
  );
  return [...seedNeeds(context, stillSown), ...kept, ...fallbacks];
}

export function plantsStillInTime(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): boolean {
  const day = passDay(context);
  return fallbackPlantNeeds(context, [resolved], cropsThisYear).some(
    (need) => !lastDayHasPassed(acquisitionDates(need, day).inHandBy, day),
  );
}

export function sowingShutNote(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): HeldReason | null {
  return plantsStillInTime(context, resolved, cropsThisYear)
    ? null
    : sowingShutNoteFor(context, resolved);
}
