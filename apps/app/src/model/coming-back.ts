import type { CalendarDay } from '@trellis/domain';

export interface ComingBack {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly since: CalendarDay;
}
