import type { CalendarDay } from '@trellis/domain';

export interface AwayEnding {
  readonly crop: string;
  readonly on: CalendarDay;
  readonly lastClearNight: CalendarDay | null;
}

export type Away =
  | { readonly kind: 'nothing_ended'; readonly place: AwayPlace; readonly days: number }
  | {
      readonly kind: 'something_ended';
      readonly place: AwayPlace;
      readonly days: number;
      readonly ending: AwayEnding;
    }
  | { readonly kind: 'season_turned'; readonly place: AwayPlace; readonly since: CalendarDay };

export type AwayPlace =
  { readonly kind: 'space'; readonly name: string } | { readonly kind: 'garden' };
