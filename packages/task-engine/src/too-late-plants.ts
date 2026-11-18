import { addDays, parseIsoDate, type Planting, type TooLateToCropReason } from '@trellis/domain';
import { sowingOverForTheYear } from './sowing/closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from './context.js';
import { plantOutDate, seasonQueryIn } from './dates.js';
import { plantsStillInTime } from './fallback-plants.js';
import { hardeningRunFor } from './hardening/bought-plant-hardening.js';
import { projectedPlantingOut } from './hardening/hardening.js';
import { lastPlantingOutBeforeTheCropEnds, tooLateToCrop } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';
import { isUnderCover } from './stage.js';
function plantsOutOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  springPlantOut: Date,
): Date {
  const schedule = hardensOffIn(context.space.exposure) ? hardeningRunFor(context, resolved) : null;
  const remaining =
    schedule === null
      ? 0
      : Math.max(0, schedule.length - resolved.planting.hardening_off_days_done);
  return projectedPlantingOut(springPlantOut, passDay(context), remaining);
}

export interface LatePlants {
  readonly reason: TooLateToCropReason;
  readonly plantOut: Date;
}

export function latePlantsOf(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): LatePlants | null {
  const { crop, planting } = resolved;
  const springPlantOut = plantOutDate(context, resolved);
  if (springPlantOut === null || !isUnderCover(crop, planting)) return null;
  const plantOut = plantsOutOn(context, resolved, springPlantOut);
  const reason = tooLateToCrop(seasonQueryIn(context, crop), plantOut);
  return reason === null ? null : { reason, plantOut };
}

export function cropsThisYearIn(
  context: GenerationContext,
): (resolved: ResolvedPlanting) => boolean {
  return (resolved) => latePlantsOf(context, resolved) === null;
}

function laterOf(left: Date, right: Date): Date {
  return left.getTime() > right.getTime() ? left : right;
}

function plannedOn(planting: Planting): Date {
  return parseIsoDate(planting.stage_entered_on);
}

function lastTrayDayOfItsStart(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  const { crop, planting } = resolved;
  if (planting.status !== 'active' || !isUnderCover(crop, planting)) return null;
  const started = parseIsoDate(planting.started_on ?? planting.stage_entered_on);
  return notAfter(
    lastPlantingOutBeforeTheCropEnds(seasonQueryIn(context, crop), started.getUTCFullYear()),
    started,
  );
}

function notAfter(last: Date | null, day: Date): Date | null {
  return last === null || day.getTime() > last.getTime() ? null : last;
}

function trayDayThatHoldsIt(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  if (latePlantsOf(context, resolved) !== null) return passDay(context);
  const last = lastTrayDayOfItsStart(context, resolved);
  return last === null ? null : addDays(last, 1);
}

function heldFromTheTrayDay(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const from = trayDayThatHoldsIt(context, resolved);
  if (from === null) return null;
  const startDay = laterOf(from, plannedOn(resolved.planting));
  return startDay.getTime() > passDay(context).getTime() ? null : startDay;
}

function heldFromTheSowingClose(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  const closedOn = sowingOverForTheYear(context, resolved);
  if (closedOn === null || plantsStillInTime(context, resolved, cropsThisYearIn(context)))
    return null;
  return addDays(closedOn, 1);
}

function isPlannedOrActive(planting: Planting): boolean {
  return planting.status === 'planned' || planting.status === 'active';
}

export function heldForGoodFrom(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  if (!isPlannedOrActive(resolved.planting)) return null;
  return heldFromTheSowingClose(context, resolved) ?? heldFromTheTrayDay(context, resolved);
}
