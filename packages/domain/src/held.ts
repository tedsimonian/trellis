import type { CalendarDay } from './brands.js';

export const HELD_REASON_KINDS = [
  'sowing_opens',
  'rain_covers_watering',
  'watered_recently',
  'list_opens',
] as const;

export type HeldReasonKind = (typeof HELD_REASON_KINDS)[number];

export interface SowingOpensReason {
  readonly kind: 'sowing_opens';
  readonly opens_on: CalendarDay;
  readonly last_sowing_on: CalendarDay;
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

export interface ListOpensReason {
  readonly kind: 'list_opens';
  readonly opens_on: CalendarDay;
}

export type HeldReason =
  SowingOpensReason | RainCoversWateringReason | WateredRecentlyReason | ListOpensReason;

export interface HeldNote {
  readonly planting_id: string;
  readonly reason: HeldReason;
}
