import type { CalendarDay } from './brands.js';

export const HELD_REASON_KINDS = [
  'sowing_opens',
  'sowing_shut',
  'rain_covers_watering',
  'watered_recently',
] as const;

export type HeldReasonKind = (typeof HELD_REASON_KINDS)[number];

export interface SowingOpensReason {
  readonly kind: 'sowing_opens';
  readonly opens_on: CalendarDay;
  readonly last_sowing_on: CalendarDay;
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

export interface WateredRecentlyReason {
  readonly kind: 'watered_recently';
  readonly days_ago: number;
  readonly cadence_days: number;
}

export type HeldReason =
  SowingOpensReason | SowingShutReason | RainCoversWateringReason | WateredRecentlyReason;

export interface HeldNote {
  readonly planting_id: string;
  readonly reason: HeldReason;
}
