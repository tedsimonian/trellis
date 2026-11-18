import {
  addDays,
  differenceInDays,
  formatIsoDate,
  keepsAnOutdoorSeason,
  type TooLateToCropReason,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import {
  daysFromSowingToHarvest,
  firstAutumnFrostFor,
  frostThatEndsTheCropFor,
  plantOutDay,
  type SeasonQuery,
} from './dates.js';
import { endOfTheGrowingSeason, frostCalendarAt } from './frost/frost-anchor.js';

export function daysFromPlantingOutToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'transplant') return maturity;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (lead === undefined || daysFromSowingToHarvest(crop) === null) return null;
  return Math.max(0, maturity - Math.round(lead.min * DAYS_PER_WEEK));
}

export function lastPlantingOutThatCrops(query: SeasonQuery, year: number): Date | null {
  if (!keepsAnOutdoorSeason(query.place)) return null;
  if (cropEndFor(query, year) === null) return nextSpringPlantOut(query, year);
  return lastPlantingOutBeforeTheFirstFrost(query, year);
}

function nextSpringPlantOut(query: SeasonQuery, year: number): Date | null {
  return plantOutDay(query, year + 1);
}

function lastPlantingOutBeforeTheFirstFrost(query: SeasonQuery, year: number): Date {
  const seasonEnd = endOfTheGrowingSeason(frostCalendarAt(query.climate, query.place), year);
  const needs = daysFromPlantingOutToHarvest(query.crop);
  if (needs === null) return seasonEnd;
  return earlierOf(addDays(firstAutumnFrostFor(query, year), -needs), seasonEnd);
}

function earlierOf(left: Date, right: Date): Date {
  return left.getTime() < right.getTime() ? left : right;
}

function cropEndFor(query: SeasonQuery, year: number): Date | null {
  if (!keepsAnOutdoorSeason(query.place)) return null;
  return frostThatEndsTheCropFor(query, year);
}

export function lastPlantingOutBeforeTheCropEnds(query: SeasonQuery, year: number): Date | null {
  const needs = daysFromPlantingOutToHarvest(query.crop);
  const end = cropEndFor(query, year);
  return needs === null || end === null ? null : addDays(end, -needs);
}

export function tooLateToCrop(query: SeasonQuery, plantedOutOn: Date): TooLateToCropReason | null {
  const year = plantedOutOn.getUTCFullYear();
  const needs = daysFromPlantingOutToHarvest(query.crop);
  const end = cropEndFor(query, year);
  if (needs === null || end === null) return null;
  if (plantedOutOn.getTime() <= addDays(end, -needs).getTime()) return null;
  const left = differenceInDays(plantedOutOn, end);
  return { kind: 'too_late_to_crop', needs_days: needs, left_days: Math.max(0, left) };
}

export function tooLateWords(reason: TooLateToCropReason, plantedOutOn: Date): string {
  return `too late this year: a plant set out on ${formatIsoDate(plantedOutOn)} has ${String(reason.left_days)} days before the first frost and this crop needs ${String(reason.needs_days)} days from planting out`;
}
