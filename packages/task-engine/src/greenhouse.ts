import {
  GREENHOUSE_SUNNY_DAY_FRACTION,
  type ForecastDay,
  type ForecastDays,
  type GardenSpace,
  type GreenhouseProfile,
} from '@trellis/domain';
import type { CropRecord, GreenhouseTarget } from '@trellis/crop-schema/pure';

/** A lower bound: the bottom of the published 10 to 20 F rise a ventilated greenhouse runs in extreme heat. https://farm-energy.extension.org/greenhouse-ventilation/ */
const VENTED_GREENHOUSE_MINIMUM_RISE_C = 5.6;

const READABLE_THERMOMETERS: ReadonlySet<GreenhouseProfile['thermometer']> = new Set([
  'min_max_thermometer',
  'digital_hygrometer',
]);

export function greenhouseProfileOf(space: GardenSpace): GreenhouseProfile | null {
  if (space.exposure !== 'greenhouse') return null;
  return space.greenhouse ?? null;
}

export interface VentCeiling {
  readonly crop: CropRecord;
  readonly target: GreenhouseTarget;
}

export function firstToSuffer(candidates: readonly VentCeiling[]): VentCeiling | null {
  let lowest: VentCeiling | null = null;
  for (const candidate of candidates) {
    const ceiling = candidate.target.ventilation_trigger_temp_c;
    if (lowest === null || ceiling < lowest.target.ventilation_trigger_temp_c) lowest = candidate;
  }
  return lowest;
}

export function brightness(day: ForecastDay): 'unknown' | 'bright' | 'dull' {
  if (day.sunshine_fraction === null) return 'unknown';
  return day.sunshine_fraction >= GREENHOUSE_SUNNY_DAY_FRACTION ? 'bright' : 'dull';
}

/**
 * Reports whether a vented greenhouse reaches the crop's vent ceiling, adding to the outdoor high
 * the bottom of the published 10 to 20 F rise a ventilated house runs in extreme heat.
 */
function reachesCeiling(outdoorMaxC: number, ceilingC: number): boolean {
  return outdoorMaxC + VENTED_GREENHOUSE_MINIMUM_RISE_C >= ceilingC;
}

export function callsForVenting(day: ForecastDay, ceilingC: number): boolean {
  return brightness(day) === 'bright' && reachesCeiling(day.temperature_max_c, ceilingC);
}

export function lastDayOfTheVentingSpell(
  days: ForecastDays,
  from: ForecastDay,
  ceilingC: number,
): ForecastDay {
  let last = from;
  let next = days.dayAfter(from.date);
  while (next !== undefined && callsForVenting(next, ceilingC)) {
    last = next;
    next = days.dayAfter(next.date);
  }
  return last;
}

export function hasReadableThermometer(profile: GreenhouseProfile): boolean {
  return READABLE_THERMOMETERS.has(profile.thermometer);
}

export function heaterCoversNight(profile: GreenhouseProfile, outdoorMinC: number): boolean {
  if (profile.heating === 'none') return false;
  const setPoint = profile.heater_set_point_c;
  if (setPoint === undefined) return true;
  return outdoorMinC >= setPoint;
}

export function ventingIsManual(profile: GreenhouseProfile): boolean {
  return profile.ventilation === 'manual_vents_only';
}

export function isUnheated(space: GardenSpace): boolean {
  return space.exposure === 'greenhouse' && (space.greenhouse?.heating ?? 'none') === 'none';
}

export function greenhouseTargetFor(
  crop: CropRecord,
  stageKey: string,
): GreenhouseTarget | undefined {
  return crop.greenhouse.targets.find((target) => target.stage_key === stageKey);
}
