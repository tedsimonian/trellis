import type { CalendarDay } from '@trellis/domain';

export interface AwayLoss {
  readonly crops: readonly string[];
  readonly on: CalendarDay | null;
  readonly lastClearNight: CalendarDay | null;
}

export interface AwayWhile {
  readonly grew: readonly string[];
  readonly passed: number;
}

export type Away =
  | { readonly kind: 'nothing_ended'; readonly days: number; readonly while: AwayWhile }
  | {
      readonly kind: 'something_ended';
      readonly days: number;
      readonly lost: AwayLoss;
      readonly while: AwayWhile;
    }
  | { readonly kind: 'season_turned'; readonly since: CalendarDay };

export interface AwayCheckIn {
  readonly days: number;
  readonly lost: AwayLoss | null;
}
