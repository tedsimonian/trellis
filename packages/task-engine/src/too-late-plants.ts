import { type CropRecord } from '@trellis/crop-schema/pure';
import { addDays, parseIsoDate, type Planting, type TooLateToCropReason } from '@trellis/domain';
import { sowingOverForTheYear } from './closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from './context.js';
import { plantOutDate } from './dates.js';
import { plantsStillInTime } from './fallback-plants.js';
import { hardeningSchedule, projectedPlantingOut } from './hardening.js';
import { lastPlantingOutThatCrops, tooLateToCrop } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';
import { isUnderCover } from './stage.js';
function plantsOutOn(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  springPlantOut: Date,
): Date {
  const days = crop.sowing.hardening_off_days;
  const schedule =
    days === undefined || !hardensOffIn(context.space.exposure)
      ? null
      : hardeningSchedule(Math.round(days.max));
  const remaining =
    schedule === null ? 0 : Math.max(0, schedule.length - planting.hardening_off_days_done);
  return projectedPlantingOut(springPlantOut, passDay(context), remaining);
}

export interface LatePlants {
  readonly reason: TooLateToCropReason;
  readonly plantOut: Date;
}

export function latePlantsOf(
  context: GenerationContext,
  item: ResolvedPlanting,
): LatePlants | null {
  const { crop, planting } = item;
  const springPlantOut = plantOutDate(context, item);
  if (springPlantOut === null || !isUnderCover(crop, planting)) return null;
  const plantOut = plantsOutOn(context, crop, planting, springPlantOut);
  const reason = tooLateToCrop(context, crop, plantOut);
  return reason === null ? null : { reason, plantOut };
}

export function cropsThisYearIn(context: GenerationContext): (item: ResolvedPlanting) => boolean {
  return (item) => latePlantsOf(context, item) === null;
}

function laterOf(left: Date, right: Date): Date {
  return left.getTime() > right.getTime() ? left : right;
}

function plannedOn(planting: Planting): Date {
  return parseIsoDate(planting.stage_entered_on);
}

function lastTrayDayOfItsStart(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const { crop, planting } = item;
  if (planting.status !== 'active' || !isUnderCover(crop, planting)) return null;
  const started = parseIsoDate(planting.started_on ?? planting.stage_entered_on);
  return notAfter(lastPlantingOutThatCrops(context, crop, started.getUTCFullYear()), started);
}

function notAfter(last: Date | null, day: Date): Date | null {
  return last === null || day.getTime() > last.getTime() ? null : last;
}

function lastTrayDayFor(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const late = latePlantsOf(context, item);
  if (late === null) return lastTrayDayOfItsStart(context, item);
  return lastPlantingOutThatCrops(context, item.crop, late.plantOut.getUTCFullYear());
}

function heldFromTheTrayDay(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const last = lastTrayDayFor(context, item);
  if (last === null) return null;
  const from = laterOf(addDays(last, 1), plannedOn(item.planting));
  return from.getTime() > passDay(context).getTime() ? null : from;
}

function heldFromTheSowingClose(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const closedOn = sowingOverForTheYear(context, item);
  if (closedOn === null || plantsStillInTime(context, item, cropsThisYearIn(context))) return null;
  return addDays(closedOn, 1);
}

function isPlannedOrActive(planting: Planting): boolean {
  return planting.status === 'planned' || planting.status === 'active';
}

export function heldForGoodFrom(context: GenerationContext, item: ResolvedPlanting): Date | null {
  if (!isPlannedOrActive(item.planting)) return null;
  return heldFromTheSowingClose(context, item) ?? heldFromTheTrayDay(context, item);
}
