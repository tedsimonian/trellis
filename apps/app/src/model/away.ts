import type { CalendarDay } from '@trellis/domain';

export interface AwayLoss {
  readonly crops: readonly string[];
  readonly on: CalendarDay | null;
  readonly lastClearNight: CalendarDay | null;
}

export type Away =
  | { readonly kind: 'nothing_ended'; readonly days: number }
  | { readonly kind: 'something_ended'; readonly days: number; readonly lost: AwayLoss }
  | { readonly kind: 'season_turned'; readonly since: CalendarDay };

export interface AwayCheckIn {
  readonly days: number;
  readonly lost: AwayLoss | null;
}
