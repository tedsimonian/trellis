import type { CalendarDay } from './brands.js';

export const HELD_REASON_KINDS = [
  'sowing_opens',
  'sowing_shut',
  'rain_covers_watering',
  'rain_fell',
  'watered_recently',
  'list_opens',
  'too_late_to_crop',
  'sowing_waits_for_warmth',
  'sowing_waits_for_cooler_days',
  'plant_out_waits_for_warm_nights',
  'hardening_waits_for_weather',
] as const;

export type HeldReasonKind = (typeof HELD_REASON_KINDS)[number];

export interface SowingRange {
  readonly opens_on: CalendarDay;
  readonly last_sowing_on: CalendarDay;
}

export interface SowingOpensReason {
  readonly kind: 'sowing_opens';
  readonly opens_on: CalendarDay;
  readonly indoors: SowingRange | null;
  readonly outdoors: SowingRange | null;
}

export interface SowingShutReason {
  readonly kind: 'sowing_shut';
  readonly shut_on: CalendarDay;
  readonly next_chance_on: CalendarDay | null;
}

export interface RainCoversWateringReason {
  readonly kind: 'rain_covers_watering';
  readonly forecast_days: number;
}

export type RainMeasuredBy = 'gauge' | 'forecast';

export interface RainFellReason {
  readonly kind: 'rain_fell';
  readonly measured_by: RainMeasuredBy;
  readonly days: number;
  readonly forecast_days: number;
}

export interface WateredRecentlyReason {
  readonly kind: 'watered_recently';
  readonly days_ago: number;
  readonly cadence_days: number;
}

export interface ListOpensReason {
  readonly kind: 'list_opens';
  readonly opens_on: CalendarDay;
}

export interface TooLateToCropReason {
  readonly kind: 'too_late_to_crop';
  readonly needs_days: number;
  readonly left_days: number;
}

export interface SowingWaitsForWarmthReason {
  readonly kind: 'sowing_waits_for_warmth';
}

export interface SowingWaitsForCoolerDaysReason {
  readonly kind: 'sowing_waits_for_cooler_days';
}

export interface PlantOutWaitsForWarmNightsReason {
  readonly kind: 'plant_out_waits_for_warm_nights';
}

export type HardeningWeatherCause =
  'frost' | 'frost_unknown' | 'cold_night' | 'cold_day' | 'warmth_unknown' | 'rain';

export interface HardeningWaitsForWeatherReason {
  readonly kind: 'hardening_waits_for_weather';
  readonly cause: HardeningWeatherCause;
}

export type HeldReason =
  | SowingOpensReason
  | SowingShutReason
  | RainCoversWateringReason
  | RainFellReason
  | WateredRecentlyReason
  | ListOpensReason
  | TooLateToCropReason
  | SowingWaitsForWarmthReason
  | SowingWaitsForCoolerDaysReason
  | PlantOutWaitsForWarmNightsReason
  | HardeningWaitsForWeatherReason;

export interface HeldNote {
  readonly planting_id: string;
  readonly reason: HeldReason;
}
