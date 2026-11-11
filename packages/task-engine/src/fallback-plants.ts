import {
  addDays,
  calendarOf,
  type HeldReason,
  lastDayHasPassed,
  readinessMarkFor,
} from '@trellis/domain';

import { acquisitionDates, plantNeedFor, seedNeeds, type SupplyNeed } from './supply-needs.js';
import { canBeBoughtAsPlants } from './bought-plants.js';
import { sowingShutNoteFor, sowingShutOn } from './closed-sowing.js';
import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { wantsSupply } from './supply.js';

type CropsThisYear = (item: ResolvedPlanting) => boolean;

function fallsBackToPlants(
  context: GenerationContext,
  item: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): boolean {
  return (
    cropsThisYear(item) &&
    canBeBoughtAsPlants(item.crop, context.space.exposure) &&
    readinessMarkFor(item.planting, 'plant') !== 'have_it' &&
    sowingShutOn(context, item) !== null
  );
}

function lastPlantingOutThisSeason(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const year = passDay(context).getUTCFullYear();
  const lastOut = lastPlantingOutThatCrops(context, item.crop, year);
  const seasonEnd = endOfTheGrowingSeason(context.climate, calendarOf(context.space), year);
  return lastOut === null || lastOut.getTime() <= seasonEnd.getTime() ? lastOut : seasonEnd;
}

function lastDayToCrop(context: GenerationContext, need: SupplyNeed & { supply: 'plant' }): Date {
  const lastOut = lastPlantingOutThisSeason(context, need.item);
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
  cropsThisYear: CropsThisYear,
): readonly (readonly ResolvedPlanting[])[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const item of items.filter((one) => fallsBackToPlants(context, one, cropsThisYear))) {
    const group = byCrop.get(item.planting.crop_slug) ?? [];
    group.push(item);
    byCrop.set(item.planting.crop_slug, group);
  }
  for (const item of items.filter((one) => wantsSupply(one.crop, one.planting, 'plant'))) {
    byCrop.get(item.planting.crop_slug)?.push(item);
  }
  return [...byCrop.values()];
}

function fallbackPlantNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  cropsThisYear: CropsThisYear,
): readonly (SupplyNeed & { supply: 'plant' })[] {
  return fallbackGroups(context, items, cropsThisYear).flatMap((group) =>
    plantInsteadOfSeed(context, group),
  );
}

export function withFallbackPlants(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  needs: readonly SupplyNeed[],
  cropsThisYear: CropsThisYear,
): readonly SupplyNeed[] {
  const fallbacks = fallbackPlantNeeds(context, items, cropsThisYear);
  const replaced = new Set(fallbacks.map((need) => need.item.planting.crop_slug));
  const boughtFor = new Set(fallbacks.flatMap((need) => need.standsInFor ?? []));
  const kept = needs.filter(
    (need) =>
      need.supply !== 'seed' &&
      (need.supply !== 'plant' || !replaced.has(need.item.planting.crop_slug)),
  );
  const stillSown = items.filter(
    (item) =>
      !boughtFor.has(item.planting.id) && sowingShutNote(context, item, cropsThisYear) === null,
  );
  return [...seedNeeds(context, stillSown), ...kept, ...fallbacks];
}

export function plantsStillInTime(
  context: GenerationContext,
  item: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): boolean {
  const day = passDay(context);
  return fallbackPlantNeeds(context, [item], cropsThisYear).some(
    (need) => !lastDayHasPassed(acquisitionDates(need, day).inHandBy, day),
  );
}

export function sowingShutNote(
  context: GenerationContext,
  item: ResolvedPlanting,
  cropsThisYear: CropsThisYear,
): HeldReason | null {
  return plantsStillInTime(context, item, cropsThisYear) ? null : sowingShutNoteFor(context, item);
}
