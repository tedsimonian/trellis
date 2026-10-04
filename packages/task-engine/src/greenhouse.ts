import {
  GREENHOUSE_SUNNY_DAY_FRACTION,
  VENTED_GREENHOUSE_MINIMUM_RISE_C,
  WINDOW_BOUNDS_BY_FAMILY,
  type ForecastDay,
  type ForecastDays,
  type GardenSpace,
  type GreenhouseProfile,
  type GreenhouseReading,
} from '@trellis/domain';
import type { CropRecord, GreenhouseTarget } from '@trellis/crop-schema/pure';

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

const READABLE_THERMOMETERS: ReadonlySet<GreenhouseProfile['thermometer']> = new Set([
  'min_max_thermometer',
  'digital_hygrometer',
]);

const READING_STALE_HOURS = WINDOW_BOUNDS_BY_FAMILY['greenhouse.read'].minHours;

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

// Which days call for the vents, and why a warm spell is asked once: decisions/0042.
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

export function readingAgeHours(readings: readonly GreenhouseReading[], at: Date): number | null {
  let newest: number | null = null;
  for (const reading of readings) {
    const observed = new Date(reading.observed_at).getTime();
    if (Number.isNaN(observed)) continue;
    if (newest === null || observed > newest) newest = observed;
  }
  if (newest === null) return null;
  return (at.getTime() - newest) / MILLISECONDS_PER_HOUR;
}

export function readingIsDue(readings: readonly GreenhouseReading[], at: Date): boolean {
  const age = readingAgeHours(readings, at);
  return age === null || age >= READING_STALE_HOURS;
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
