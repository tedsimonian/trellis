import {
  addDays,
  calendarOf,
  differenceInDays,
  formatIsoDate,
  keepsAnOutdoorSeason,
  type ClimateCell,
  type GrowingPlace,
  type TooLateToCropReason,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import type { GenerationContext } from './context.js';
import { daysFromSowingToHarvest, plantOutDay } from './dates.js';
import {
  dateOfFirstAutumnFrost,
  endOfTheGrowingSeason,
  frostThatEndsTheCrop,
} from './frost-anchor.js';

interface SeasonPlace {
  readonly climate: ClimateCell;
  readonly space: GrowingPlace;
}

export function daysFromPlantingOutToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'transplant') return maturity;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (lead === undefined || daysFromSowingToHarvest(crop) === null) return null;
  return Math.max(0, maturity - Math.round(lead.min * DAYS_PER_WEEK));
}

function firstFrostFor(context: SeasonPlace, crop: CropRecord, year: number): Date {
  return dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
}

export function lastPlantingOutThatCrops(
  context: SeasonPlace,
  crop: CropRecord,
  year: number,
): Date | null {
  if (!keepsAnOutdoorSeason(context.space)) return null;
  if (cropEndFor(context, crop, year) === null) return nextSpringPlantOut(context, crop, year);
  return lastPlantingOutBeforeTheFirstFrost(context, crop, year);
}

function nextSpringPlantOut(context: SeasonPlace, crop: CropRecord, year: number): Date | null {
  return plantOutDay({ crop, climate: context.climate, place: context.space }, year + 1);
}

function lastPlantingOutBeforeTheFirstFrost(
  context: SeasonPlace,
  crop: CropRecord,
  year: number,
): Date {
  const seasonEnd = endOfTheGrowingSeason(context.climate, calendarOf(context.space), year);
  const needs = daysFromPlantingOutToHarvest(crop);
  if (needs === null) return seasonEnd;
  return earlierOf(addDays(firstFrostFor(context, crop, year), -needs), seasonEnd);
}

function earlierOf(left: Date, right: Date): Date {
  return left.getTime() < right.getTime() ? left : right;
}

function cropEndFor(context: SeasonPlace, crop: CropRecord, year: number): Date | null {
  if (!keepsAnOutdoorSeason(context.space)) return null;
  return frostThatEndsTheCrop(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
}

export function lastPlantingOutBeforeTheCropEnds(
  context: GenerationContext,
  crop: CropRecord,
  year: number,
): Date | null {
  const needs = daysFromPlantingOutToHarvest(crop);
  const end = cropEndFor(context, crop, year);
  return needs === null || end === null ? null : addDays(end, -needs);
}

export function tooLateToCrop(
  context: SeasonPlace,
  crop: CropRecord,
  plantedOutOn: Date,
): TooLateToCropReason | null {
  const year = plantedOutOn.getUTCFullYear();
  const needs = daysFromPlantingOutToHarvest(crop);
  const end = cropEndFor(context, crop, year);
  if (needs === null || end === null) return null;
  if (plantedOutOn.getTime() <= addDays(end, -needs).getTime()) return null;
  const left = differenceInDays(plantedOutOn, end);
  return { kind: 'too_late_to_crop', needs_days: needs, left_days: Math.max(0, left) };
}

export function tooLateWords(reason: TooLateToCropReason, plantedOutOn: Date): string {
  return `too late this year: a plant set out on ${formatIsoDate(plantedOutOn)} has ${String(reason.left_days)} days before the first frost and this crop needs ${String(reason.needs_days)} days from planting out`;
}
