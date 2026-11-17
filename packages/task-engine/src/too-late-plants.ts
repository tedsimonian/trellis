import { addDays, parseIsoDate, type Planting, type TooLateToCropReason } from '@trellis/domain';
import { sowingOverForTheYear } from './closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from './context.js';
import { plantOutDate } from './dates.js';
import { plantsStillInTime } from './fallback-plants.js';
import { hardeningRunFor } from './bought-plant-hardening.js';
import { projectedPlantingOut } from './hardening.js';
import { lastPlantingOutBeforeTheCropEnds, tooLateToCrop } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';
import { isUnderCover } from './stage.js';
function plantsOutOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  springPlantOut: Date,
): Date {
  const schedule = hardensOffIn(context.space.exposure) ? hardeningRunFor(context, item) : null;
  const remaining =
    schedule === null ? 0 : Math.max(0, schedule.length - item.planting.hardening_off_days_done);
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
  const plantOut = plantsOutOn(context, item, springPlantOut);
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
  return notAfter(
    lastPlantingOutBeforeTheCropEnds(context, crop, started.getUTCFullYear()),
    started,
  );
}

function notAfter(last: Date | null, day: Date): Date | null {
  return last === null || day.getTime() > last.getTime() ? null : last;
}

function trayDayThatHoldsIt(context: GenerationContext, item: ResolvedPlanting): Date | null {
  if (latePlantsOf(context, item) !== null) return passDay(context);
  const last = lastTrayDayOfItsStart(context, item);
  return last === null ? null : addDays(last, 1);
}

function heldFromTheTrayDay(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const from = trayDayThatHoldsIt(context, item);
  if (from === null) return null;
  const startDay = laterOf(from, plannedOn(item.planting));
  return startDay.getTime() > passDay(context).getTime() ? null : startDay;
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
